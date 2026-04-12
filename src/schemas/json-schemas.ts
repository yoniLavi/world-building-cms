/**
 * JSON Schema definitions for entity validation.
 *
 * For backward compatibility, this module exports pre-built schemas for
 * the 6 built-in entity types. For custom types, use the schema generation
 * functions in config.ts instead.
 */

import { BUILT_IN_TYPE_DEFS, generateAllSchemas } from "../config.js";

/**
 * Pre-built schemas for the 6 built-in entity types.
 * For custom schemas, use generateAllSchemas() from config.ts.
 */
export const ENTITY_SCHEMAS: Record<string, object> =
  generateAllSchemas(BUILT_IN_TYPE_DEFS);
