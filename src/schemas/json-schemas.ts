/**
 * JSON Schema definitions for entity validation.
 *
 * Each entity type has a schema that extends a shared base schema.
 * These are used by the validation layer (ajv) at write-time and
 * in the pre-commit integrity check.
 */

import type { EntityType } from "./types.js";

// ---------------------------------------------------------------------------
// Shared definitions referenced by all entity schemas
// ---------------------------------------------------------------------------

const relationSchema = {
  type: "object" as const,
  properties: {
    target_id: { type: "string" as const, minLength: 1 },
    target_type: {
      type: "string" as const,
      enum: ["character", "location", "faction", "event", "item", "lore"],
    },
    relation: { type: "string" as const, minLength: 1 },
    metadata: { type: "object" as const },
  },
  required: ["target_id", "target_type", "relation"] as const,
  additionalProperties: false,
};

const baseProperties = {
  id: { type: "string" as const, minLength: 1 },
  type: {
    type: "string" as const,
    enum: ["character", "location", "faction", "event", "item", "lore"],
  },
  name: { type: "string" as const, minLength: 1 },
  tags: { type: "array" as const, items: { type: "string" as const } },
  body: { type: "string" as const },
  relations: { type: "array" as const, items: relationSchema },
  metadata: { type: "object" as const },
  created_at: { type: "string" as const, format: "date-time" },
  updated_at: { type: "string" as const, format: "date-time" },
};

const baseRequired = [
  "id",
  "type",
  "name",
  "tags",
  "body",
  "relations",
  "metadata",
  "created_at",
  "updated_at",
];

// ---------------------------------------------------------------------------
// Per-type schemas
// ---------------------------------------------------------------------------

const characterSchema = {
  $id: "character",
  type: "object" as const,
  properties: {
    ...baseProperties,
    type: { type: "string" as const, const: "character" },
    title: { type: "string" as const },
    species: { type: "string" as const },
    status: {
      type: "string" as const,
      enum: ["alive", "dead", "unknown"],
    },
    faction_id: { type: "string" as const },
    location_id: { type: "string" as const },
  },
  required: baseRequired,
  additionalProperties: false,
};

const locationSchema = {
  $id: "location",
  type: "object" as const,
  properties: {
    ...baseProperties,
    type: { type: "string" as const, const: "location" },
    region: { type: "string" as const },
    parent_location_id: { type: "string" as const },
    climate: { type: "string" as const },
    population: { type: "integer" as const, minimum: 0 },
  },
  required: baseRequired,
  additionalProperties: false,
};

const factionSchema = {
  $id: "faction",
  type: "object" as const,
  properties: {
    ...baseProperties,
    type: { type: "string" as const, const: "faction" },
    motto: { type: "string" as const },
    leader_id: { type: "string" as const },
    headquarters_id: { type: "string" as const },
    alignment: { type: "string" as const },
  },
  required: baseRequired,
  additionalProperties: false,
};

const eventSchema = {
  $id: "event",
  type: "object" as const,
  properties: {
    ...baseProperties,
    type: { type: "string" as const, const: "event" },
    date_in_world: { type: "string" as const },
    location_id: { type: "string" as const },
    participants: {
      type: "array" as const,
      items: { type: "string" as const },
    },
    outcome: { type: "string" as const },
  },
  required: baseRequired,
  additionalProperties: false,
};

const itemSchema = {
  $id: "item",
  type: "object" as const,
  properties: {
    ...baseProperties,
    type: { type: "string" as const, const: "item" },
    item_type: { type: "string" as const },
    owner_id: { type: "string" as const },
    location_id: { type: "string" as const },
    rarity: { type: "string" as const },
    properties: { type: "object" as const },
  },
  required: baseRequired,
  additionalProperties: false,
};

const loreSchema = {
  $id: "lore",
  type: "object" as const,
  properties: {
    ...baseProperties,
    type: { type: "string" as const, const: "lore" },
    category: { type: "string" as const },
    era: { type: "string" as const },
    scope: { type: "string" as const },
  },
  required: baseRequired,
  additionalProperties: false,
};

// ---------------------------------------------------------------------------
// Schema registry — lookup by entity type
// ---------------------------------------------------------------------------

export const ENTITY_SCHEMAS: Record<EntityType, object> = {
  character: characterSchema,
  location: locationSchema,
  faction: factionSchema,
  event: eventSchema,
  item: itemSchema,
  lore: loreSchema,
};
