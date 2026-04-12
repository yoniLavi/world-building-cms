import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Validator } from "./validator.js";
import { FileStore } from "../store/file-store.js";
import type { Character, Faction } from "../schemas/types.js";

describe("Validator", () => {
  const validator = new Validator();

  describe("schema validation", () => {
    const validChar: Character = {
      id: "test",
      type: "character",
      name: "Test",
      tags: [],
      body: "A test character.",
      relations: [],
      metadata: {},
      created_at: "2025-01-01T00:00:00.000Z",
      updated_at: "2025-01-01T00:00:00.000Z",
      status: "alive",
    };

    it("accepts a valid character", () => {
      const result = validator.validateSchema(validChar);
      expect(result.valid).toBe(true);
    });

    it("rejects missing required fields", () => {
      const { name, ...noName } = validChar;
      const result = validator.validateSchema(noName);
      expect(result.valid).toBe(false);
    });

    it("rejects invalid entity type", () => {
      const result = validator.validateSchema({ ...validChar, type: "dragon" });
      expect(result.valid).toBe(false);
    });

    it("rejects empty id", () => {
      const result = validator.validateSchema({ ...validChar, id: "" });
      expect(result.valid).toBe(false);
    });

    it("rejects invalid status enum", () => {
      const result = validator.validateSchema({ ...validChar, status: "sleeping" });
      expect(result.valid).toBe(false);
    });

    it("rejects additional properties", () => {
      const result = validator.validateSchema({ ...validChar, powerLevel: 9000 });
      expect(result.valid).toBe(false);
    });

    it("validates a faction", () => {
      const faction: Faction = {
        id: "test-faction",
        type: "faction",
        name: "Test Faction",
        tags: [],
        body: "desc",
        relations: [],
        metadata: {},
        created_at: "2025-01-01T00:00:00.000Z",
        updated_at: "2025-01-01T00:00:00.000Z",
        motto: "Unity!",
      };
      expect(validator.validateSchema(faction).valid).toBe(true);
    });

    it("validates relations within an entity", () => {
      const result = validator.validateSchema({
        ...validChar,
        relations: [
          {
            target_id: "some-faction",
            target_type: "faction",
            relation: "member_of",
          },
        ],
      });
      expect(result.valid).toBe(true);
    });

    it("rejects malformed relations", () => {
      const result = validator.validateSchema({
        ...validChar,
        relations: [{ target_id: "x" }], // missing target_type and relation
      });
      expect(result.valid).toBe(false);
    });
  });

  describe("referential integrity", () => {
    let store: FileStore;
    let tempDir: string;

    beforeEach(async () => {
      tempDir = await mkdtemp(join(tmpdir(), "val-test-"));
      store = new FileStore({ worldDir: join(tempDir, "world") });
      await store.init();
    });

    afterEach(async () => {
      await rm(tempDir, { recursive: true, force: true });
    });

    it("passes when all references are valid", async () => {
      const faction: Faction = {
        id: "iron-compact",
        type: "faction",
        name: "Iron Compact",
        tags: [],
        body: "A faction.",
        relations: [],
        metadata: {},
        created_at: "2025-01-01T00:00:00.000Z",
        updated_at: "2025-01-01T00:00:00.000Z",
      };
      await store.write(faction);

      const char: Character = {
        id: "vex",
        type: "character",
        name: "Vex",
        tags: [],
        body: "A character.",
        relations: [
          { target_id: "iron-compact", target_type: "faction", relation: "member_of" },
        ],
        metadata: {},
        created_at: "2025-01-01T00:00:00.000Z",
        updated_at: "2025-01-01T00:00:00.000Z",
        faction_id: "iron-compact",
      };
      await store.write(char);

      const result = await validator.checkIntegrity(store);
      expect(result.valid).toBe(true);
    });

    it("reports broken foreign key", async () => {
      const char: Character = {
        id: "orphan",
        type: "character",
        name: "Orphan",
        tags: [],
        body: "Broken ref.",
        relations: [],
        metadata: {},
        created_at: "2025-01-01T00:00:00.000Z",
        updated_at: "2025-01-01T00:00:00.000Z",
        faction_id: "does-not-exist",
      };
      await store.write(char);

      const result = await validator.checkIntegrity(store);
      expect(result.valid).toBe(false);
      expect(result.errors[0].field).toBe("faction_id");
    });

    it("reports broken relation target", async () => {
      const char: Character = {
        id: "bad-rel",
        type: "character",
        name: "Bad Rel",
        tags: [],
        body: "Broken relation.",
        relations: [
          { target_id: "ghost", target_type: "character", relation: "enemy_of" },
        ],
        metadata: {},
        created_at: "2025-01-01T00:00:00.000Z",
        updated_at: "2025-01-01T00:00:00.000Z",
      };
      await store.write(char);

      const result = await validator.checkIntegrity(store);
      expect(result.valid).toBe(false);
      expect(result.errors[0].message).toContain("ghost");
    });

    it("validateAll checks both schema and integrity", async () => {
      const char: Character = {
        id: "mixed",
        type: "character",
        name: "Mixed Issues",
        tags: [],
        body: "test",
        relations: [],
        metadata: {},
        created_at: "2025-01-01T00:00:00.000Z",
        updated_at: "2025-01-01T00:00:00.000Z",
        faction_id: "missing",
      };
      await store.write(char);

      const result = await validator.validateAll(store);
      expect(result.valid).toBe(false);
    });
  });
});
