/**
 * WorldEngine — the top-level facade for the worldbuilding model layer.
 *
 * Agents interact with the world through this class. It composes:
 * - FileStore (flat-file persistence)
 * - DuckDBLayer (structured queries + writes)
 * - VectorIndex (semantic search)
 * - Validator (schema + referential integrity)
 *
 * Supports custom entity types via WorldConfig — define your own types
 * with custom fields, or use the built-in defaults, or mix both.
 *
 * Typical lifecycle:
 *   const engine = new WorldEngine({ worldDir: "world" });
 *   await engine.open();
 *   await engine.create("character", { name: "Elara", body: "A mage." });
 *   engine.close();
 */

import type { BaseEntity, EntityInput } from "./schemas/types.js";
import { FileStore } from "./store/file-store.js";
import { DuckDBLayer, type QueryResult } from "./db/duckdb-layer.js";
import { VectorIndex, type SearchResult } from "./search/vector-index.js";
import type { Embedder } from "./search/embedder.js";
import { Validator, type ValidationResult } from "./validation/validator.js";
import {
  type WorldConfig,
  type TypeDef,
  resolveTypeRegistry,
  generateAllSchemas,
  loadWorldConfig,
  DEFAULT_CONFIG,
} from "./config.js";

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
  /** World configuration with custom entity types */
  config?: WorldConfig;
}

// ---------------------------------------------------------------------------
// WorldEngine
// ---------------------------------------------------------------------------

export class WorldEngine {
  readonly db: DuckDBLayer;
  readonly store: FileStore;
  readonly search: VectorIndex;
  readonly config: WorldConfig;
  readonly types: Record<string, TypeDef>;
  private readonly validator: Validator;

  constructor(opts: WorldEngineOptions = {}) {
    const worldDir = opts.worldDir ?? "world";
    const indexDir = opts.indexDir ?? ".worldindex";

    this.config = opts.config ?? DEFAULT_CONFIG;
    this.types = resolveTypeRegistry(this.config);
    const schemas = generateAllSchemas(this.types);

    this.store = new FileStore({ worldDir, types: this.types });
    this.validator = new Validator(schemas, this.types);
    this.db = new DuckDBLayer(this.store, this.validator);
    this.search = new VectorIndex(indexDir, opts.embedder);
  }

  /**
   * Create a WorldEngine by loading a world.config.json file.
   *
   * Example:
   *   const engine = await WorldEngine.fromConfig("./world.config.json");
   *   await engine.open();
   */
  static async fromConfig(
    configPath: string,
    opts: Omit<WorldEngineOptions, "config"> = {},
  ): Promise<WorldEngine> {
    const config = await loadWorldConfig(configPath);
    return new WorldEngine({ ...opts, config });
  }

  /** Names of all registered entity types. */
  get typeNames(): string[] {
    return Object.keys(this.types);
  }

  // -----------------------------------------------------------------------
  // Lifecycle
  // -----------------------------------------------------------------------

  async open(): Promise<void> {
    await this.db.open();
    await this.search.load();
  }

  close(): void {
    this.db.close();
  }

  // -----------------------------------------------------------------------
  // CRUD — ergonomic interface with sensible defaults
  // -----------------------------------------------------------------------

  /**
   * Create a new entity. Only `name` and `body` are required — everything
   * else has sensible defaults.
   *
   * Example:
   *   await engine.create("character", {
   *     name: "Elara Voss",
   *     body: "A wandering mage from the Northern Reaches.",
   *     tags: ["mage"],
   *     species: "human",
   *   });
   */
  async create(type: string, data: EntityInput): Promise<BaseEntity> {
    const entity = await this.db.create(type, data);
    await this.search.upsert(entity);
    return entity;
  }

  /**
   * Update an existing entity. Pass only the fields to change.
   */
  async update(
    type: string,
    id: string,
    updates: Record<string, unknown>,
  ): Promise<BaseEntity> {
    const entity = await this.db.update(type, id, updates);
    await this.search.upsert(entity);
    return entity;
  }

  /**
   * Delete an entity.
   */
  async delete(type: string, id: string): Promise<boolean> {
    const deleted = await this.db.delete(type, id);
    if (deleted) await this.search.remove(id);
    return deleted;
  }

  /**
   * Get a single entity by type and id.
   */
  async get(type: string, id: string): Promise<BaseEntity | null> {
    return this.db.getById(type, id);
  }

  // -----------------------------------------------------------------------
  // Queries
  // -----------------------------------------------------------------------

  /** List all entities of a type. */
  async list(type: string): Promise<BaseEntity[]> {
    return this.db.queryByType(type);
  }

  /** Query with a SQL WHERE clause. */
  async queryWhere(type: string, where: string): Promise<BaseEntity[]> {
    return this.db.queryWhere(type, where);
  }

  /** Execute arbitrary SQL against the world data. */
  async sql<T = Record<string, unknown>>(query: string): Promise<QueryResult<T>> {
    return this.db.query<T>(query);
  }

  /** Semantic search across entity bodies and metadata. */
  async semanticSearch(
    query: string,
    opts?: { topK?: number; type?: string },
  ): Promise<SearchResult[]> {
    return this.search.search(query, opts);
  }

  // -----------------------------------------------------------------------
  // Validation
  // -----------------------------------------------------------------------

  /** Run full validation: schema + referential integrity. */
  async validate(): Promise<ValidationResult> {
    return this.db.validate();
  }

  /** Rebuild the semantic search index from scratch. */
  async reindex(): Promise<number> {
    return this.search.reindex(this.store);
  }
}
