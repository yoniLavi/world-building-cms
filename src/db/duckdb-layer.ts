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
import type { BaseEntity, EntityInput } from "../schemas/types.js";
import { slugify } from "../schemas/types.js";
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

  constructor(store: FileStore, validator: Validator) {
    this.store = store;
    this.validator = validator;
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

  private globPattern(type: string): string {
    return join(this.store.typeDirPath(type), "*.json");
  }

  async queryByType(type: string): Promise<BaseEntity[]> {
    const pattern = this.globPattern(type);
    const result = await this.query<BaseEntity>(
      `SELECT * FROM read_json_auto('${pattern}', union_by_name=true)`,
    );
    return result.rows;
  }

  async getById(type: string, id: string): Promise<BaseEntity | null> {
    const filepath = this.store.entityFilePath(type, id);
    try {
      const result = await this.query<BaseEntity>(
        `SELECT * FROM read_json_auto('${filepath}')`,
      );
      return result.rows[0] ?? null;
    } catch {
      return null;
    }
  }

  async queryWhere(type: string, where: string): Promise<BaseEntity[]> {
    const pattern = this.globPattern(type);
    const result = await this.query<BaseEntity>(
      `SELECT * FROM read_json_auto('${pattern}', union_by_name=true) WHERE ${where}`,
    );
    return result.rows;
  }

  async queryAll(): Promise<BaseEntity[]> {
    const typeQueries = this.store.typeNames.map((type) => {
      const pattern = this.globPattern(type);
      return `SELECT * FROM read_json_auto('${pattern}', union_by_name=true)`;
    });
    const sql = typeQueries
      .map(
        (q) =>
          `SELECT id, type, name, tags, body, relations, metadata, created_at, updated_at FROM (${q})`,
      )
      .join(" UNION ALL ");

    const result = await this.query<BaseEntity>(sql);
    return result.rows;
  }

  async queryByTag(type: string, tag: string): Promise<BaseEntity[]> {
    return this.queryWhere(type, `list_contains(tags, '${tag}')`);
  }

  async search(text: string, type?: string): Promise<BaseEntity[]> {
    const escapedText = text.replace(/'/g, "''").toLowerCase();
    if (type) {
      const pattern = this.globPattern(type);
      const result = await this.query<BaseEntity>(
        `SELECT * FROM read_json_auto('${pattern}', union_by_name=true)
         WHERE lower(name) LIKE '%${escapedText}%'
            OR lower(body) LIKE '%${escapedText}%'`,
      );
      return result.rows;
    }

    const results: BaseEntity[] = [];
    for (const t of this.store.typeNames) {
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

  async create(type: string, data: EntityInput): Promise<BaseEntity> {
    const now = new Date().toISOString();
    const id = (data.id as string | undefined) ?? slugify(data.name);

    const entity: BaseEntity = {
      tags: [],
      relations: [],
      metadata: {},
      ...data,
      id,
      type,
      created_at: now,
      updated_at: now,
    };

    const validation = this.validator.validateSchema(entity);
    if (!validation.valid) {
      throw new Error(
        `Schema validation failed: ${validation.errors.map((e) => e.message).join("; ")}`,
      );
    }

    if (await this.store.exists(type, id)) {
      throw new Error(`Entity ${type}/${id} already exists`);
    }

    await this.store.write(entity);
    return entity;
  }

  async update(
    type: string,
    id: string,
    updates: Record<string, unknown>,
  ): Promise<BaseEntity> {
    const existing = await this.store.read(type, id);
    if (!existing) {
      throw new Error(`Entity ${type}/${id} not found`);
    }

    const updated: BaseEntity = {
      ...existing,
      ...updates,
      id,
      type,
      created_at: existing.created_at,
      updated_at: new Date().toISOString(),
    };

    const validation = this.validator.validateSchema(updated);
    if (!validation.valid) {
      throw new Error(
        `Schema validation failed: ${validation.errors.map((e) => e.message).join("; ")}`,
      );
    }

    await this.store.write(updated);
    return updated;
  }

  async delete(type: string, id: string): Promise<boolean> {
    return this.store.delete(type, id);
  }

  // -----------------------------------------------------------------------
  // Integrity
  // -----------------------------------------------------------------------

  async validate() {
    return this.validator.validateAll(this.store);
  }
}
