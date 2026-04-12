import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { FileStore } from "./file-store.js";
import type { BaseEntity } from "../schemas/types.js";

describe("FileStore", () => {
  let store: FileStore;
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "store-test-"));
    store = new FileStore({ worldDir: join(tempDir, "world") });
    await store.init();
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  const makeChar = (overrides: Partial<BaseEntity> = {}): BaseEntity => ({
    id: "test-char",
    type: "character",
    name: "Test Character",
    tags: ["test"],
    body: "A test character.",
    relations: [],
    metadata: {},
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-01T00:00:00.000Z",
    ...overrides,
  });

  it("writes and reads an entity", async () => {
    const char = makeChar();
    await store.write(char);

    const read = await store.read("character", "test-char");
    expect(read).toEqual(char);
  });

  it("returns null for non-existent entity", async () => {
    const read = await store.read("character", "nonexistent");
    expect(read).toBeNull();
  });

  it("lists entities by type", async () => {
    await store.write(makeChar({ id: "a", name: "A" }));
    await store.write(makeChar({ id: "b", name: "B" }));

    const list = await store.listByType("character");
    expect(list).toHaveLength(2);
    expect(list.map((e) => e.id).sort()).toEqual(["a", "b"]);
  });

  it("returns empty list for type with no entities", async () => {
    const list = await store.listByType("faction");
    expect(list).toEqual([]);
  });

  it("lists all entities across types", async () => {
    await store.write(makeChar());
    const loc: BaseEntity = {
      id: "test-loc",
      type: "location",
      name: "Test Location",
      tags: [],
      body: "A test location.",
      relations: [],
      metadata: {},
      created_at: "2025-01-01T00:00:00.000Z",
      updated_at: "2025-01-01T00:00:00.000Z",
    };
    await store.write(loc);

    const all = await store.listAll();
    expect(all).toHaveLength(2);
  });

  it("deletes an entity", async () => {
    await store.write(makeChar());
    expect(await store.exists("character", "test-char")).toBe(true);

    const deleted = await store.delete("character", "test-char");
    expect(deleted).toBe(true);
    expect(await store.exists("character", "test-char")).toBe(false);
  });

  it("delete returns false for non-existent entity", async () => {
    expect(await store.delete("character", "nope")).toBe(false);
  });

  it("collects all ids", async () => {
    await store.write(makeChar({ id: "char-1" }));
    await store.write(makeChar({ id: "char-2" }));
    const ids = await store.allIds();
    expect(ids.has("char-1")).toBe(true);
    expect(ids.has("char-2")).toBe(true);
  });

  it("generates slugified ids", () => {
    expect(FileStore.generateId("Elara Voss")).toBe("elara-voss");
    expect(FileStore.generateId("King Aldric III")).toBe("king-aldric-iii");
    expect(FileStore.generateId("The Iron Compact!")).toBe("the-iron-compact");
  });

  it("resolves entity file path correctly", () => {
    const path = store.entityFilePath("character", "elara-voss");
    expect(path).toContain("characters/elara-voss.json");
  });

  it("uses custom type registry for directory names", async () => {
    const customStore = new FileStore({
      worldDir: join(tempDir, "custom"),
      types: {
        planet: { plural: "planets" },
        species: { plural: "species" },
      },
    });

    expect(customStore.typeDirPath("planet")).toContain("planets");
    expect(customStore.typeNames).toEqual(["planet", "species"]);
  });
});
