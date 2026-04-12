#!/usr/bin/env tsx
/**
 * Validation script — run as `npm run validate` or as a pre-commit hook.
 *
 * Checks all entity files for:
 * 1. JSON Schema conformance
 * 2. Referential integrity (all foreign keys and relation targets exist)
 *
 * Automatically loads world.config.json if present in the world directory.
 * Exits with code 1 if any errors are found.
 */

import { resolve, join } from "node:path";
import { readFile } from "node:fs/promises";
import { FileStore } from "../src/store/file-store.js";
import { Validator } from "../src/validation/validator.js";
import {
  type WorldConfig,
  resolveTypeRegistry,
  generateAllSchemas,
} from "../src/config.js";

const worldDir = resolve(process.argv[2] ?? "world");

async function loadConfig(): Promise<WorldConfig | undefined> {
  // Check for world.config.json in the world dir or its parent
  for (const candidate of [
    join(worldDir, "..", "world.config.json"),
    join(worldDir, "world.config.json"),
  ]) {
    try {
      const raw = await readFile(candidate, "utf-8");
      console.log(`Loaded config from: ${candidate}`);
      return JSON.parse(raw) as WorldConfig;
    } catch {
      // not found, try next
    }
  }
  return undefined;
}

async function main() {
  const config = await loadConfig();
  const types = resolveTypeRegistry(config);
  const schemas = generateAllSchemas(types);

  const store = new FileStore({ worldDir, types });
  const validator = new Validator(schemas, types);

  console.log(`Validating world data in: ${worldDir}`);
  console.log(`Registered types: ${Object.keys(types).join(", ")}`);

  const allEntities = await store.listAll();
  if (allEntities.length === 0) {
    console.log("No entities found. Nothing to validate.");
    process.exit(0);
  }

  console.log(`Found ${allEntities.length} entities.`);

  const result = await validator.validateAll(store);

  if (result.valid) {
    console.log("All entities valid. No integrity errors.");
    process.exit(0);
  }

  console.error(`\nValidation failed with ${result.errors.length} error(s):\n`);
  for (const err of result.errors) {
    const prefix = err.entityId
      ? `  [${err.entityType}/${err.entityId}]`
      : "  [unknown]";
    console.error(`${prefix} ${err.message}`);
  }
  process.exit(1);
}

main().catch((err) => {
  console.error("Validation script failed:", err);
  process.exit(1);
});
