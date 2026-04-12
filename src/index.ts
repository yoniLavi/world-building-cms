// Public API
export { WorldEngine, type WorldEngineOptions } from "./engine.js";

// Schemas and types
export {
  type Entity,
  type EntityType,
  type EntityTypeMap,
  type BaseEntity,
  type Character,
  type Location,
  type Faction,
  type Event,
  type Item,
  type Lore,
  type Relation,
  ENTITY_TYPES,
  slugify,
  entityTypeDir,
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
