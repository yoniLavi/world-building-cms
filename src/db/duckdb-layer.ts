/**
 * DuckDB query and write layer.
 *
 * This is the agent-facing interface. Agents interact with the world
 * exclusively through this layer — they never touch flat files directly.
 *
 * DuckDB reads JSON files in-place via `read_json_auto()`, so there is
 * no ETL or import step. Writes go through DuckDB → FileStore → disk.
 */

import { DuckDBInstance } from "@duckdb/node-api";
import type { DuckDBConnection } from "@duckdb/node-api";
import { join } from "node:path";
import {
  type Entity,
  type EntityType,
  type EntityTypeMap,
  ENTITY_TYPES,
  entityTypeDir,
  slugify,
} from "../schemas/types.js";
import { FileStore } from "../store/file-store.js";
import { Validator } from "../validation/validator.js";

// ---------------------------------------------------------------------------
// Types for query results
// ---------------------------------------------------------------------------

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  columnNames: string[];
  rowCount: number;
}

// ---------------------------------------------------------------------------
// DuckDB Layer
// ---------------------------------------------------------------------------

export class DuckDBLayer {
  private instance: DuckDBInstance | null = null;
  private conn: DuckDBConnection | null = null;
  readonly store: FileStore;
  private readonly validator: Validator;

  constructor(store: FileStore) {
    this.store = store;
    this.validator = new Validator();
  }

  // -----------------------------------------------------------------------
  // Lifecycle
  // -----------------------------------------------------------------------

  async open(): Promise<void> {
    this.instance = await DuckDBInstance.create();
    this.conn = await this.instance.connect();
    await this.store.init();
  }

  close(): void {
    if (this.conn) {
      this.conn.closeSync();
      this.conn = null;
    }
    if (this.instance) {
      this.instance.closeSync();
      this.instance = null;
    }
  }

  private ensureConn(): DuckDBConnection {
    if (!this.conn) throw new Error("DuckDBLayer not open. Call open() first.");
    return this.conn;
  }

  // -----------------------------------------------------------------------
  // Raw SQL query
  // -----------------------------------------------------------------------

  /**
   * Execute an arbitrary SQL query and return typed results.
   * Useful for ad-hoc or complex cross-entity queries.
   */
  async query<T = Record<string, unknown>>(sql: string): Promise<QueryResult<T>> {
    const conn = this.ensureConn();
    const reader = await conn.runAndReadAll(sql);
    const rows = reader.getRowObjectsJson() as T[];
    return {
      rows,
      columnNames: reader.columnNames(),
      rowCount: rows.length,
    };
  }

  // -----------------------------------------------------------------------
  // Typed entity queries
  // -----------------------------------------------------------------------

  /**
   * Build a glob pattern for JSON files of a given entity type.
   * E.g. `/abs/path/world/characters/*.json`
   */
  private globPattern(type: EntityType): string {
    return join(this.store.worldDir, entityTypeDir(type), "*.json");
  }

  /**
   * Read all entities of a given type via DuckDB.
   */
  async queryByType<T extends EntityType>(
    type: T,
  ): Promise<EntityTypeMap[T][]> {
    const pattern = this.globPattern(type);
    const result = await this.query<EntityTypeMap[T]>(
      `SELECT * FROM read_json_auto('${pattern}', union_by_name=true)`,
    );
    return result.rows;
  }

