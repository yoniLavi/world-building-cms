/**
 * WorldEngine — the top-level facade for the worldbuilding model layer.
 *
 * Agents interact with the world through this class. It composes:
 * - FileStore (flat-file persistence)
 * - DuckDBLayer (structured queries + writes)
 * - VectorIndex (semantic search)
 * - Validator (schema + referential integrity)
 *
 * Typical lifecycle:
 *   const engine = new WorldEngine({ worldDir: "world" });
 *   await engine.open();
 *   // ... use engine ...
 *   engine.close();
 */

import { join } from "node:path";
import type {
  Entity,
  EntityType,
  EntityTypeMap,
} from "./schemas/types.js";
import { FileStore } from "./store/file-store.js";
import { DuckDBLayer, type QueryResult } from "./db/duckdb-layer.js";
import { VectorIndex, type SearchResult } from "./search/vector-index.js";
import type { Embedder } from "./search/embedder.js";
import { Validator, type ValidationResult } from "./validation/validator.js";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface WorldEngineOptions {
  /** Root directory of the world data (default: "world") */
  worldDir?: string;
  /** Directory for the semantic index (default: ".worldindex") */
  indexDir?: string;
  /** Custom embedder for semantic search (default: HashingEmbedder) */
  embedder?: Embedder;
}

// ---------------------------------------------------------------------------
// WorldEngine
// ---------------------------------------------------------------------------

export class WorldEngine {
  readonly db: DuckDBLayer;
  readonly store: FileStore;
  readonly search: VectorIndex;
  private readonly validator: Validator;

  constructor(opts: WorldEngineOptions = {}) {
    const worldDir = opts.worldDir ?? "world";
    const indexDir = opts.indexDir ?? ".worldindex";

    this.store = new FileStore({ worldDir });
    this.db = new DuckDBLayer(this.store);
    this.search = new VectorIndex(indexDir, opts.embedder);
    this.validator = new Validator();
  }

  // -----------------------------------------------------------------------
  // Lifecycle
  // -----------------------------------------------------------------------

  /** Open the engine: initialize DuckDB, create directories, load index. */
  async open(): Promise<void> {
    await this.db.open();
    await this.search.load();
  }

  /** Close the engine: shut down DuckDB. */
  close(): void {
    this.db.close();
  }

  // -----------------------------------------------------------------------
  // CRUD — delegated to DuckDBLayer with search index updates
  // -----------------------------------------------------------------------

  /**
   * Create a new entity.
   */
  async create<T extends EntityType>(
    type: T,
    data: Omit<EntityTypeMap[T], "id" | "type" | "created_at" | "updated_at"> & {
      id?: string;
    },
  ): Promise<EntityTypeMap[T]> {
    const entity = await this.db.create(type, data);
    await this.search.upsert(entity);
    return entity;
  }

  /**
   * Update an existing entity.
   */
  async update<T extends EntityType>(
    type: T,
    id: string,
    updates: Partial<Omit<EntityTypeMap[T], "id" | "type" | "created_at">>,
  ): Promise<EntityTypeMap[T]> {
    const entity = await this.db.update(type, id, updates);
    await this.search.upsert(entity);
    return entity;
  }

  /**
   * Delete an entity.
   */
  async delete(type: EntityType, id: string): Promise<boolean> {
    const deleted = await this.db.delete(type, id);
    if (deleted) await this.search.remove(id);
    return deleted;
  }

  /**
   * Get a single entity by type and id.
   */
  async get<T extends EntityType>(
    type: T,
    id: string,
  ): Promise<EntityTypeMap[T] | null> {
    return this.db.getById(type, id);
  }

  // -----------------------------------------------------------------------
  // Queries
  // -----------------------------------------------------------------------

  /**
   * List all entities of a type.
   */
  async list<T extends EntityType>(type: T): Promise<EntityTypeMap[T][]> {
    return this.db.queryByType(type);
  }

  /**
   * Query with a SQL WHERE clause.
   */
  async queryWhere<T extends EntityType>(
    type: T,
    where: string,
  ): Promise<EntityTypeMap[T][]> {
    return this.db.queryWhere(type, where);
  }

  /**
   * Execute arbitrary SQL against the world data.
   */
  async sql<T = Record<string, unknown>>(query: string): Promise<QueryResult<T>> {
    return this.db.query<T>(query);
  }

  /**
   * Semantic search across entity bodies and metadata.
   */
  async semanticSearch(
    query: string,
    opts?: { topK?: number; type?: EntityType },
  ): Promise<SearchResult[]> {
    return this.search.search(query, opts);
  }

  // -----------------------------------------------------------------------
  // Validation
  // -----------------------------------------------------------------------

  /**
   * Run full validation: schema + referential integrity.
   */
  async validate(): Promise<ValidationResult> {
    return this.db.validate();
  }

  /**
   * Rebuild the semantic search index from scratch.
   */
  async reindex(): Promise<number> {
    return this.search.reindex(this.store);
  }
}
