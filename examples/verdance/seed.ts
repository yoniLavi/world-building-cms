#!/usr/bin/env tsx
/**
 * Seed script for the Verdance example world.
 *
 * A dying world where magic flows from ancient wellsprings. Uses only
 * the built-in entity types to demonstrate the default workflow.
 *
 * Run:  npx tsx examples/verdance/seed.ts
 */

import { WorldEngine, loadWorldConfig } from "../../src/index.js";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  const config = await loadWorldConfig(join(__dirname, "world.config.json"));
  const engine = new WorldEngine({
    worldDir: join(__dirname, "world"),
    indexDir: join(__dirname, ".worldindex"),
    config,
  });
  await engine.open();

  console.log(`Seeding world: ${config.name}`);
  console.log(`${config.description}\n`);

  // ---------------------------------------------------------------------------
  // Locations
  // ---------------------------------------------------------------------------

  await engine.create("location", {
    name: "The Emerald Spire",
    body: "A tower of living crystal that rises half a mile above the Greenveil Forest. The last major wellspring pulses at its heart, visible as a column of green-gold light that pierces the clouds on clear nights. The Keepers have fortified it into a combination temple, library, and fortress. Its walls hum with a frequency that repels the Withering — for now.",
    tags: ["wellspring", "fortress", "sacred"],
    region: "Greenveil Heartland",
    climate: "magically temperate",
    population: 3200,
  });

  await engine.create("location", {
    name: "Dusthaven",
    body: "A frontier town built from the bones of a dead wellspring. When the Ashwell went dark forty years ago, most people fled. Those who stayed learned to survive without magic — or learned to buy it. Now Dusthaven is the largest free market for bottled wellspring essence, attracting traders, Harvesters, and the desperate in equal measure. The buildings are bleached grey by the Withering that encroaches from the east.",
    tags: ["frontier", "trade", "withered"],
    region: "The Pallid Steppe",
    climate: "arid",
    population: 8500,
  });

  await engine.create("location", {
    name: "The Withered Reach",
    body: "What was once the most fertile region on the continent — fed by three overlapping wellsprings — is now a dead zone spanning hundreds of miles. No magic functions here. Plants grow brittle and grey. Animals that wander in sicken within hours. The ground itself has a faintly crystalline texture, as if the earth is slowly turning to ash. Expeditions into the deep Reach rarely return, and those that do speak of geometry that doesn't behave.",
    tags: ["dead-zone", "wasteland", "mystery"],
    region: "Eastern Reaches",
    climate: "dead",
  });

  await engine.create("location", {
    name: "The Rootvault",
    body: "A vast underground network of tunnels beneath the Greenveil Forest, where the wellspring's power is strongest. The Keepers' most sacred archives are kept here, carved into walls of living crystal. The deeper chambers have not been opened in centuries — the wards require a concentration of magic that no living Keeper can produce alone.",
    tags: ["underground", "sacred", "archive"],
    region: "Greenveil Heartland",
    parent_location_id: "the-emerald-spire",
  });

  // ---------------------------------------------------------------------------
  // Factions
  // ---------------------------------------------------------------------------

  await engine.create("faction", {
    name: "The Keepers of the Spring",
    body: "An ancient order sworn to protect the wellsprings and steward the world's magic. Once the most respected institution on the continent, their numbers have dwindled alongside the springs they guard. The remaining Keepers are divided: the orthodox majority insist on preservation and rationing, while a growing reformist wing argues for radical action — including weaponizing what remains. They maintain the Emerald Spire as their last true stronghold.",
    tags: ["protectors", "ancient", "declining"],
    motto: "We tend the light that others may see.",
    headquarters_id: "the-emerald-spire",
    alignment: "lawful good",
  });

  await engine.create("faction", {
    name: "The Harvesters Compact",
    body: "A loose alliance of merchants, alchemists, and opportunists who extract, bottle, and sell wellspring essence. They argue that hoarding magic in dying springs helps no one — better to extract it while it lasts and distribute it to those who can pay. Their methods accelerate wellspring depletion, which the Keepers consider tantamount to murder. The Compact's real power lies in its network: they have agents in every major city and a monopoly on essence trade routes.",
    tags: ["merchants", "extractors", "pragmatic"],
    motto: "What good is a candle in a sealed room?",
    alignment: "neutral",
  });

  // ---------------------------------------------------------------------------
  // Characters
  // ---------------------------------------------------------------------------

  await engine.create("character", {
    name: "Lirien Ashvale",
    body: "Last surviving member of the Keepers' Inner Circle, a rank that once held thirteen. Lirien has spent two centuries studying the wellsprings and is the foremost authority on their behavior. She discovered the pattern in the dying — that the springs are not failing randomly but going dark in a spiral, converging on the Emerald Spire. This finding, which she has shared with no one outside the Circle, haunts her every decision. She leads the Keepers with quiet ferocity, but privately she is preparing for the possibility that the Spire's spring will die too.",
    tags: ["keeper", "scholar", "leader", "elven"],
    species: "elf",
    status: "alive",
    title: "Last of the Inner Circle",
    faction_id: "the-keepers-of-the-spring",
    location_id: "the-emerald-spire",
    relations: [
      { target_id: "the-keepers-of-the-spring", target_type: "faction", relation: "leads" },
      { target_id: "the-emerald-spire", target_type: "location", relation: "resides_at" },
    ],
  });

  await engine.create("character", {
    name: "Thorne Blackthistle",
    body: "A former soldier turned merchant lord who united the scattered essence traders into the Harvesters' Compact. Thorne grew up in a village that died when its wellspring failed — he watched his family wither alongside the land. This left him with a burning conviction that magic should not be locked away by monks while people suffer. He is ruthless in business, genuinely believes he is helping people, and is completely unwilling to consider that his extraction methods might be making the problem worse. He keeps a vial of dead wellspring water around his neck as a reminder.",
    tags: ["merchant", "leader", "pragmatist", "human"],
    species: "human",
    status: "alive",
    title: "Compact-Marshal",
    faction_id: "the-harvesters-compact",
    location_id: "dusthaven",
    relations: [
      { target_id: "the-harvesters-compact", target_type: "faction", relation: "leads" },
      { target_id: "lirien-ashvale", target_type: "character", relation: "rival_of" },
    ],
  });

  await engine.create("character", {
    name: "Whisper",
    body: "No one knows Whisper's real name, species, or age. They appear differently to everyone who meets them — sometimes as an old woman, sometimes as a child, sometimes as a voice with no body at all. What is known: Whisper has information networks that span both the Keepers and the Compact, they trade exclusively in secrets and favors, and they have been seen inside the Withered Reach and returned unchanged. Some believe Whisper is a manifestation of the dying wellsprings themselves. Whisper finds this theory amusing but neither confirms nor denies it.",
    tags: ["mysterious", "broker", "neutral", "shapeshifter"],
    species: "unknown",
    status: "alive",
    title: "The Broker",
    location_id: "dusthaven",
    relations: [
      { target_id: "lirien-ashvale", target_type: "character", relation: "informant_to" },
      { target_id: "thorne-blackthistle", target_type: "character", relation: "informant_to" },
    ],
  });

  // ---------------------------------------------------------------------------
  // Items
  // ---------------------------------------------------------------------------

  await engine.create("item", {
    name: "The Verdance Seed",
    body: "A fist-sized crystalline seed, warm to the touch, that pulses with a green light matching the rhythm of the Emerald Spire's wellspring. According to Keeper lore, the Seed was harvested from the First Spring at the dawn of the world and can be planted to birth a new wellspring — but only in ground that has never known magic. The problem: after millennia of wellspring activity, no such ground is believed to exist on the continent. The Seed is kept in the deepest chamber of the Rootvault, behind wards that require three Inner Circle members to open. Lirien is the only one left.",
    tags: ["artifact", "legendary", "hope"],
    item_type: "artifact",
    rarity: "unique",
    location_id: "the-rootvault",
    relations: [
      { target_id: "the-keepers-of-the-spring", target_type: "faction", relation: "guarded_by" },
    ],
  });

  await engine.create("item", {
    name: "Keepers Last Codex",
    body: "A massive tome bound in wellspring-crystal covers, containing the accumulated knowledge of the Keepers' Inner Circle over two thousand years. It records the location and status of every known wellspring (most now marked as dead), the mathematical models predicting the spiral pattern of failure, and — in its final encrypted chapter — a ritual that Lirien believes might reactivate dead wellsprings at enormous cost. The Codex cannot leave the Rootvault; it draws power from the Spire's wellspring to keep its ink visible.",
    tags: ["book", "knowledge", "sacred"],
    item_type: "document",
    rarity: "unique",
    location_id: "the-rootvault",
    owner_id: "lirien-ashvale",
  });

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------

  await engine.create("event", {
    name: "The Great Withering",
    body: "Eighteen years ago, on a single night, fourteen wellsprings across the continent went dark simultaneously. It was the largest mass failure in recorded history and the event that transformed the slow decline into an existential crisis. Entire regions collapsed into Withering within months. Millions were displaced. The Keepers were blamed for failing to prevent it; the Harvesters' Compact formed in the aftermath, arguing that the Keepers' passive stewardship had failed. To this day, no one knows what caused the simultaneous failure — but Lirien's spiral models suggest it was not random. Something triggered it.",
    tags: ["catastrophe", "turning-point", "mystery"],
    date_in_world: "Year 1217 of the Spring Calendar",
    outcome: "Fourteen wellsprings destroyed; rise of the Harvesters' Compact; Keepers' authority shattered",
    participants: ["lirien-ashvale", "thorne-blackthistle"],
  });

  await engine.create("event", {
    name: "Siege of the Emerald Spire",
    body: "Three years ago, a Harvester expeditionary force attempted to seize the Emerald Spire by force, arguing that the Keepers were selfishly hoarding the last major wellspring while the world died. The siege lasted forty days. The Spire's wards held, but only because Lirien channeled so much of the wellspring's power into defense that the surrounding forest began to wither. The siege was broken when Whisper brokered a ceasefire in exchange for the Keepers agreeing to sell limited quantities of essence through Harvester channels. Both sides consider this arrangement temporary.",
    tags: ["battle", "political", "recent"],
    date_in_world: "Year 1232 of the Spring Calendar",
    location_id: "the-emerald-spire",
    outcome: "Ceasefire; limited essence trade agreement; lasting animosity between factions",
    participants: ["lirien-ashvale", "thorne-blackthistle", "whisper"],
  });

  // ---------------------------------------------------------------------------
  // Lore
  // ---------------------------------------------------------------------------

  await engine.create("lore", {
    name: "Wellspring Magic",
    body: "Magic in Verdance is not an innate force but a substance — liquid light that rises from deep aquifers of crystallized creation-energy called wellsprings. Every magical effect draws from the nearest wellspring, weakening it infinitesimally. For millennia, the springs regenerated faster than they were drawn upon. That balance has broken. Mages do not cast spells so much as shape wellspring essence; without a nearby spring, magic is impossible. Bottled essence allows limited magic away from springs but degrades quickly. The Keepers believe the springs are alive — or at least aware — and that the Withering is the world forgetting how to dream.",
    tags: ["magic-system", "fundamental"],
    category: "magic_system",
    scope: "global",
    era: "all ages",
  });

  await engine.create("lore", {
    name: "The Fading",
    body: "The Fading is the colloquial name for the centuries-long decline of the wellsprings, now accelerating toward what many fear is total extinction. The first recorded spring failure occurred 600 years ago and was treated as an anomaly. By 200 years ago, it was a recognized pattern. After the Great Withering, it became a crisis. Lirien's research suggests the failures follow a logarithmic spiral centered on a point deep in the Withered Reach — possibly the site of the First Spring itself. If correct, the Emerald Spire's spring will be the last to die, and it will die. The only question is when.",
    tags: ["phenomenon", "existential", "ongoing"],
    category: "history",
    scope: "global",
    era: "Late Spring Calendar",
  });

  // ---------------------------------------------------------------------------
  // Finalize
  // ---------------------------------------------------------------------------

  // Set faction leaders now that characters exist
  await engine.update("faction", "the-keepers-of-the-spring", {
    leader_id: "lirien-ashvale",
  });
  await engine.update("faction", "the-harvesters-compact", {
    leader_id: "thorne-blackthistle",
  });

  // Validate everything
  const result = await engine.validate();
  if (result.valid) {
    console.log(`Seeded ${(await engine.store.listAll()).length} entities. All valid.`);
  } else {
    console.error("Validation errors:");
    for (const err of result.errors) {
      console.error(`  [${err.entityType}/${err.entityId}] ${err.message}`);
    }
  }

  // Build search index
  const indexed = await engine.reindex();
  console.log(`Indexed ${indexed} entities for semantic search.`);

  engine.close();
}

main().catch(console.error);