  /**
   * Read a single entity by type and id.
   */
  async getById<T extends EntityType>(
    type: T,
    id: string,
  ): Promise<EntityTypeMap[T] | null> {
    const filepath = this.store.entityFilePath(type, id);
    try {
      const result = await this.query<EntityTypeMap[T]>(
        `SELECT * FROM read_json_auto('${filepath}')`,
      );
      return result.rows[0] ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Query entities of a type with a SQL WHERE clause.
   *
   * Example:
   *   db.queryWhere("character", "faction_id = 'iron-compact'")
   */
  async queryWhere<T extends EntityType>(
    type: T,
    where: string,
  ): Promise<EntityTypeMap[T][]> {
    const pattern = this.globPattern(type);
    const result = await this.query<EntityTypeMap[T]>(
      `SELECT * FROM read_json_auto('${pattern}', union_by_name=true) WHERE ${where}`,
    );
    return result.rows;
  }

  /**
   * Query across all entity types.
   */
  async queryAll(): Promise<Entity[]> {
    const typeQueries = ENTITY_TYPES.map((type) => {
      const pattern = this.globPattern(type);
      return `SELECT * FROM read_json_auto('${pattern}', union_by_name=true)`;
    });
    // UNION ALL across all types — each type may have different columns,
    // so we select only the base columns for cross-type queries.
    const sql = typeQueries
      .map(
        (q) =>
          `SELECT id, type, name, tags, body, relations, metadata, created_at, updated_at FROM (${q})`,
      )
      .join(" UNION ALL ");

    const result = await this.query<Entity>(sql);
    return result.rows;
  }

  /**
   * Search entities by tag.
   */
  async queryByTag<T extends EntityType>(
    type: T,
    tag: string,
  ): Promise<EntityTypeMap[T][]> {
    return this.queryWhere(type, `list_contains(tags, '${tag}')`);
  }

  /**
   * Full-text search across entity names and bodies.
   */
  async search(text: string, type?: EntityType): Promise<Entity[]> {
    const escapedText = text.replace(/'/g, "''").toLowerCase();
    if (type) {
      const pattern = this.globPattern(type);
      const result = await this.query<Entity>(
        `SELECT * FROM read_json_auto('${pattern}', union_by_name=true)
         WHERE lower(name) LIKE '%${escapedText}%'
            OR lower(body) LIKE '%${escapedText}%'`,
      );
      return result.rows;
    }

    // Search across all types
    const results: Entity[] = [];
    for (const t of ENTITY_TYPES) {
      try {
        const partial = await this.search(text, t);
        results.push(...partial);
      } catch {
        // Skip types with no files
      }
    }
    return results;
  }

  // -----------------------------------------------------------------------
  // Write operations
  // -----------------------------------------------------------------------

  /**
   * Create a new entity. Validates schema before writing.
   * Returns the created entity.
   */
  async create<T extends EntityType>(
    type: T,
    data: Omit<EntityTypeMap[T], "id" | "type" | "created_at" | "updated_at"> & {
      id?: string;
    },
  ): Promise<EntityTypeMap[T]> {
    const now = new Date().toISOString();
    const id = data.id ?? slugify(data.name);

    const entity = {
      ...data,
      id,
      type,
      created_at: now,
      updated_at: now,
    } as EntityTypeMap[T];

    // Validate schema
    const validation = this.validator.validateSchema(entity);
    if (!validation.valid) {
      throw new Error(
        `Schema validation failed: ${validation.errors.map((e) => e.message).join("; ")}`,
      );
    }

    // Check for existing entity with same id
    if (await this.store.exists(type, id)) {
      throw new Error(`Entity ${type}/${id} already exists`);
    }

    await this.store.write(entity);
    return entity;
  }

  /**
   * Update an existing entity. Merges the provided fields with the existing
   * entity, validates, then writes.
   */
  async update<T extends EntityType>(
    type: T,
    id: string,
    updates: Partial<Omit<EntityTypeMap[T], "id" | "type" | "created_at">>,
  ): Promise<EntityTypeMap[T]> {
    const existing = await this.store.read(type, id);
    if (!existing) {
      throw new Error(`Entity ${type}/${id} not found`);
    }

    const updated = {
      ...existing,
      ...updates,
      id, // cannot change id
      type, // cannot change type
      created_at: existing.created_at, // preserve original
      updated_at: new Date().toISOString(),
    } as EntityTypeMap[T];

    const validation = this.validator.validateSchema(updated);
    if (!validation.valid) {
      throw new Error(
        `Schema validation failed: ${validation.errors.map((e) => e.message).join("; ")}`,
      );
    }

    await this.store.write(updated);
    return updated;
  }

  /**
   * Delete an entity by type and id.
   * Returns true if deleted, false if not found.
   */
  async delete(type: EntityType, id: string): Promise<boolean> {
    return this.store.delete(type, id);
  }

  // -----------------------------------------------------------------------
  // Integrity
  // -----------------------------------------------------------------------

  /**
   * Run full validation: schema conformance + referential integrity.
   */
  async validate() {
    return this.validator.validateAll(this.store);
  }
}
