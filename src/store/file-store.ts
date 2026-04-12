/**
 * Flat-file store: reads and writes entity JSON files on disk.
 *
 * Directory layout:
 *   <worldDir>/characters/<slug>.json
 *   <worldDir>/locations/<slug>.json
 *   <worldDir>/planets/<slug>.json      ← custom types work the same way
 *   ...
 *
 * This module is the only place that touches the filesystem directly.
 * All other layers go through this store (or through DuckDB which reads
 * the same files).
 */

import { readFile, writeFile, readdir, mkdir, unlink, access } from "node:fs/promises";
import { join } from "node:path";
import type { BaseEntity } from "../schemas/types.js";
import { slugify } from "../schemas/types.js";
import type { TypeDef } from "../config.js";
import { BUILT_IN_TYPE_DEFS } from "../config.js";

export interface FileStoreOptions {
  /** Root directory of the world data (default: "world") */
  worldDir: string;
  /** Type registry: typeName → TypeDef. Defaults to built-in types. */
  types?: Record<string, TypeDef>;
}

export class FileStore {
  readonly worldDir: string;
  /** Map of typeName → TypeDef for all registered entity types. */
  readonly types: Record<string, TypeDef>;

  constructor(opts: FileStoreOptions) {
    this.worldDir = opts.worldDir;
    this.types = opts.types ?? BUILT_IN_TYPE_DEFS;
  }

  /** All registered type names. */
  get typeNames(): string[] {
    return Object.keys(this.types);
  }

  // -----------------------------------------------------------------------
  // Paths
  // -----------------------------------------------------------------------

  /** Directory for a given entity type, e.g. `world/characters` */
  typeDirPath(type: string): string {
    const def = this.types[type];
    const dirName = def?.plural ?? type;
    return join(this.worldDir, dirName);
  }

  /** Full path for an entity file, e.g. `world/characters/elara-voss.json` */
  entityFilePath(type: string, id: string): string {
    return join(this.typeDirPath(type), `${id}.json`);
  }

  // -----------------------------------------------------------------------
  // Read
  // -----------------------------------------------------------------------

  /** Read a single entity by type and id. Returns null if not found. */
  async read(type: string, id: string): Promise<BaseEntity | null> {
    const path = this.entityFilePath(type, id);
    try {
      const raw = await readFile(path, "utf-8");
      return JSON.parse(raw) as BaseEntity;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  /** List all entities of a given type. */
  async listByType(type: string): Promise<BaseEntity[]> {
    const dir = this.typeDirPath(type);
    try {
      const files = await readdir(dir);
      const jsonFiles = files.filter((f) => f.endsWith(".json"));
      const results = await Promise.all(
        jsonFiles.map(async (f) => {
          const raw = await readFile(join(dir, f), "utf-8");
          return JSON.parse(raw) as BaseEntity;
        }),
      );
      return results;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw err;
    }
  }

  /** List all entities across all registered types. */
  async listAll(): Promise<BaseEntity[]> {
    const results = await Promise.all(
      this.typeNames.map((type) => this.listByType(type)),
    );
    return results.flat();
  }

  // -----------------------------------------------------------------------
  // Write
  // -----------------------------------------------------------------------

  /** Write an entity to disk. Creates the type directory if needed. */
  async write(entity: BaseEntity): Promise<string> {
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
  async delete(type: string, id: string): Promise<boolean> {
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
  async exists(type: string, id: string): Promise<boolean> {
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
      this.typeNames.map((type) =>
        mkdir(this.typeDirPath(type), { recursive: true }),
      ),
    );
  }
}
