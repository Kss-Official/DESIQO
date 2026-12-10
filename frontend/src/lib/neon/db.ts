import { createHash } from "crypto";
import { existsSync } from "fs";
import { readdir, readFile } from "fs/promises";
import path from "path";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

const MIGRATION_LOCK_KEY = 739204185;
const MIGRATION_FILE_RE = /^(\d{4})_(.+)\.sql$/;

function normalizeConnectionString(url: string): string {
  return url.replace("sslmode=require", "sslmode=verify-full");
}

const globalForPg = globalThis as unknown as {
  __desiqoPgPool?: Pool;
  __desiqoSchemaReady?: Promise<void>;
};

export function getPostgresDbName(): string {
  const raw = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
  if (!raw) return "neondb";
  try {
    const pathname = new URL(raw).pathname.replace(/^\//, "");
    return pathname || "neondb";
  } catch {
    return "neondb";
  }
}

/**
 * Returns the singleton pooled Postgres client using DATABASE_URL (-pooler)
 * for all serverless / web application queries.
 */
export function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (!globalForPg.__desiqoPgPool) {
    const pool = new Pool({
      connectionString: normalizeConnectionString(process.env.DATABASE_URL),
      max: 10,
      idleTimeoutMillis: 30_000,
    });
    // Prevent unhandled error crashes when Neon compute scales to zero
    pool.on("error", (err: Error) => {
      console.error("[Neon Postgres pool error]", err.message);
    });
    globalForPg.__desiqoPgPool = pool;
  }

  return globalForPg.__desiqoPgPool;
}

/**
 * Executes a parameterized SQL query over the pooled Neon Postgres connection.
 */
export async function queryPg<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = []
) {
  const pool = getPool();
  return pool.query<T>(sql, params);
}

function resolveMigrationsDir(): string {
  const cwd = process.cwd();
  const candidates = [
    path.join(/*turbopackIgnore: true*/ cwd, "src", "lib", "neon", "migrations"),
    path.join(
      /*turbopackIgnore: true*/ cwd,
      "frontend",
      "src",
      "lib",
      "neon",
      "migrations"
    ),
  ];
  for (const dir of candidates) {
    if (existsSync(/*turbopackIgnore: true*/ dir)) return dir;
  }
  throw new Error("Neon migrations directory not found.");
}

