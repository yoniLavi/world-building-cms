// Public API
export { WorldEngine, type WorldEngineOptions } from "./engine.js";

// Config
export {
  type WorldConfig,
  type TypeDef,
  type FieldDef,
  BUILT_IN_TYPE_DEFS,
  resolveTypeRegistry,
  generateAllSchemas,
  generateEntitySchema,
  loadWorldConfig,
  DEFAULT_CONFIG,
} from "./config.js";

// Schemas and types
export {
  type BaseEntity,
  type EntityInput,
  type Character,
  type Location,
  type Faction,
  type Event,
  type Item,
  type Lore,
  type Relation,
  type Entity,
  type EntityType,
  type EntityTypeMap,
  ENTITY_TYPES,
  BUILT_IN_ENTITY_TYPES,
  slugify,
} from "./schemas/types.js";
export { ENTITY_SCHEMAS } from "./schemas/json-schemas.js";

// Store
export { FileStore, type FileStoreOptions } from "./store/file-store.js";

// DB
export { DuckDBLayer, type QueryResult } from "./db/duckdb-layer.js";

// Search
export { VectorIndex, type SearchResult } from "./search/vector-index.js";
export { type Embedder, HashingEmbedder } from "./search/embedder.js";

// Validation
export {
  Validator,
  type ValidationError,
  type ValidationResult,
} from "./validation/validator.js";
