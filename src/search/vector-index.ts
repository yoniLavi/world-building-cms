/**
 * Local vector index for semantic search.
 *
 * Stores embeddings as a JSON file in `.worldindex/`. The index is
 * a derived, disposable artifact — it can be regenerated from flat
 * files at any time via `reindex()`.
 *
 * Uses brute-force cosine similarity for retrieval. This is perfectly
 * adequate for local worldbuilding with up to ~10k entities. For larger
 * scales, swap in FAISS or LanceDB.
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { Entity } from "../schemas/types.js";
import type { FileStore } from "../store/file-store.js";
import { type Embedder, HashingEmbedder } from "./embedder.js";

// ---------------------------------------------------------------------------
// Index entry
// ---------------------------------------------------------------------------

interface IndexEntry {
  id: string;
  type: string;
  name: string;
  /** Concatenated text that was embedded */
  text: string;
  vector: number[];
}

// ---------------------------------------------------------------------------
// Search result
// ---------------------------------------------------------------------------

export interface SearchResult {
  id: string;
  type: string;
  name: string;
  score: number; // cosine similarity, higher = more relevant
}

// ---------------------------------------------------------------------------
// Vector Index
// ---------------------------------------------------------------------------

export class VectorIndex {
  private entries: IndexEntry[] = [];
  private readonly indexDir: string;
  private readonly embedder: Embedder;

  constructor(indexDir: string, embedder?: Embedder) {
    this.indexDir = indexDir;
    this.embedder = embedder ?? new HashingEmbedder();
  }

  // -----------------------------------------------------------------------
  // Build / rebuild
  // -----------------------------------------------------------------------

  /**
   * Rebuild the entire index from the flat file store.
   * This is the equivalent of `make reindex`.
   */
  async reindex(store: FileStore): Promise<number> {
    const entities = await store.listAll();
    this.entries = [];

    const texts = entities.map((e) => entityToText(e));
    const vectors = await this.embedder.embedBatch(texts);

    for (let i = 0; i < entities.length; i++) {
      this.entries.push({
        id: entities[i].id,
        type: entities[i].type,
        name: entities[i].name,
        text: texts[i],
        vector: vectors[i],
      });
    }

    await this.save();
    return this.entries.length;
  }

  /**
   * Add or update a single entity in the index (incremental).
   */
  async upsert(entity: Entity): Promise<void> {
    const text = entityToText(entity);
    const vector = await this.embedder.embed(text);

    const existingIdx = this.entries.findIndex((e) => e.id === entity.id);
    const entry: IndexEntry = {
      id: entity.id,
      type: entity.type,
      name: entity.name,
      text,
      vector,
    };

    if (existingIdx >= 0) {
      this.entries[existingIdx] = entry;
    } else {
      this.entries.push(entry);
    }

    await this.save();
  }

  /**
   * Remove an entity from the index.
   */
  async remove(id: string): Promise<void> {
    this.entries = this.entries.filter((e) => e.id !== id);
    await this.save();
  }

  // -----------------------------------------------------------------------
  // Search
  // -----------------------------------------------------------------------

  /**
   * Semantic search: embed the query and return top-k most similar entities.
   */
  async search(
    queryText: string,
    opts: { topK?: number; type?: string } = {},
  ): Promise<SearchResult[]> {
    const topK = opts.topK ?? 10;
    const queryVec = await this.embedder.embed(queryText);

    let candidates = this.entries;
    if (opts.type) {
      candidates = candidates.filter((e) => e.type === opts.type);
    }

    const scored = candidates.map((entry) => ({
      id: entry.id,
      type: entry.type,
      name: entry.name,
      score: cosineSimilarity(queryVec, entry.vector),
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  // -----------------------------------------------------------------------
  // Persistence
  // -----------------------------------------------------------------------

  private indexFilePath(): string {
    return join(this.indexDir, "vectors.json");
  }

  private async save(): Promise<void> {
    await mkdir(this.indexDir, { recursive: true });
    const data = JSON.stringify(this.entries);
    await writeFile(this.indexFilePath(), data, "utf-8");
  }

  async load(): Promise<boolean> {
    try {
      const raw = await readFile(this.indexFilePath(), "utf-8");
      this.entries = JSON.parse(raw) as IndexEntry[];
      return true;
    } catch {
      return false;
    }
  }

  get size(): number {
    return this.entries.length;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Concatenate an entity's searchable text fields. */
function entityToText(entity: Entity): string {
  const parts = [entity.name, entity.body];

  // Add tags
  if (entity.tags.length > 0) {
    parts.push(entity.tags.join(" "));
  }

  // Add type-specific fields
  const extra: string[] = [];
  switch (entity.type) {
    case "character":
      if (entity.title) extra.push(entity.title);
      if (entity.species) extra.push(entity.species);
      break;
    case "location":
      if (entity.region) extra.push(entity.region);
      if (entity.climate) extra.push(entity.climate);
      break;
    case "faction":
      if (entity.motto) extra.push(entity.motto);
      if (entity.alignment) extra.push(entity.alignment);
      break;
    case "event":
      if (entity.outcome) extra.push(entity.outcome);
      break;
    case "item":
      if (entity.item_type) extra.push(entity.item_type);
      if (entity.rarity) extra.push(entity.rarity);
      break;
    case "lore":
      if (entity.category) extra.push(entity.category);
      if (entity.era) extra.push(entity.era);
      break;
  }

  parts.push(...extra);
  return parts.filter(Boolean).join(" ");
}

/** Cosine similarity between two vectors. */
function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}
