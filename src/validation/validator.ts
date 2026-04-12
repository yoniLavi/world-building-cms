/**
 * Schema validation + referential integrity checking.
 *
 * Uses ajv for JSON Schema validation and custom logic for
 * referential integrity (every foreign-key id must point to
 * an existing entity file).
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Ajv = require("ajv") as typeof import("ajv").default;
const addFormats = require("ajv-formats") as typeof import("ajv-formats").default;

import { ENTITY_SCHEMAS } from "../schemas/json-schemas.js";
import {
  type Entity,
  type EntityType,
  ENTITY_TYPES,
} from "../schemas/types.js";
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

  constructor() {
    this.ajv = new Ajv({ allErrors: true });
    addFormats(this.ajv);

    // Register all entity schemas
    for (const [type, schema] of Object.entries(ENTITY_SCHEMAS)) {
      this.ajv.addSchema(schema, type);
    }
  }

  // -----------------------------------------------------------------------
  // Schema validation (single entity)
  // -----------------------------------------------------------------------

  validateSchema(entity: unknown): ValidationResult {
    const obj = entity as Record<string, unknown>;
    const type = obj?.type as string | undefined;

    if (!type || !ENTITY_TYPES.includes(type as EntityType)) {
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

    const errors: ValidationError[] = (validate.errors ?? []).map((err: { instancePath?: string; message?: string }) => ({
      entityId: obj.id as string | undefined,
      entityType: type,
      field: err.instancePath || undefined,
      message: `${err.instancePath || "root"}: ${err.message}`,
    }));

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

      // Check type-specific foreign keys
      const fkErrors = this.checkForeignKeys(entity, idSet);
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
  // Foreign key checks per entity type
  // -----------------------------------------------------------------------

  private checkForeignKeys(entity: Entity, idSet: Set<string>): ValidationError[] {
    const errors: ValidationError[] = [];
    const check = (field: string, value: string | undefined) => {
      if (value && !idSet.has(value)) {
        errors.push({
          entityId: entity.id,
          entityType: entity.type,
          field,
          message: `${field} "${value}" does not reference an existing entity`,
        });
      }
    };

    switch (entity.type) {
      case "character":
        check("faction_id", entity.faction_id);
        check("location_id", entity.location_id);
        break;
      case "location":
        check("parent_location_id", entity.parent_location_id);
        break;
      case "faction":
        check("leader_id", entity.leader_id);
        check("headquarters_id", entity.headquarters_id);
        break;
      case "event":
        check("location_id", entity.location_id);
        if (entity.participants) {
          for (const pid of entity.participants) {
            check("participants", pid);
          }
        }
        break;
      case "item":
        check("owner_id", entity.owner_id);
        check("location_id", entity.location_id);
        break;
      case "lore":
        // No foreign keys beyond relations
        break;
    }

    return errors;
  }
}
