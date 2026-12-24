import dotenv from "dotenv";
import { defineConfig } from "drizzle-kit";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, ".env") });

/**
 * Drizzle Kit configuration for WordWise (`apps/api`).
 *
 * IMPORTANT:
 * - Historical SQL migrations in `../../supabase/migrations/` (001–008) remain the
 *   immutable historical baseline and are NEVER rewritten by Drizzle Kit.
 * - Future Drizzle-generated migrations live in `./drizzle/migrations` with their own
 *   separate tracking table (`drizzle.__drizzle_migrations`).
 */
export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./drizzle/migrations",
  dialect: "postgresql",
  schemaFilter: ["public"],
  dbCredentials: {
    url: process.env.DATABASE_URL ?? ""
  },
  strict: true,
  verbose: true
});
