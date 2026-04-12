/**
 * Core entity types for the worldbuilding knowledge base.
 *
 * Every entity shares a common base shape (id, name, tags, body, timestamps)
 * and is stored as a single JSON file in the flat-file store.
 */

// ---------------------------------------------------------------------------
// Entity type discriminator
// ---------------------------------------------------------------------------

export const ENTITY_TYPES = [
  "character",
  "location",
  "faction",
  "event",
  "item",
  "lore",
] as const;

export type EntityType = (typeof ENTITY_TYPES)[number];

// ---------------------------------------------------------------------------
// Relation — typed reference between entities
// ---------------------------------------------------------------------------

export interface Relation {
  target_id: string;
  target_type: EntityType;
  relation: string; // e.g. "member_of", "located_in", "enemy_of"
  metadata?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Base entity — fields every entity shares
// ---------------------------------------------------------------------------

export interface BaseEntity {
  id: string;
  type: EntityType;
  name: string;
  tags: string[];
  body: string; // freeform prose lore
  relations: Relation[];
  metadata: Record<string, unknown>;
  created_at: string; // ISO 8601
  updated_at: string; // ISO 8601
}

// ---------------------------------------------------------------------------
// Concrete entity types — extend BaseEntity with type-specific fields
// ---------------------------------------------------------------------------

export interface Character extends BaseEntity {
  type: "character";
  title?: string;
  species?: string;
  status?: "alive" | "dead" | "unknown";
  faction_id?: string;
  location_id?: string;
}

export interface Location extends BaseEntity {
  type: "location";
  region?: string;
  parent_location_id?: string;
  climate?: string;
  population?: number;
}

export interface Faction extends BaseEntity {
  type: "faction";
  motto?: string;
  leader_id?: string;
  headquarters_id?: string;
  alignment?: string;
}

export interface Event extends BaseEntity {
  type: "event";
  date_in_world?: string;
  location_id?: string;
  participants?: string[]; // entity ids
  outcome?: string;
}

export interface Item extends BaseEntity {
  type: "item";
  item_type?: string; // e.g. "weapon", "artifact", "document"
  owner_id?: string;
  location_id?: string;
  rarity?: string;
  properties?: Record<string, unknown>;
}

export interface Lore extends BaseEntity {
  type: "lore";
  category?: string; // e.g. "magic_system", "history", "religion"
  era?: string;
  scope?: string; // "global", "regional", "local"
}

// ---------------------------------------------------------------------------
// Union type
// ---------------------------------------------------------------------------

export type Entity = Character | Location | Faction | Event | Item | Lore;

// ---------------------------------------------------------------------------
// Map from entity type string to its TS interface
// ---------------------------------------------------------------------------

export interface EntityTypeMap {
  character: Character;
  location: Location;
  faction: Faction;
  event: Event;
  item: Item;
  lore: Lore;
}

// ---------------------------------------------------------------------------
// Helper: slug from name (used for file naming)
// ---------------------------------------------------------------------------

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ---------------------------------------------------------------------------
// Helper: directory name for entity type
// ---------------------------------------------------------------------------

const TYPE_DIR: Record<EntityType, string> = {
  character: "characters",
  location: "locations",
  faction: "factions",
  event: "events",
  item: "items",
  lore: "lore",
};

export function entityTypeDir(type: EntityType): string {
  return TYPE_DIR[type];
}
