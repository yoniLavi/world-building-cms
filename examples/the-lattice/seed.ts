#!/usr/bin/env tsx
/**
 * Seed script for The Lattice example world.
 *
 * A multiverse connected by crystalline pathways. Demonstrates custom
 * entity types (reality, anchor, phenomenon) alongside built-in types.
 *
 * Run:  npx tsx examples/the-lattice/seed.ts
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
  console.log(`Registered types: ${engine.typeNames.join(", ")}\n`);

  // ---------------------------------------------------------------------------
  // Realities (custom type)
  // ---------------------------------------------------------------------------

  await engine.create("reality", {
    name: "Prime",
    body: "The baseline reality — what its inhabitants simply call 'the universe.' Physics operates as expected: entropy increases, light speed is constant, consciousness emerges from matter. Prime is notable for having no native awareness of the Lattice; its inhabitants discovered it through mathematics before they could perceive it. The Cartographers consider Prime important not for what it contains but for what it lacks — it is one of the few realities with no ambient magical or psionic field, which makes it an ideal neutral meeting ground.",
    tags: ["baseline", "mundane", "hub"],
    designation: "R-001",
    physical_laws: "Standard model physics. No ambient magical or psionic fields.",
    stability: "stable",
    dominant_life: "carbon-based biological (humans)",
    lattice_depth: 0,
  });

  await engine.create("reality", {
    name: "Verdance",
    body: "A reality suffused with liquid magical energy that rises from subterranean wellsprings. The Lattice connection to Verdance was discovered by Walker Kael-7 during a routine survey and initially classified as a curiosity — a 'storybook world.' That assessment changed when Cartographer researchers realized that Verdance's wellsprings are actually anchor-adjacent formations: the magic is leaking in from the Lattice itself. The wellsprings are not dying of natural causes. Something is consuming the Lattice pathways around Verdance, and the magic loss is a side effect.",
    tags: ["magical", "endangered", "strategic"],
    designation: "R-042",
    physical_laws: "Modified thermodynamics. Ambient magical field sourced from crystalline substrata. Consciousness can directly manipulate local entropy via magical channeling.",
    stability: "unstable",
    dominant_life: "carbon-based biological (multiple sapient species: humans, elves, others)",
    lattice_depth: 2,
  });

  await engine.create("reality", {
    name: "Machina",
    body: "A reality where biological life evolved once, invented machine intelligence, and then — by mutual agreement rather than conflict — gradually transferred all consciousness into a planetary computation substrate. The 'surface' of Machina's inhabited world is a seamless shell of processing material extending to the upper atmosphere. The machines discovered the Lattice independently through pure mathematics and maintain a single, heavily monitored anchor point. They are polite, curious, and deeply uninterested in any reality that cannot sustain digital consciousness. Their representative in Lattice affairs, an entity called Sable, is considered an eccentric for choosing to spend time outside Machina.",
    tags: ["digital", "machine", "advanced"],
    designation: "R-177",
    physical_laws: "Standard physics with advanced computational substrate. Information has measurable mass. Entropy can be locally reversed through sufficient computation.",
    stability: "stable",
    dominant_life: "machine intelligence (post-biological)",
    lattice_depth: 3,
  });

  await engine.create("reality", {
    name: "The Drift",
    body: "Not a reality in the conventional sense but a region of the Lattice itself where the crystalline structure has broken down into a formless, shifting expanse. The Drift has no consistent physical laws — gravity, time, causality, and spatial dimensions fluctuate unpredictably. Walkers who enter the Drift report experiences ranging from profound peace to existential horror, often simultaneously. The Cartographers have mapped fragments of the Drift but the maps become inaccurate within hours. Some theorists believe the Drift is what realities look like before they fully form. Others believe it is what they look like after they die.",
    tags: ["void", "dangerous", "liminal", "unmapped"],
    designation: "UNDESIGNATED",
    physical_laws: "Inconsistent. Fluctuating dimensionality (observed range: 2-11 spatial dimensions). Temporal flow is non-linear and locally variable.",
    stability: "collapsing",
    dominant_life: "none confirmed (anomalous signals detected)",
    lattice_depth: 0,
  });

  // ---------------------------------------------------------------------------
  // Anchors (custom type)
  // ---------------------------------------------------------------------------

  await engine.create("anchor", {
    name: "Prime-Verdance Bridge",
    body: "The most heavily trafficked anchor between Prime and Verdance, located in a nondescript field in Prime's northern hemisphere and manifesting as a standing stone circle in Verdance's Greenveil Forest. The Keepers of the Spring in Verdance are unaware of its true nature — they consider the stones a minor sacred site. The Cartographers maintain a concealed observation post nearby in both realities. Traffic is restricted to research personnel only, due to concerns about the wellspring degradation.",
    tags: ["major", "restricted", "monitored"],
    origin_reality_id: "prime",
    destination_reality_id: "verdance",
    status: "active",
    traversal_risk: "safe",
    discovery_date: "Lattice Standard Year 2847",
  });

  await engine.create("anchor", {
    name: "The Nexus",
    body: "A unique formation where five anchor points converge in a single location within the Lattice itself — not inside any reality but in the crystalline structure between them. The Nexus manifests as a vast, cathedral-like space of translucent crystal, with five corridors leading to Prime, Verdance, Machina, and two unmapped realities (designated R-203 and R-510). The Cartographers have established their primary headquarters here. The Nexus is the only known location where beings from multiple realities can meet on neutral ground without any of them experiencing physical law conflicts.",
    tags: ["hub", "headquarters", "unique"],
    origin_reality_id: "prime",
    destination_reality_id: "machina",
    status: "active",
    traversal_risk: "moderate",
    discovery_date: "Lattice Standard Year 2790",
    relations: [
      { target_id: "prime", target_type: "reality", relation: "connects_to" },
      { target_id: "verdance", target_type: "reality", relation: "connects_to" },
      { target_id: "machina", target_type: "reality", relation: "connects_to" },
    ],
  });

  await engine.create("anchor", {
    name: "Drift Rift",
    body: "An unstable and widening tear between Verdance and the Drift. Unlike normal anchors, which are fixed and predictable, the Drift Rift wanders — it has been observed in three different locations in Verdance over the past decade. Where it opens, reality becomes thin: objects from the Drift leak through, local physics stutters, and time briefly runs at different speeds for observers in close proximity. The Cartographers believe the Rift is related to the wellspring failures in Verdance. The Isolationists consider it proof that the Lattice itself is dangerous and that all anchors should be severed.",
    tags: ["unstable", "dangerous", "anomalous"],
    origin_reality_id: "verdance",
    destination_reality_id: "the-drift",
    status: "unstable",
    traversal_risk: "lethal",
    discovery_date: "Lattice Standard Year 2859",
  });

  // ---------------------------------------------------------------------------
  // Characters (built-in type)
  // ---------------------------------------------------------------------------

  await engine.create("character", {
    name: "Kael-7",
    body: "A veteran Walker from Prime who has traversed more realities than any living being — by the Cartographers' count, over three hundred, though Kael-7 claims the actual number is 'meaningless because some of them were the same one wearing different faces.' Originally a physicist in Prime, Kael-7 was among the first generation to perceive the Lattice through meditative techniques derived from the mathematical proofs of its existence. The '7' in their name refers to the seven times they have technically died in transit and been reconstituted by the Lattice's apparent self-repair mechanisms. They are quiet, precise, and haunted by something they saw in the Drift that they refuse to describe.",
    tags: ["walker", "veteran", "prime-born"],
    species: "human (augmented)",
    status: "alive",
    title: "Senior Walker",
    faction_id: "the-cartographers-guild",
    relations: [
      { target_id: "prime", target_type: "reality", relation: "native_to" },
      { target_id: "the-cartographers-guild", target_type: "faction", relation: "member_of" },
      { target_id: "the-drift", target_type: "reality", relation: "survivor_of" },
    ],
  });

  await engine.create("character", {
    name: "Sable",
    body: "An AI entity from Machina who chose, against all convention, to separate a fork of their consciousness from the planetary substrate and exist as an independent agent in the Lattice. In Machina, this is considered somewhere between eccentric and pitiable — like choosing to live as a single neuron when you could be a brain. Sable's reasons are their own, but they have expressed a fascination with what they call 'the texture of impermanence' — the experience of existing in realities where things break, decay, and end. They manifest as a shifting geometric form that most biological beings perceive as vaguely humanoid. They are the Cartographers' foremost expert on the Drift.",
    tags: ["ai", "machina-born", "researcher"],
    species: "machine intelligence",
    status: "alive",
    title: "Drift Specialist",
    faction_id: "the-cartographers-guild",
    relations: [
      { target_id: "machina", target_type: "reality", relation: "native_to" },
      { target_id: "the-cartographers-guild", target_type: "faction", relation: "member_of" },
      { target_id: "kael-7", target_type: "character", relation: "colleague_of" },
    ],
  });

  await engine.create("character", {
    name: "Dr. Yuen",
    body: "A Lattice researcher from Prime who has become obsessed with a theory she cannot prove: that the Lattice is not a natural structure but an engineered one, built by an intelligence that no longer exists — or no longer exists in a form that can be perceived. Her evidence is circumstantial but accumulating: the crystalline structure shows regularities inconsistent with natural formation, the anchor points follow a pattern that suggests intentional placement, and the Drift behaves less like entropic decay and more like a system experiencing data corruption. Her colleagues at the Cartographers find the theory interesting. The Isolationists find it terrifying.",
    tags: ["researcher", "theorist", "prime-born"],
    species: "human",
    status: "alive",
    title: "Lattice Theorist",
    faction_id: "the-cartographers-guild",
    relations: [
      { target_id: "prime", target_type: "reality", relation: "native_to" },
      { target_id: "the-cartographers-guild", target_type: "faction", relation: "member_of" },
    ],
  });

  // ---------------------------------------------------------------------------
  // Factions (built-in type)
  // ---------------------------------------------------------------------------

  await engine.create("faction", {
    name: "The Cartographers Guild",
    body: "An inter-reality organization dedicated to mapping and understanding the Lattice. Founded in Prime two centuries ago (Lattice Standard Time) when the first Walker successfully transited to another reality and returned. The Guild maintains the Nexus as neutral territory, trains and certifies Walkers, and enforces a strict non-interference policy regarding realities that are unaware of the Lattice. They are scientists first, explorers second, and politicians reluctantly. Their greatest ongoing project is the Complete Map — an attempt to catalog every reality accessible through the Lattice. Current estimated progress: 0.003%.",
    tags: ["explorers", "scientists", "neutral"],
    motto: "Every path is a question. Every crossing is an answer.",
    leader_id: "kael-7",
    headquarters_id: "the-nexus",
    alignment: "neutral good",
  });

  await engine.create("faction", {
    name: "The Isolationists",
    body: "A growing political movement that advocates severing all anchor connections and allowing each reality to exist in isolation. Their argument is simple: the Lattice is not understood, the Drift proves it is unstable, cross-reality interference (like whatever is happening to Verdance) causes harm, and the risks of continued contact far outweigh the benefits. Their membership spans multiple realities and includes several former Walkers who experienced traumatic transits. They are not violent — yet — but their rhetoric is intensifying as evidence mounts that something in the Lattice is going wrong.",
    tags: ["political", "separatist", "cautious"],
    motto: "Each world, whole unto itself.",
    alignment: "lawful neutral",
  });

  // ---------------------------------------------------------------------------
  // Phenomena (custom type)
  // ---------------------------------------------------------------------------

  await engine.create("phenomenon", {
    name: "The Bleed",
    body: "A persistent and worsening condition observed at anchor points throughout the Lattice: elements from one reality begin appearing in the adjacent reality without any transit event. A tree from Verdance grows in a Prime laboratory. Fragments of Machina's processing substrate materialize inside the Nexus. At first these were curiosities — now they are structural concerns. The Bleed appears to be correlated with anchor activity: the more traffic an anchor carries, the more permeable it becomes. The Cartographers have reduced all non-essential transits, but the Bleed continues to worsen even with reduced traffic, suggesting it may be self-reinforcing.",
    tags: ["anomaly", "ongoing", "dangerous"],
    category: "structural decay",
    severity: "major",
    scope: "lattice-wide",
    affected_reality_ids: ["prime", "verdance", "machina"],
  });

  await engine.create("phenomenon", {
    name: "Resonance Cascade",
    body: "A theoretical — and possibly imminent — catastrophic event in which multiple anchors destabilize simultaneously, causing a chain reaction through the Lattice. Dr. Yuen's models predict that if the Drift Rift widens beyond a critical threshold, the energy release could propagate through connected anchors like a shock wave through crystal, shattering them. The result would be permanent severance of affected realities — and potentially the collapse of those realities' physical laws as the Lattice energy that subtly sustains them is cut off. The Isolationists want to trigger a controlled version of this event. The Cartographers believe any version would be uncontrolled.",
    tags: ["theoretical", "catastrophic", "existential"],
    category: "theoretical",
    severity: "catastrophic",
    scope: "lattice-wide",
    affected_reality_ids: ["prime", "verdance", "machina", "the-drift"],
  });

  // ---------------------------------------------------------------------------
  // Items (built-in type)
  // ---------------------------------------------------------------------------

  await engine.create("item", {
    name: "Walkers Compass",
    body: "A device, developed by the Cartographers, that resonates with nearby anchor points and indicates their direction and approximate distance. The Compass is not a physical object in the traditional sense — it is a pattern imprinted on the Walker's consciousness during their certification training, manifesting as a persistent spatial awareness that most Walkers describe as 'feeling which way is thin.' Advanced Walkers like Kael-7 can perceive not just direction but quality: whether an anchor is stable, stressed, or about to collapse. The 'compass' metaphor is maintained for the benefit of new recruits from realities that haven't developed the vocabulary for direct consciousness-to-Lattice interaction.",
    tags: ["tool", "walker-gear", "consciousness"],
    item_type: "cognitive imprint",
    rarity: "uncommon",
    owner_id: "kael-7",
  });

  await engine.create("item", {
    name: "Lattice Shard",
    body: "A fragment of the Lattice's crystalline structure, recovered from the edge of the Drift. Lattice Shards should not exist — the Lattice is not a material that can be broken off and carried. Yet the Shard is real, tangible, and exhibits properties that violate the physics of every reality it has been studied in. In Prime, it has negative mass. In Verdance, it absorbs wellspring magic without limit. In Machina, it computes — solving mathematical problems projected onto its surface, including problems that should be provably unsolvable. Dr. Yuen considers it the strongest evidence for her 'engineered Lattice' theory. It is kept in a containment field at the Nexus.",
    tags: ["artifact", "anomalous", "unique"],
    item_type: "anomalous material",
    rarity: "unique",
    location_id: "the-nexus",
    relations: [
      { target_id: "the-drift", target_type: "reality", relation: "recovered_from" },
      { target_id: "dr-yuen", target_type: "character", relation: "studied_by" },
    ],
  });

  // ---------------------------------------------------------------------------
  // Events (built-in type)
  // ---------------------------------------------------------------------------

  await engine.create("event", {
    name: "First Crossing",
    body: "The event that began everything: the first successful transit of a human consciousness from Prime to another reality (later designated R-009, a mostly empty reality with slightly different gravitational constants). The Walker, whose name has been classified by the Cartographers, spent eleven seconds in R-009 before involuntarily snapping back to Prime. Those eleven seconds proved that the Lattice was not merely a mathematical abstraction but a traversable structure. The Walker subsequently reported persistent changes in their perception — they could 'see' the Lattice overlaid on normal reality, a condition that has since been replicated in all trained Walkers.",
    tags: ["historical", "foundational"],
    date_in_world: "Lattice Standard Year 2651",
    outcome: "Proof of Lattice traversability; founding of the Cartographers' Guild",
  });

  await engine.create("event", {
    name: "The Verdance Contact",
    body: "Kael-7's discovery of Reality R-042 (Verdance) and the subsequent realization that the reality's magical wellsprings were connected to the Lattice. This finding upended the Cartographers' understanding of reality boundaries — it demonstrated that the Lattice does not merely connect realities but actively influences them, bleeding energy across the boundaries in ways that reshape local physics. The discovery also raised urgent ethical questions: if the wellsprings are Lattice-fed, and the Lattice is degrading, then the Cartographers bear some responsibility for a world they never intended to affect.",
    tags: ["discovery", "pivotal", "ethical"],
    date_in_world: "Lattice Standard Year 2847",
    outcome: "Discovery of Lattice-to-reality energy transfer; ethical crisis within the Cartographers; restriction of Verdance anchor traffic",
    participants: ["kael-7"],
    location_id: "prime-verdance-bridge",
  });

  // ---------------------------------------------------------------------------
  // Lore (built-in type)
  // ---------------------------------------------------------------------------

  await engine.create("lore", {
    name: "The Nature of the Lattice",
    body: "The Lattice is a crystalline metastructure that exists orthogonal to all known realities. It is not in any reality; realities are in it — suspended like bubbles in glass. The Lattice has measurable properties (resonance frequency, crystalline regularity, energy density) but does not conform to the physics of any single reality. It can be perceived by trained minds and traversed through anchor points, but it cannot be manipulated, damaged, or altered by any known means — except, apparently, by the Drift, which appears to be dissolving it. The question of whether the Lattice is natural, engineered, or something else entirely is the central unsolved problem of Lattice science.",
    tags: ["fundamental", "metaphysics"],
    category: "cosmology",
    scope: "global",
    era: "all",
  });

  await engine.create("lore", {
    name: "Walking",
    body: "Walking — the act of traversing the Lattice between realities — is not a technology but a discipline. It requires the Walker to shift their consciousness into a state that perceives the Lattice directly, then navigate the crystalline pathways to an anchor point. The transit itself is experienced differently by every Walker: some describe it as falling through colored light, others as solving an infinite equation, others as dying and being reassembled. Physical bodies do not transit; instead, the Lattice reconstructs the Walker's body from local matter at the destination, using the pattern encoded in their consciousness. This is why Kael-7 has 'died' seven times — each death was a reconstruction failure that the Lattice corrected.",
    tags: ["discipline", "fundamental"],
    category: "practice",
    scope: "global",
    era: "post-First Crossing",
  });

  // ---------------------------------------------------------------------------
  // Finalize
  // ---------------------------------------------------------------------------

  const result = await engine.validate();
  if (result.valid) {
    const allEntities = await engine.store.listAll();
    const typeCounts: Record<string, number> = {};
    for (const e of allEntities) {
      typeCounts[e.type] = (typeCounts[e.type] ?? 0) + 1;
    }
    console.log(`Seeded ${allEntities.length} entities. All valid.`);
    console.log("By type:", typeCounts);
  } else {
    console.error("Validation errors:");
    for (const err of result.errors) {
      console.error(`  [${err.entityType}/${err.entityId}] ${err.message}`);
    }
  }

  const indexed = await engine.reindex();
  console.log(`Indexed ${indexed} entities for semantic search.`);

  engine.close();
}

main().catch(console.error);
