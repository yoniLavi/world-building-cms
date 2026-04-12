/**
 * Embedder interface for the semantic search sidecar.
 *
 * The default implementation uses a simple bag-of-words / TF-IDF approach
 * that requires no external dependencies or API keys. For production use,
 * swap in an OpenAI/Anthropic/local-model embedder that implements
 * this same interface.
 */

export interface Embedder {
  /** Embed a single text string into a numeric vector. */
  embed(text: string): Promise<number[]>;

  /** Embed multiple texts (batch). Default implementation calls embed() per item. */
  embedBatch(texts: string[]): Promise<number[][]>;

  /** Dimensionality of the output vectors. */
  readonly dimensions: number;
}

// ---------------------------------------------------------------------------
// Simple bag-of-words embedder — no external deps, zero-config
// ---------------------------------------------------------------------------

/**
 * A lightweight embedder using randomized hashing (similar to the
 * "hashing trick" in sklearn). Each word is mapped to a fixed set of
 * dimensions via a deterministic hash; the result is L2-normalized.
 *
 * This is good enough for basic similarity search in a local
 * worldbuilding context — the semantic index is disposable and can
 * be regenerated with a better embedder at any time.
 */
export class HashingEmbedder implements Embedder {
  readonly dimensions: number;

  constructor(dimensions = 256) {
    this.dimensions = dimensions;
  }

  async embed(text: string): Promise<number[]> {
    return this.embedSync(text);
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.embedSync(t));
  }

  private embedSync(text: string): number[] {
    const vec = new Float64Array(this.dimensions);
    const tokens = tokenize(text);

    for (const token of tokens) {
      const h = fnv1a(token);
      const idx = Math.abs(h) % this.dimensions;
      // Use second hash bit for sign
      const sign = h & 1 ? 1 : -1;
      vec[idx] += sign;
    }

    // Also hash bigrams for slightly better semantics
    for (let i = 0; i < tokens.length - 1; i++) {
      const bigram = tokens[i] + " " + tokens[i + 1];
      const h = fnv1a(bigram);
      const idx = Math.abs(h) % this.dimensions;
      const sign = h & 1 ? 1 : -1;
      vec[idx] += sign * 0.5;
    }

    // L2 normalize
    let norm = 0;
    for (let i = 0; i < this.dimensions; i++) norm += vec[i] * vec[i];
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < this.dimensions; i++) vec[i] /= norm;
    }

    return Array.from(vec);
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

/** FNV-1a 32-bit hash */
function fnv1a(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = (hash * 0x01000193) | 0;
  }
  return hash;
}
