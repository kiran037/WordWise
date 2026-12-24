import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getApiEnv } from "../config/env.js";
import { ApiError } from "../lib/errors.js";
import * as relations from "./relations.js";
import * as schema from "./schema/index.js";

export const fullSchema = { ...schema, ...relations };
export type WordWiseDb = PostgresJsDatabase<typeof fullSchema>;

let sqlClient: postgres.Sql | null = null;
let dbInstance: WordWiseDb | null = null;

/**
 * Lazily initializes the shared Drizzle ORM + postgres.js connection pool.
 *
 * Security & Supabase notes:
 * - Uses `prepare: false` for compatibility with Supabase Supavisor Transaction Pooler.
 * - Requires SSL (`require`) automatically for non-local hosts.
 * - NEVER logs `DATABASE_URL` or credentials.
 * - Throws a clear, safe 503 ApiError when `DATABASE_URL` is not configured.
 */
export function getDb(): WordWiseDb {
  if (dbInstance) return dbInstance;

  const env = getApiEnv();
  if (!env.isDatabaseConfigured) {
    throw new ApiError(
      503,
      "DATABASE_UNCONFIGURED",
      "Direct PostgreSQL DATABASE_URL is not configured in apps/api/.env."
    );
  }

  const isLocal =
    env.databaseUrl.includes("localhost") || env.databaseUrl.includes("127.0.0.1");

  sqlClient = postgres(env.databaseUrl, {
    max: Number(process.env.DB_POOL_MAX ?? 10) || 10,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false, // Required for Supabase transaction pooler (port 6543)
    ssl: isLocal ? false : "require"
  });

  dbInstance = drizzle(sqlClient, { schema: fullSchema });
  return dbInstance;
}

export function isDrizzleConfigured(): boolean {
  return getApiEnv().isDatabaseConfigured;
}

/**
 * Graceful shutdown hook called on SIGTERM / SIGINT so pools close cleanly.
 */
export async function closeDb(): Promise<void> {
  if (sqlClient) {
    const client = sqlClient;
    sqlClient = null;
    dbInstance = null;
    await client.end({ timeout: 5 });
  }
}
