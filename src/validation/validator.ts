/**
 * Schema validation + referential integrity checking.
 *
 * Uses ajv for JSON Schema validation and custom logic for
 * referential integrity (every foreign-key id must point to
 * an existing entity file).
 *
 * Supports both built-in and custom entity types — schemas are
 * passed in at construction time (generated from the WorldConfig).
 */

import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Ajv = require("ajv") as typeof import("ajv").default;
const addFormats = require("ajv-formats") as typeof import("ajv-formats").default;

import { ENTITY_SCHEMAS } from "../schemas/json-schemas.js";
import type { BaseEntity } from "../schemas/types.js";
import { type TypeDef, BUILT_IN_TYPE_DEFS } from "../config.js";
import type { FileStore } from "../store/file-store.js";

// ---------------------------------------------------------------------------
// Validation result
// ---------------------------------------------------------------------------

export interface ValidationError {
  entityId?: string;
  entityType?: string;
  field?: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

// ---------------------------------------------------------------------------
// Validator
// ---------------------------------------------------------------------------

export class Validator {
  private ajv: InstanceType<typeof Ajv>;
  private registeredTypes: Set<string>;
  private typeRegistry: Record<string, TypeDef>;

  /**
   * @param schemas — map of typeName → JSON Schema. Defaults to built-in schemas.
   * @param typeRegistry — map of typeName → TypeDef, used for FK checking.
   */
  constructor(
    schemas?: Record<string, object>,
    typeRegistry?: Record<string, TypeDef>,
  ) {
    this.ajv = new Ajv({ allErrors: true });
    addFormats(this.ajv);
    this.typeRegistry = typeRegistry ?? BUILT_IN_TYPE_DEFS;

    const schemaMap = schemas ?? ENTITY_SCHEMAS;
    this.registeredTypes = new Set(Object.keys(schemaMap));

    for (const [type, schema] of Object.entries(schemaMap)) {
      this.ajv.addSchema(schema, type);
    }
  }

  // -----------------------------------------------------------------------
  // Schema validation (single entity)
  // -----------------------------------------------------------------------

  validateSchema(entity: unknown): ValidationResult {
    const obj = entity as Record<string, unknown>;
    const type = obj?.type as string | undefined;

    if (!type || !this.registeredTypes.has(type)) {
      return {
        valid: false,
        errors: [
          {
            message: `Invalid or missing entity type: "${type}"`,
          },
        ],
      };
    }

    const validate = this.ajv.getSchema(type);
    if (!validate) {
      return {
        valid: false,
        errors: [{ message: `No schema found for type "${type}"` }],
      };
    }

    const valid = validate(entity) as boolean;
    if (valid) return { valid: true, errors: [] };

    const errors: ValidationError[] = (validate.errors ?? []).map(
      (err: { instancePath?: string; message?: string }) => ({
        entityId: obj.id as string | undefined,
        entityType: type,
        field: err.instancePath || undefined,
        message: `${err.instancePath || "root"}: ${err.message}`,
      }),
    );

    return { valid: false, errors };
  }

  // -----------------------------------------------------------------------
  // Referential integrity (across the whole world)
  // -----------------------------------------------------------------------

  /**
   * Check that every foreign-key field and every relation target
   * references an entity that actually exists.
   */
  async checkIntegrity(store: FileStore): Promise<ValidationResult> {
    const allEntities = await store.listAll();
    const idSet = new Set(allEntities.map((e) => e.id));
    const errors: ValidationError[] = [];

    for (const entity of allEntities) {
      // Check relation targets
      for (const rel of entity.relations) {
        if (!idSet.has(rel.target_id)) {
          errors.push({
            entityId: entity.id,
            entityType: entity.type,
            field: "relations",
            message: `Relation target "${rel.target_id}" (${rel.relation}) does not exist`,
          });
        }
      }

      // Check reference fields (from type registry)
      const fkErrors = this.checkReferenceFields(entity, idSet);
      errors.push(...fkErrors);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate all entity files: schema conformance + referential integrity.
   */
  async validateAll(store: FileStore): Promise<ValidationResult> {
    const allEntities = await store.listAll();
    const allErrors: ValidationError[] = [];

    // 1. Schema validation for every entity
    for (const entity of allEntities) {
      const result = this.validateSchema(entity);
      allErrors.push(...result.errors);
    }

    // 2. Referential integrity
    const integrityResult = await this.checkIntegrity(store);
    allErrors.push(...integrityResult.errors);

    return {
      valid: allErrors.length === 0,
      errors: allErrors,
    };
  }

  // -----------------------------------------------------------------------
  // Reference field checks — config-driven (works for all types)
  // -----------------------------------------------------------------------

  private checkReferenceFields(
    entity: BaseEntity,
    idSet: Set<string>,
  ): ValidationError[] {
    const errors: ValidationError[] = [];
    const typeDef = this.typeRegistry[entity.type];
    if (!typeDef?.fields) return errors;

    for (const [fieldName, fieldDef] of Object.entries(typeDef.fields)) {
      if (!fieldDef.reference) continue;

      const value = entity[fieldName];

      // Array of references (e.g. participants)
      if (fieldDef.array && Array.isArray(value)) {
        for (const ref of value) {
          if (typeof ref === "string" && !idSet.has(ref)) {
            errors.push({
              entityId: entity.id,
              entityType: entity.type,
              field: fieldName,
              message: `${fieldName} "${ref}" does not reference an existing entity`,
            });
          }
        }
        continue;
      }

      // Scalar reference
      if (typeof value === "string" && !idSet.has(value)) {
        errors.push({
          entityId: entity.id,
          entityType: entity.type,
          field: fieldName,
          message: `${fieldName} "${value}" does not reference an existing entity`,
        });
      }
    }

    return errors;
  }
}