async function ensureBaseTables(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS desiqo_profiles (
      id TEXT PRIMARY KEY,
      startup_id TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      industry TEXT NOT NULL,
      company_email TEXT NOT NULL,
      contact_number TEXT,
      company_address TEXT,
      city TEXT,
      country TEXT,
      website_url TEXT,
      business_description TEXT,
      products_services TEXT,
      target_audience TEXT,
      business_goals TEXT,
      preferred_platforms JSONB NOT NULL DEFAULT '[]'::jsonb,
      brand_colors JSONB NOT NULL DEFAULT '[]'::jsonb,
      brand_font TEXT,
      preferred_language TEXT,
      content_tone TEXT,
      brand_guidelines_text TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS desiqo_posts (
      id TEXT PRIMARY KEY,
      startup_id TEXT NOT NULL,
      title TEXT NOT NULL,
      platform TEXT NOT NULL,
      status TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      scheduled_for TEXT,
      image_url TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS desiqo_media_assets (
      id TEXT PRIMARY KEY,
      startup_id TEXT NOT NULL,
      title TEXT NOT NULL,
      asset_type TEXT NOT NULL,
      meta_label TEXT NOT NULL,
      event_tag TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Approved',
      storage_key TEXT,
      mime_type TEXT,
      size_bytes BIGINT,
      folder TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS desiqo_notifications (
      id TEXT PRIMARY KEY,
      startup_id TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'System',
      icon_kind TEXT NOT NULL DEFAULT 'ai-ready',
      unread BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function applyVersionedMigrations(client: PoolClient): Promise<string[]> {
  await client.query(`SELECT pg_advisory_lock($1)`, [MIGRATION_LOCK_KEY]);
  const newlyApplied: string[] = [];

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        version TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedRes = await client.query<{ version: string; checksum: string }>(
      `SELECT version, checksum FROM public.schema_migrations ORDER BY version ASC`
    );
    const appliedMap = new Map(
      appliedRes.rows.map((r) => [r.version, r.checksum])
    );

    const migrationsDir = resolveMigrationsDir();
    const files = (await readdir(/*turbopackIgnore: true*/ migrationsDir))
      .filter((name) => MIGRATION_FILE_RE.test(name))
      .sort((a, b) => a.localeCompare(b));

    for (const fileName of files) {
      const match = fileName.match(MIGRATION_FILE_RE);
      if (!match) continue;
      const version = match[1];
      const filePath = path.join(/*turbopackIgnore: true*/ migrationsDir, fileName);
      const sql = await readFile(/*turbopackIgnore: true*/ filePath, "utf8");
      const checksum = createHash("sha256").update(sql, "utf8").digest("hex");

      const existingChecksum = appliedMap.get(version);
      if (existingChecksum) {
        if (existingChecksum !== checksum) {
          throw new Error(
            `Checksum mismatch for applied migration ${fileName} (${version}).`
          );
        }
        continue;
      }

      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          `INSERT INTO public.schema_migrations (version, name, checksum)
           VALUES ($1, $2, $3)`,
          [version, fileName, checksum]
        );
        await client.query("COMMIT");
        newlyApplied.push(fileName);
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      }
    }

    return newlyApplied;
  } finally {
    await client
      .query(`SELECT pg_advisory_unlock($1)`, [MIGRATION_LOCK_KEY])
      .catch(() => undefined);
  }
}

async function seedDemoWorkspace(client: PoolClient): Promise<void> {
  // Keep DSQ-STARTUP-0001 / default-studio strictly unclaimed demo seed data
  await client.query(
    `INSERT INTO public.startups (
      id, name, industry, owner_user_id, status, is_demo
    ) VALUES ($1, $2, $3, NULL, 'Active', TRUE)
    ON CONFLICT (id) DO NOTHING`,
    ["DSQ-STARTUP-0001", "DESIQO Demo Studio", "Brand Design & Digital Commerce"]
  );

  await client.query(
    `INSERT INTO desiqo_profiles (
      id, startup_id, owner_name, company_name, industry, company_email,
      contact_number, company_address, city, country, website_url,
      business_description, products_services, target_audience, business_goals,
      preferred_platforms, brand_colors, brand_font, preferred_language,
      content_tone, brand_guidelines_text, owner_user_id, is_demo
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9, $10, $11,
      $12, $13, $14, $15,
      $16::jsonb, $17::jsonb, $18, $19,
      $20, $21, NULL, TRUE
    ) ON CONFLICT (id) DO NOTHING`,
    [
      "default-studio",
      "DSQ-STARTUP-0001",
      "Kuruva Mahesh",
      "DESIQO Demo Studio",
      "Brand Design & Digital Commerce",
      "customer.demo@test.com",
      "+91 98765 43210",
      "120 Heritage Arcade, Indiranagar",
      "Bengaluru",
      "India",
      "https://desiqo.example.com",
      "Curated lifestyle, seasonal gifting, and visual brand storytelling studio.",
      "AI brand creatives, seasonal campaign kits, and curated merchandise.",
      "Professionals, partners, and digital - first customers.",
      "Grow brand awareness and multi-channel engagement.",
      JSON.stringify(["instagram", "facebook", "linkedin", "twitter"]),
      JSON.stringify(["#590907", "#A5A79B", "#E8D2B5"]),
      "Plus Jakarta Sans + DM Sans",
      "English",
      "Brand-consistent festival greetings, product highlights, and announcements.",
      "Maintain primary Deep Burgundy headlines over Warm Cream Beige backdrops.",
    ]
  );

  const { rows: notifCount } = await client.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM desiqo_notifications WHERE startup_id = $1`,
    ["DSQ-STARTUP-0001"]
  );

  if (Number(notifCount[0]?.count ?? 0) === 0) {
    await client.query(
      `INSERT INTO desiqo_notifications (
        id, startup_id, title, detail, category, icon_kind, unread
      ) VALUES
        ('notif-pg-1', 'DSQ-STARTUP-0001', 'Diwali Festive Campaign Approved', 'Quality & Compliance Agent cleared 3 creatives for Instagram and LinkedIn.', 'Content & AI', 'post-approved', TRUE),
        ('notif-pg-2', 'DSQ-STARTUP-0001', 'Scheduled Post Queue Active', '2 seasonal posts queued for upcoming festival windows.', 'Scheduling', 'post-scheduled', TRUE),
        ('notif-pg-3', 'DSQ-STARTUP-0001', 'Neon Database & Realtime Connected', 'Workspace synchronized with Lakebase Postgres and Neon Realtime.', 'System', 'ai-ready', FALSE)
      ON CONFLICT (id) DO NOTHING`
    );
  }
}

/**
 * Runs base DDL + versioned SQL migrations using DATABASE_URL_UNPOOLED (direct connection).
 */
export async function runNeonMigrations(): Promise<string[]> {
  const connUrl =
    process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!connUrl) {
    throw new Error(
      "DATABASE_URL_UNPOOLED / DATABASE_URL is not configured."
    );
  }

  const directPool = new Pool({
    connectionString: normalizeConnectionString(connUrl),
    max: 2,
  });

  const client = await directPool.connect();
  try {
    await ensureBaseTables(client);
    const applied = await applyVersionedMigrations(client);
    await seedDemoWorkspace(client);
    return applied;
  } finally {
    client.release();
    await directPool.end();
  }
}

export async function ensureNeonSchema(): Promise<void> {
  if (!globalForPg.__desiqoSchemaReady) {
    globalForPg.__desiqoSchemaReady = runNeonMigrations()
      .then(() => undefined)
      .catch((err) => {
        globalForPg.__desiqoSchemaReady = undefined;
        throw err;
      });
  }
  return globalForPg.__desiqoSchemaReady;
}
