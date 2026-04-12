#!/usr/bin/env tsx
/**
 * Validation script — run as `npm run validate` or as a pre-commit hook.
 *
 * Checks all entity files for:
 * 1. JSON Schema conformance
 * 2. Referential integrity (all foreign keys and relation targets exist)
 *
 * Exits with code 1 if any errors are found.
 */

import { resolve } from "node:path";
import { FileStore } from "../src/store/file-store.js";
import { Validator } from "../src/validation/validator.js";

const worldDir = resolve(process.argv[2] ?? "world");

async function main() {
  const store = new FileStore({ worldDir });
  const validator = new Validator();

  console.log(`Validating world data in: ${worldDir}`);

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
