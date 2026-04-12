import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { WorldEngine } from "./engine.js";
import type { Character, Faction, Location } from "./schemas/types.js";

describe("WorldEngine", () => {
  let engine: WorldEngine;
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "world-test-"));
    engine = new WorldEngine({
      worldDir: join(tempDir, "world"),
      indexDir: join(tempDir, ".worldindex"),
    });
    await engine.open();
  });

  afterEach(async () => {
    engine.close();
    await rm(tempDir, { recursive: true, force: true });
  });

  // -----------------------------------------------------------------------
  // CRUD
  // -----------------------------------------------------------------------

  describe("create + get", () => {
    it("creates a character and retrieves it by id", async () => {
      const char = await engine.create("character", {
        name: "Elara Voss",
        tags: ["mage", "protagonist"],
        body: "A wandering mage from the Northern Reaches.",
        relations: [],
        metadata: {},
        species: "human",
        status: "alive",
      });

      expect(char.id).toBe("elara-voss");
      expect(char.type).toBe("character");
      expect(char.name).toBe("Elara Voss");
      expect(char.created_at).toBeTruthy();

      const fetched = await engine.get("character", "elara-voss");
      expect(fetched).not.toBeNull();
      expect(fetched!.name).toBe("Elara Voss");
    });

    it("creates a location", async () => {
      const loc = await engine.create("location", {
        name: "Ashenvale",
        tags: ["forest", "elven"],
        body: "A vast ancient forest in the western reaches.",
        relations: [],
        metadata: {},
        region: "Western Reaches",
        climate: "temperate",
        population: 12000,
      });

      expect(loc.id).toBe("ashenvale");
      expect(loc.type).toBe("location");
      expect(loc.population).toBe(12000);
    });

    it("creates a faction", async () => {
      const faction = await engine.create("faction", {
        name: "Iron Compact",
        tags: ["military", "alliance"],
        body: "A military alliance of northern kingdoms.",
        relations: [],
        metadata: {},
        motto: "Strength in unity",
        alignment: "lawful neutral",
      });

      expect(faction.id).toBe("iron-compact");
      expect(faction.motto).toBe("Strength in unity");
    });

    it("creates an event", async () => {
      const event = await engine.create("event", {
        name: "Battle of Ashenvale",
        tags: ["battle", "war"],
        body: "A decisive battle that shaped the region's future.",
        relations: [],
        metadata: {},
        date_in_world: "Year 1042, Third Age",
        outcome: "Pyrrhic victory for the Iron Compact",
      });

      expect(event.id).toBe("battle-of-ashenvale");
      expect(event.type).toBe("event");
    });

    it("creates an item", async () => {
      const item = await engine.create("item", {
        name: "Ember Crown",
        tags: ["artifact", "crown"],
        body: "A crown forged in dragonfire, said to grant dominion over flame.",
        relations: [],
        metadata: {},
        item_type: "artifact",
        rarity: "legendary",
      });

      expect(item.id).toBe("ember-crown");
      expect(item.item_type).toBe("artifact");
    });

    it("creates a lore entry", async () => {
      const lore = await engine.create("lore", {
        name: "The Weave",
        tags: ["magic"],
        body: "The fundamental fabric of magical energy permeating the world.",
        relations: [],
        metadata: {},
        category: "magic_system",
        scope: "global",
      });

      expect(lore.id).toBe("the-weave");
      expect(lore.category).toBe("magic_system");
    });

    it("supports custom id", async () => {
      const char = await engine.create("character", {
        id: "custom-id-123",
        name: "Test Character",
        tags: [],
        body: "A test.",
        relations: [],
        metadata: {},
      });

      expect(char.id).toBe("custom-id-123");
    });

    it("rejects duplicate ids", async () => {
      await engine.create("character", {
        name: "Elara Voss",
        tags: [],
        body: "First",
        relations: [],
        metadata: {},
      });

      await expect(
        engine.create("character", {
          name: "Elara Voss",
          tags: [],
          body: "Duplicate",
          relations: [],
          metadata: {},
        }),
      ).rejects.toThrow("already exists");
    });
  });

  // -----------------------------------------------------------------------
  // Update
  // -----------------------------------------------------------------------

  describe("update", () => {
    it("updates a character's fields", async () => {
      await engine.create("character", {
        name: "King Aldric",
        tags: ["royalty"],
        body: "The aging king of the Northern Reaches.",
        relations: [],
        metadata: {},
        status: "alive",
      });

      const updated = await engine.update("character", "king-aldric", {
        status: "dead",
        body: "The late king of the Northern Reaches, slain in the War of Ash.",
      });

      expect(updated.status).toBe("dead");
      expect(updated.name).toBe("King Aldric"); // unchanged
      expect(updated.updated_at).not.toBe(updated.created_at);
    });

    it("rejects update of non-existent entity", async () => {
      await expect(
        engine.update("character", "nobody", { body: "test" }),
      ).rejects.toThrow("not found");
    });
  });

  // -----------------------------------------------------------------------
  // Delete
  // -----------------------------------------------------------------------

  describe("delete", () => {
    it("deletes an entity", async () => {
      await engine.create("character", {
        name: "Doomed NPC",
        tags: [],
        body: "Brief existence.",
        relations: [],
        metadata: {},
      });

      const deleted = await engine.delete("character", "doomed-npc");
      expect(deleted).toBe(true);

      const fetched = await engine.get("character", "doomed-npc");
      expect(fetched).toBeNull();
    });

    it("returns false for non-existent entity", async () => {
      const deleted = await engine.delete("character", "nonexistent");
      expect(deleted).toBe(false);
    });
  });

  // -----------------------------------------------------------------------
  // Queries via DuckDB
  // -----------------------------------------------------------------------

  describe("queries", () => {
    beforeEach(async () => {
      await engine.create("faction", {
        name: "Iron Compact",
        tags: ["military"],
        body: "A military alliance.",
        relations: [],
        metadata: {},
        alignment: "lawful neutral",
      });

      await engine.create("faction", {
        name: "Shadow Guild",
        tags: ["criminal"],
        body: "An underground network of thieves and spies.",
        relations: [],
        metadata: {},
        alignment: "chaotic evil",
      });

      await engine.create("character", {
        name: "Commander Vex",
        tags: ["military", "leader"],
        body: "A battle-hardened commander of the Iron Compact.",
        relations: [],
        metadata: {},
        faction_id: "iron-compact",
        status: "alive",
      });

      await engine.create("character", {
        name: "Silken",
        tags: ["rogue", "spy"],
        body: "Master of disguise and infiltration.",
        relations: [],
        metadata: {},
        faction_id: "shadow-guild",
        status: "alive",
      });

      await engine.create("location", {
        name: "Ashenvale",
        tags: ["forest"],
        body: "Ancient forest.",
        relations: [],
        metadata: {},
        region: "west",
      });
    });

    it("lists all entities of a type", async () => {
      const factions = await engine.list("faction");
      expect(factions).toHaveLength(2);
    });

    it("queries with WHERE clause", async () => {
      const ironMembers = await engine.queryWhere(
        "character",
        "faction_id = 'iron-compact'",
      );
      expect(ironMembers).toHaveLength(1);
      expect(ironMembers[0].name).toBe("Commander Vex");
    });

    it("executes raw SQL across entity files", async () => {
      const result = await engine.sql<{ name: string; faction_id: string }>(
        `SELECT name, faction_id FROM read_json_auto('${engine.store.worldDir}/characters/*.json', union_by_name=true) ORDER BY name`,
      );
      expect(result.rowCount).toBe(2);
      expect(result.rows[0].name).toBe("Commander Vex");
      expect(result.rows[1].name).toBe("Silken");
    });
  });

  // -----------------------------------------------------------------------
  // Validation
  // -----------------------------------------------------------------------

  describe("validation", () => {
    it("validates a world with valid references", async () => {
      await engine.create("faction", {
        name: "Iron Compact",
        tags: [],
        body: "A faction.",
        relations: [],
        metadata: {},
      });

      await engine.create("character", {
        name: "Commander Vex",
        tags: [],
        body: "A commander.",
        relations: [
          {
            target_id: "iron-compact",
            target_type: "faction",
            relation: "member_of",
          },
        ],
        metadata: {},
        faction_id: "iron-compact",
      });

      const result = await engine.validate();
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("catches broken foreign key references", async () => {
      await engine.create("character", {
        name: "Orphan",
        tags: [],
        body: "Has a broken reference.",
        relations: [],
        metadata: {},
        faction_id: "nonexistent-faction",
      });

      const result = await engine.validate();
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0].message).toContain("nonexistent-faction");
    });

    it("catches broken relation targets", async () => {
      await engine.create("character", {
        name: "Broken Relations",
        tags: [],
        body: "Has a broken relation.",
        relations: [
          {
            target_id: "ghost",
            target_type: "character",
            relation: "enemy_of",
          },
        ],
        metadata: {},
      });

      const result = await engine.validate();
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.message.includes("ghost"))).toBe(true);
    });

    it("rejects invalid schema at create time", async () => {
      await expect(
        engine.create("character", {
          name: "", // empty name should fail minLength
          tags: [],
          body: "test",
          relations: [],
          metadata: {},
        }),
      ).rejects.toThrow("Schema validation failed");
    });
  });

  // -----------------------------------------------------------------------
  // Semantic search
  // -----------------------------------------------------------------------

  describe("semantic search", () => {
    it("finds entities by semantic similarity", async () => {
      await engine.create("character", {
        name: "Elara Voss",
        tags: ["mage", "protagonist"],
        body: "A powerful mage who studied the arcane arts in the Tower of Winds. She specializes in elemental magic and fire spells.",
        relations: [],
        metadata: {},
      });

      await engine.create("character", {
        name: "Brok Ironhand",
        tags: ["warrior", "blacksmith"],
        body: "A dwarven blacksmith who forges legendary weapons. Known for his mastery of metallurgy and combat.",
        relations: [],
        metadata: {},
      });

      await engine.create("location", {
        name: "Tower of Winds",
        tags: ["magic", "academy"],
        body: "An ancient tower where mages study the arcane arts and practice elemental magic.",
        relations: [],
        metadata: {},
      });

      await engine.reindex();

      const results = await engine.semanticSearch("arcane magic elemental spells");
      expect(results.length).toBeGreaterThan(0);

      // The mage and the tower should rank higher than the blacksmith
      const mageIdx = results.findIndex((r) => r.id === "elara-voss");
      const towerIdx = results.findIndex((r) => r.id === "tower-of-winds");
      const smithIdx = results.findIndex((r) => r.id === "brok-ironhand");

      expect(mageIdx).toBeLessThan(smithIdx);
      expect(towerIdx).toBeLessThan(smithIdx);
    });

    it("filters by entity type", async () => {
      await engine.create("character", {
        name: "Fire Mage",
        tags: ["mage"],
        body: "A mage who controls fire.",
        relations: [],
        metadata: {},
      });

      await engine.create("location", {
        name: "Fire Temple",
        tags: ["temple"],
        body: "A temple dedicated to fire magic.",
        relations: [],
        metadata: {},
      });

      await engine.reindex();

      const results = await engine.semanticSearch("fire magic", {
        type: "character",
      });
      expect(results.every((r) => r.type === "character")).toBe(true);
    });
  });
});
