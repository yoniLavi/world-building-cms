/**
 * Flat-file store: reads and writes entity JSON files on disk.
 *
 * Directory layout:
 *   <worldDir>/characters/<slug>.json
 *   <worldDir>/locations/<slug>.json
 *   ...
 *
 * This module is the only place that touches the filesystem directly.
 * All other layers go through this store (or through DuckDB which reads
 * the same files).
 */

import { readFile, writeFile, readdir, mkdir, unlink, access } from "node:fs/promises";
import { join } from "node:path";
import {
  type Entity,
  type EntityType,
  type BaseEntity,
  ENTITY_TYPES,
  entityTypeDir,
  slugify,
} from "../schemas/types.js";

export interface FileStoreOptions {
  /** Root directory of the world data (default: "world") */
  worldDir: string;
}

export class FileStore {
  readonly worldDir: string;

  constructor(opts: FileStoreOptions) {
    this.worldDir = opts.worldDir;
  }

  // -----------------------------------------------------------------------
  // Paths
  // -----------------------------------------------------------------------

  /** Directory for a given entity type, e.g. `world/characters` */
  typeDirPath(type: EntityType): string {
    return join(this.worldDir, entityTypeDir(type));
  }

  /** Full path for an entity file, e.g. `world/characters/elara-voss.json` */
  entityFilePath(type: EntityType, id: string): string {
    return join(this.typeDirPath(type), `${id}.json`);
  }

  // -----------------------------------------------------------------------
  // Read
  // -----------------------------------------------------------------------

  /** Read a single entity by type and id. Returns null if not found. */
  async read(type: EntityType, id: string): Promise<Entity | null> {
    const path = this.entityFilePath(type, id);
    try {
      const raw = await readFile(path, "utf-8");
      return JSON.parse(raw) as Entity;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  /** List all entities of a given type. */
  async listByType(type: EntityType): Promise<Entity[]> {
    const dir = this.typeDirPath(type);
    try {
      const files = await readdir(dir);
      const jsonFiles = files.filter((f) => f.endsWith(".json"));
      const results = await Promise.all(
        jsonFiles.map(async (f) => {
          const raw = await readFile(join(dir, f), "utf-8");
          return JSON.parse(raw) as Entity;
        }),
      );
      return results;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw err;
    }
  }

  /** List all entities across all types. */
  async listAll(): Promise<Entity[]> {
    const results = await Promise.all(
      ENTITY_TYPES.map((type) => this.listByType(type)),
    );
    return results.flat();
  }

  // -----------------------------------------------------------------------
  // Write
  // -----------------------------------------------------------------------

  /** Write an entity to disk. Creates the type directory if needed. */
  async write(entity: Entity): Promise<string> {
    const dir = this.typeDirPath(entity.type);
    await mkdir(dir, { recursive: true });
    const path = this.entityFilePath(entity.type, entity.id);
    const json = JSON.stringify(entity, null, 2) + "\n";
    await writeFile(path, json, "utf-8");
    return path;
  }

  // -----------------------------------------------------------------------
  // Delete
  // -----------------------------------------------------------------------

  /** Delete an entity file. Returns true if deleted, false if not found. */
  async delete(type: EntityType, id: string): Promise<boolean> {
    const path = this.entityFilePath(type, id);
    try {
      await unlink(path);
      return true;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw err;
    }
  }

  // -----------------------------------------------------------------------
  // Exists
  // -----------------------------------------------------------------------

  /** Check if an entity file exists. */
  async exists(type: EntityType, id: string): Promise<boolean> {
    const path = this.entityFilePath(type, id);
    try {
      await access(path);
      return true;
    } catch {
      return false;
    }
  }

  // -----------------------------------------------------------------------
  // ID helpers
  // -----------------------------------------------------------------------

  /** Collect a Set of all entity ids across every type. */
  async allIds(): Promise<Set<string>> {
    const all = await this.listAll();
    return new Set(all.map((e) => e.id));
  }

  /** Generate an entity id from a name (slug). */
  static generateId(name: string): string {
    return slugify(name);
  }

  // -----------------------------------------------------------------------
  // Init — ensure all type directories exist
  // -----------------------------------------------------------------------

  async init(): Promise<void> {
    await Promise.all(
      ENTITY_TYPES.map((type) => mkdir(this.typeDirPath(type), { recursive: true })),
    );
  }
}
