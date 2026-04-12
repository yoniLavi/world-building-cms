/**
 * World configuration — defines what entity types exist in a world.
 *
 * Each world can use the built-in types (character, location, faction, etc.)
 * and/or define custom types with their own fields. Custom types extend
 * the same BaseEntity shape, so all tooling (DuckDB, validation, search)
 * works uniformly.
 *
 * Config can be loaded from a `world.config.json` file or passed
 * programmatically to WorldEngine.
 */

import { readFile } from "node:fs/promises";

// ---------------------------------------------------------------------------
// Config types
// ---------------------------------------------------------------------------

export interface FieldDef {
  type: "string" | "integer" | "number" | "boolean";
  /** Restrict to specific values */
  enum?: string[];
  /** For numeric fields */
  minimum?: number;
  maximum?: number;
  /** Marks this field as a foreign key to another entity */
  reference?: boolean;
  /** For string array fields (shorthand — sets type to array-of-string) */
  array?: boolean;
}

export interface TypeDef {
  /** Directory name (e.g. "characters", "planets"). */
  plural: string;
  description?: string;
  /** Type-specific fields beyond the base entity fields. */
  fields?: Record<string, FieldDef>;
}

export interface WorldConfig {
  name: string;
  description?: string;
  /**
   * Custom entity types for this world. These are registered alongside
   * (or instead of) the built-in types.
   */
  types?: Record<string, TypeDef>;
  /**
   * Whether to include the 6 built-in types (character, location, faction,
   * event, item, lore). Defaults to true.
   */
  builtInTypes?: boolean;
}

// ---------------------------------------------------------------------------
// Built-in type definitions
// ---------------------------------------------------------------------------

export const BUILT_IN_TYPE_DEFS: Record<string, TypeDef> = {
  character: {
    plural: "characters",
    description: "A person, creature, or being in the world",
    fields: {
      title: { type: "string" },
      species: { type: "string" },
      status: { type: "string", enum: ["alive", "dead", "unknown"] },
      faction_id: { type: "string", reference: true },
      location_id: { type: "string", reference: true },
    },
  },
  location: {
    plural: "locations",
    description: "A place in the world — city, region, landmark, etc.",
    fields: {
      region: { type: "string" },
      parent_location_id: { type: "string", reference: true },
      climate: { type: "string" },
      population: { type: "integer", minimum: 0 },
    },
  },
  faction: {
    plural: "factions",
    description: "An organization, group, or political entity",
    fields: {
      motto: { type: "string" },
      leader_id: { type: "string", reference: true },
      headquarters_id: { type: "string", reference: true },
      alignment: { type: "string" },
    },
  },
  event: {
    plural: "events",
    description: "A notable happening in the world's history or present",
    fields: {
      date_in_world: { type: "string" },
      location_id: { type: "string", reference: true },
      participants: { type: "string", array: true },
      outcome: { type: "string" },
    },
  },
  item: {
    plural: "items",
    description: "An object of significance — weapon, artifact, document, etc.",
    fields: {
      item_type: { type: "string" },
      owner_id: { type: "string", reference: true },
      location_id: { type: "string", reference: true },
      rarity: { type: "string" },
      properties: { type: "string" }, // will be overridden to object in schema gen
    },
  },
  lore: {
    plural: "lore",
    description: "Background knowledge — magic systems, history, religion, etc.",
    fields: {
      category: { type: "string" },
      era: { type: "string" },
      scope: { type: "string" },
    },
  },
};

// ---------------------------------------------------------------------------
// Resolve the full type registry from a config
// ---------------------------------------------------------------------------

/**
 * Merge built-in types with custom types from the world config.
 * Returns a flat map of typeName → TypeDef.
 */
export function resolveTypeRegistry(
  config?: WorldConfig,
): Record<string, TypeDef> {
  const useBuiltIns = config?.builtInTypes !== false;
  const registry: Record<string, TypeDef> = {};

  if (useBuiltIns) {
    Object.assign(registry, BUILT_IN_TYPE_DEFS);
  }

  if (config?.types) {
    Object.assign(registry, config.types);
  }

  return registry;
}

// ---------------------------------------------------------------------------
// JSON Schema generation from TypeDefs
// ---------------------------------------------------------------------------

/**
 * Generate a JSON Schema for a single entity type.
 */
export function generateEntitySchema(
  typeName: string,
  typeDef: TypeDef,
  allTypeNames: string[],
): object {
  const relationSchema = {
    type: "object" as const,
    properties: {
      target_id: { type: "string" as const, minLength: 1 },
      target_type: { type: "string" as const, enum: allTypeNames },
      relation: { type: "string" as const, minLength: 1 },
      metadata: { type: "object" as const },
    },
    required: ["target_id", "target_type", "relation"],
    additionalProperties: false,
  };

  const baseProperties: Record<string, object> = {
    id: { type: "string", minLength: 1 },
    type: { type: "string", const: typeName },
    name: { type: "string", minLength: 1 },
    tags: { type: "array", items: { type: "string" } },
    body: { type: "string" },
    relations: { type: "array", items: relationSchema },
    metadata: { type: "object" },
    created_at: { type: "string", format: "date-time" },
    updated_at: { type: "string", format: "date-time" },
  };

  // Add type-specific fields
  const typeProperties: Record<string, object> = {};
  if (typeDef.fields) {
    for (const [fieldName, field] of Object.entries(typeDef.fields)) {
      typeProperties[fieldName] = fieldDefToJsonSchema(fieldName, field);
    }
  }

  return {
    $id: typeName,
    type: "object",
    properties: { ...baseProperties, ...typeProperties },
    required: [
      "id", "type", "name", "tags", "body",
      "relations", "metadata", "created_at", "updated_at",
    ],
    additionalProperties: false,
  };
}

function fieldDefToJsonSchema(name: string, field: FieldDef): object {
  // Special case: the "properties" field on items is an object
  if (name === "properties") {
    return { type: "object" };
  }

  // Array fields (e.g. participants: string[])
  if (field.array) {
    return {
      type: "array",
      items: { type: field.type },
    };
  }

  const schema: Record<string, unknown> = {
    type: field.type === "integer" ? "integer" : field.type,
  };

  if (field.enum) schema.enum = field.enum;
  if (field.minimum !== undefined) schema.minimum = field.minimum;
  if (field.maximum !== undefined) schema.maximum = field.maximum;

  return schema;
}

/**
 * Generate JSON Schemas for all types in a registry.
 */
export function generateAllSchemas(
  registry: Record<string, TypeDef>,
): Record<string, object> {
  const allTypeNames = Object.keys(registry);
  const schemas: Record<string, object> = {};
  for (const [name, def] of Object.entries(registry)) {
    schemas[name] = generateEntitySchema(name, def, allTypeNames);
  }
  return schemas;
}

// ---------------------------------------------------------------------------
// Load config from a file
// ---------------------------------------------------------------------------

export async function loadWorldConfig(configPath: string): Promise<WorldConfig> {
  const raw = await readFile(configPath, "utf-8");
  return JSON.parse(raw) as WorldConfig;
}

// ---------------------------------------------------------------------------
// Default config (built-in types only)
// ---------------------------------------------------------------------------

export const DEFAULT_CONFIG: WorldConfig = {
  name: "World",
  builtInTypes: true,
};
