import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { WorldEngine } from "./engine.js";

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
        body: "A wandering mage from the Northern Reaches.",
        tags: ["mage", "protagonist"],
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
        body: "A vast ancient forest in the western reaches.",
        tags: ["forest", "elven"],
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
        body: "A military alliance of northern kingdoms.",
        tags: ["military", "alliance"],
        motto: "Strength in unity",
        alignment: "lawful neutral",
      });

      expect(faction.id).toBe("iron-compact");
      expect(faction.motto).toBe("Strength in unity");
    });

    it("creates an event", async () => {
      const event = await engine.create("event", {
        name: "Battle of Ashenvale",
        body: "A decisive battle that shaped the region's future.",
        tags: ["battle", "war"],
        date_in_world: "Year 1042, Third Age",
        outcome: "Pyrrhic victory for the Iron Compact",
      });

      expect(event.id).toBe("battle-of-ashenvale");
      expect(event.type).toBe("event");
    });

    it("creates an item", async () => {
      const item = await engine.create("item", {
        name: "Ember Crown",
        body: "A crown forged in dragonfire, said to grant dominion over flame.",
        tags: ["artifact", "crown"],
        item_type: "artifact",
        rarity: "legendary",
      });

      expect(item.id).toBe("ember-crown");
      expect(item.item_type).toBe("artifact");
    });

    it("creates a lore entry", async () => {
      const lore = await engine.create("lore", {
        name: "The Weave",
        body: "The fundamental fabric of magical energy permeating the world.",
        tags: ["magic"],
        category: "magic_system",
        scope: "global",
      });

      expect(lore.id).toBe("the-weave");
      expect(lore.category).toBe("magic_system");
    });

    it("defaults tags, relations, and metadata to empty", async () => {
      const char = await engine.create("character", {
        name: "Minimal",
        body: "Just a name and body.",
      });

      expect(char.tags).toEqual([]);
      expect(char.relations).toEqual([]);
      expect(char.metadata).toEqual({});
    });

    it("supports custom id", async () => {
      const char = await engine.create("character", {
        id: "custom-id-123",
        name: "Test Character",
        body: "A test.",
      });

      expect(char.id).toBe("custom-id-123");
    });

    it("rejects duplicate ids", async () => {
      await engine.create("character", {
        name: "Elara Voss",
        body: "First",
      });

      await expect(
        engine.create("character", {
          name: "Elara Voss",
          body: "Duplicate",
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
        body: "The aging king of the Northern Reaches.",
        tags: ["royalty"],
        status: "alive",
      });

      const updated = await engine.update("character", "king-aldric", {
        status: "dead",
        body: "The late king of the Northern Reaches, slain in the War of Ash.",
      });

      expect(updated.status).toBe("dead");
      expect(updated.name).toBe("King Aldric");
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
        body: "Brief existence.",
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
        body: "A military alliance.",
        tags: ["military"],
        alignment: "lawful neutral",
      });

      await engine.create("faction", {
        name: "Shadow Guild",
        body: "An underground network of thieves and spies.",
        tags: ["criminal"],
        alignment: "chaotic evil",
      });

      await engine.create("character", {
        name: "Commander Vex",
        body: "A battle-hardened commander of the Iron Compact.",
        tags: ["military", "leader"],
        faction_id: "iron-compact",
        status: "alive",
      });

      await engine.create("character", {
        name: "Silken",
        body: "Master of disguise and infiltration.",
        tags: ["rogue", "spy"],
        faction_id: "shadow-guild",
        status: "alive",
      });

      await engine.create("location", {
        name: "Ashenvale",
        body: "Ancient forest.",
        tags: ["forest"],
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
        body: "A faction.",
      });

      await engine.create("character", {
        name: "Commander Vex",
        body: "A commander.",
        relations: [
          {
            target_id: "iron-compact",
            target_type: "faction",
            relation: "member_of",
          },
        ],
        faction_id: "iron-compact",
      });

      const result = await engine.validate();
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("catches broken foreign key references", async () => {
      await engine.create("character", {
        name: "Orphan",
        body: "Has a broken reference.",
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
        body: "Has a broken relation.",
        relations: [
          {
            target_id: "ghost",
            target_type: "character",
            relation: "enemy_of",
          },
        ],
      });

      const result = await engine.validate();
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.message.includes("ghost"))).toBe(true);
    });

    it("rejects invalid schema at create time", async () => {
      await expect(
        engine.create("character", {
          name: "", // empty name should fail minLength
          body: "test",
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
        body: "A powerful mage who studied the arcane arts in the Tower of Winds. She specializes in elemental magic and fire spells.",
        tags: ["mage", "protagonist"],
      });

      await engine.create("character", {
        name: "Brok Ironhand",
        body: "A dwarven blacksmith who forges legendary weapons. Known for his mastery of metallurgy and combat.",
        tags: ["warrior", "blacksmith"],
      });

      await engine.create("location", {
        name: "Tower of Winds",
        body: "An ancient tower where mages study the arcane arts and practice elemental magic.",
        tags: ["magic", "academy"],
      });

      await engine.reindex();

      const results = await engine.semanticSearch("arcane magic elemental spells");
      expect(results.length).toBeGreaterThan(0);

      const mageIdx = results.findIndex((r) => r.id === "elara-voss");
      const towerIdx = results.findIndex((r) => r.id === "tower-of-winds");
      const smithIdx = results.findIndex((r) => r.id === "brok-ironhand");

      expect(mageIdx).toBeLessThan(smithIdx);
      expect(towerIdx).toBeLessThan(smithIdx);
    });

    it("filters by entity type", async () => {
      await engine.create("character", {
        name: "Fire Mage",
        body: "A mage who controls fire.",
        tags: ["mage"],
      });

      await engine.create("location", {
        name: "Fire Temple",
        body: "A temple dedicated to fire magic.",
        tags: ["temple"],
      });

      await engine.reindex();

      const results = await engine.semanticSearch("fire magic", {
        type: "character",
      });
      expect(results.every((r) => r.type === "character")).toBe(true);
    });
  });

  // -----------------------------------------------------------------------
  // Custom entity types
  // -----------------------------------------------------------------------

  describe("custom types", () => {
    let customEngine: WorldEngine;

    beforeEach(async () => {
      customEngine = new WorldEngine({
        worldDir: join(tempDir, "custom-world"),
        indexDir: join(tempDir, ".custom-index"),
        config: {
          name: "Sci-Fi Universe",
          types: {
            planet: {
              plural: "planets",
              fields: {
                system: { type: "string" },
                classification: { type: "string", enum: ["terrestrial", "gas_giant", "ice_world"] },
                population: { type: "integer", minimum: 0 },
              },
            },
            species: {
              plural: "species",
              fields: {
                homeworld_id: { type: "string", reference: true },
                intelligence: { type: "string" },
                lifespan: { type: "integer" },
              },
            },
          },
        },
      });
      await customEngine.open();
    });

    afterEach(() => {
      customEngine.close();
    });

    it("registers custom types alongside built-ins", () => {
      expect(customEngine.typeNames).toContain("character");
      expect(customEngine.typeNames).toContain("planet");
      expect(customEngine.typeNames).toContain("species");
    });

    it("creates and queries custom type entities", async () => {
      const planet = await customEngine.create("planet", {
        name: "Kepler-442b",
        body: "A rocky super-Earth in the habitable zone of its star.",
        tags: ["habitable"],
        system: "Kepler-442",
        classification: "terrestrial",
        population: 0,
      });

      expect(planet.id).toBe("kepler-442b");
      expect(planet.type).toBe("planet");
      expect(planet.system).toBe("Kepler-442");

      const planets = await customEngine.list("planet");
      expect(planets).toHaveLength(1);
    });

    it("validates custom type schemas", async () => {
      await expect(
        customEngine.create("planet", {
          name: "Bad Planet",
          body: "Invalid classification",
          classification: "plasma", // not in enum
        }),
      ).rejects.toThrow("Schema validation failed");
    });

    it("checks referential integrity for custom FK fields", async () => {
      await customEngine.create("species", {
        name: "Aelori",
        body: "A telepathic species from a now-destroyed world.",
        homeworld_id: "nonexistent-planet",
      });

      const result = await customEngine.validate();
      expect(result.valid).toBe(false);
      expect(result.errors[0].message).toContain("nonexistent-planet");
    });

    it("validates custom types with valid cross-references", async () => {
      await customEngine.create("planet", {
        name: "Aelor Prime",
        body: "Homeworld of the Aelori.",
        system: "Aelor",
        classification: "terrestrial",
      });

      await customEngine.create("species", {
        name: "Aelori",
        body: "A telepathic species.",
        homeworld_id: "aelor-prime",
      });

      const result = await customEngine.validate();
      expect(result.valid).toBe(true);
    });

    it("can exclude built-in types", async () => {
      const minimalEngine = new WorldEngine({
        worldDir: join(tempDir, "minimal-world"),
        indexDir: join(tempDir, ".minimal-index"),
        config: {
          name: "Minimal",
          builtInTypes: false,
          types: {
            note: {
              plural: "notes",
              fields: {
                priority: { type: "string", enum: ["low", "medium", "high"] },
              },
            },
          },
        },
      });
      await minimalEngine.open();

      expect(minimalEngine.typeNames).toEqual(["note"]);
      expect(minimalEngine.typeNames).not.toContain("character");

      await minimalEngine.create("note", {
        name: "First Note",
        body: "This is a note.",
        priority: "high",
      });

      const notes = await minimalEngine.list("note");
      expect(notes).toHaveLength(1);

      minimalEngine.close();
    });
  });
});
