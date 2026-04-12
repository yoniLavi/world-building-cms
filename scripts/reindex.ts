#!/usr/bin/env tsx
/**
 * Reindex script — rebuilds the semantic search index from flat files.
 *
 * Run as `npm run reindex` or after switching git branches.
 */

import { resolve } from "node:path";
import { FileStore } from "../src/store/file-store.js";
import { VectorIndex } from "../src/search/vector-index.js";

const worldDir = resolve(process.argv[2] ?? "world");
const indexDir = resolve(process.argv[3] ?? ".worldindex");

async function main() {
  const store = new FileStore({ worldDir });
  const index = new VectorIndex(indexDir);

  console.log(`Reindexing world data from: ${worldDir}`);
  console.log(`Index directory: ${indexDir}`);

  const count = await index.reindex(store);
  console.log(`Indexed ${count} entities.`);
}

main().catch((err) => {
  console.error("Reindex failed:", err);
  process.exit(1);
});
