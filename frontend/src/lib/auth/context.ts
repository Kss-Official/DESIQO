import crypto from "crypto";
import { NextResponse } from "next/server";
import type { PoolClient } from "pg";
import { auth } from "@/lib/auth/server";
import { ensureNeonSchema, getPool, queryPg } from "@/lib/neon/db";

export type AuthRole = "platform_admin" | "startup_owner" | "startup_member";
export type MemberRole = "startup_owner" | "startup_member";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

export interface ServerAuthContext {
  user: AuthenticatedUser;
  sessionId: string | null;
  role: AuthRole;
  isPlatformAdmin: boolean;
  startupId: string;
  memberRole: MemberRole;
}

interface SessionUserLike {
  id: string;
  email?: string | null;
  name?: string | null;
}

/**
 * Parses DESIQO_ADMIN_EMAILS (comma-separated) into a normalized lowercase set.
 * Never hardcodes admin emails in source code.
 */
export function getAdminEmailAllowlist(): Set<string> {
  const raw = process.env.DESIQO_ADMIN_EMAILS || "";
  return new Set(
    raw
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isAllowlistedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return getAdminEmailAllowlist().has(normalized);
}

function buildTenantId(userId: string, hexLength = 8): string {
  const hex = userId.replace(/[^a-fA-F0-9]/g, "").toUpperCase();
  const suffix = hex.slice(0, hexLength) || crypto.randomBytes(4).toString("hex").toUpperCase();
  return `DSQ-STARTUP-${suffix}`;
}

async function resolveOrCreateMembership(
  client: PoolClient,
  user: AuthenticatedUser,
  role: AuthRole
): Promise<{ startupId: string; memberRole: MemberRole }> {
  // Serialize concurrent first-login requests for the same user inside this tx
  await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [user.id]);

  const existingMembership = await client.query<{
    startup_id: string;
    member_role: MemberRole;
  }>(
    `SELECT sm.startup_id, sm.member_role
     FROM public.startup_members sm
     INNER JOIN public.startups s ON s.id = sm.startup_id
     WHERE sm.user_id = $1 AND sm.status = 'Active'
     ORDER BY
       CASE WHEN sm.member_role = 'startup_member' THEN 0 ELSE 1 END,
       sm.updated_at DESC,
       sm.created_at ASC
     LIMIT 1`,
    [user.id]
  );

  if (existingMembership.rows.length > 0) {
    return {
      startupId: existingMembership.rows[0].startup_id,
      memberRole: existingMembership.rows[0].member_role,
    };
  }

  // Reserve DSQ-STARTUP-0001 / default-studio strictly as unclaimed demo data.
  // Never assign it automatically, regardless of registered email.
  let startupId = buildTenantId(user.id, 8);
  const conflictCheck = await client.query<{ id: string }>(
    `SELECT id FROM public.startups WHERE id = $1 LIMIT 1`,
    [startupId]
  );
  if (conflictCheck.rows.length > 0 || startupId === "DSQ-STARTUP-0001") {
    startupId = buildTenantId(crypto.randomUUID(), 12);
  }

  const displayOwner = user.name || user.email.split("@")[0] || "Founder";
  const initialCompany = user.name
    ? `${user.name} Studio`
    : "My DESIQO Studio";
  const memberRole: MemberRole =
    role === "startup_member" ? "startup_member" : "startup_owner";

  await client.query(
    `INSERT INTO public.startups (
      id, name, industry, owner_user_id, status, is_demo
    ) VALUES ($1, $2, $3, $4, 'Active', FALSE)
    ON CONFLICT (id) DO NOTHING`,
    [startupId, initialCompany, "Brand Design & Digital Commerce", user.id]
  );

  const memberId = `mem-${crypto.randomUUID()}`;
  await client.query(
    `INSERT INTO public.startup_members (
      id, startup_id, user_id, member_role, status
    ) VALUES ($1, $2, $3, $4, 'Active')
    ON CONFLICT (startup_id, user_id) DO NOTHING`,
    [memberId, startupId, user.id, memberRole]
  );

  await client.query(
    `INSERT INTO public.desiqo_profiles (
      id, startup_id, owner_name, company_name, industry, company_email,
      owner_user_id, is_demo
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE)
    ON CONFLICT (startup_id) DO NOTHING`,
    [
      `user-${user.id}`,
      startupId,
      displayOwner,
      initialCompany,
      "Brand Design & Digital Commerce",
      user.email,
      user.id,
    ]
  );

  await client.query(
    `INSERT INTO public.audit_logs (
      id, actor_user_id, actor_role, startup_id, action, target_type, target_id, metadata
    ) VALUES ($1, $2, $3, $4, 'workspace.provisioned', 'startup', $4, $5::jsonb)`,
    [
      `audit-${crypto.randomUUID()}`,
      user.id,
      role,
      startupId,
      JSON.stringify({ email: user.email, memberRole }),
    ]
  );

  return { startupId, memberRole };
}

/**
 * Ensures the authenticated Neon Auth user has a role row in public.user_roles
 * and an isolated startup tenant in public.startups / public.startup_members.
 */
export async function ensureUserProvisioned(
  sessionUser: SessionUserLike,
  sessionId: string | null = null
): Promise<ServerAuthContext> {
  await ensureNeonSchema();

  const normalizedEmail = (sessionUser.email || "").trim().toLowerCase();
  const user: AuthenticatedUser = {
    id: sessionUser.id,
    email: normalizedEmail,
    name: (sessionUser.name || "").trim() || normalizedEmail.split("@")[0] || "User",
  };

  const allowlistedAdmin = isAllowlistedAdminEmail(user.email);
  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    let resolvedRole: AuthRole;
    if (allowlistedAdmin) {
      await client.query(
        `INSERT INTO public.user_roles (user_id, role)
         VALUES ($1, 'platform_admin')
         ON CONFLICT (user_id) DO UPDATE SET
           role = 'platform_admin',
           updated_at = NOW()`,
        [user.id]
      );
      resolvedRole = "platform_admin";
    } else {
      const existingRole = await client.query<{ role: AuthRole }>(
        `SELECT role FROM public.user_roles WHERE user_id = $1 LIMIT 1`,
        [user.id]
      );
      if (existingRole.rows.length > 0) {
        // Fail closed: if user was previously platform_admin in DB but removed from
        // DESIQO_ADMIN_EMAILS, downgrade back to startup_owner automatically.
        resolvedRole =
          existingRole.rows[0].role === "platform_admin"
            ? "startup_owner"
            : existingRole.rows[0].role;
        if (existingRole.rows[0].role === "platform_admin") {
          await client.query(
            `UPDATE public.user_roles SET role = 'startup_owner', updated_at = NOW() WHERE user_id = $1`,
            [user.id]
          );
        }
      } else {
        await client.query(
          `INSERT INTO public.user_roles (user_id, role)
           VALUES ($1, 'startup_owner')
           ON CONFLICT (user_id) DO NOTHING`,
          [user.id]
        );
        resolvedRole = "startup_owner";
      }
    }

    const { startupId, memberRole } = await resolveOrCreateMembership(
      client,
      user,
      resolvedRole
    );

    await client.query("COMMIT");

    const isPlatformAdmin =
      resolvedRole === "platform_admin" && allowlistedAdmin;

    return {
      user,
      sessionId,
      role: resolvedRole,
      isPlatformAdmin,
      startupId,
      memberRole,
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Resolves the authenticated user, role, and startup context from Neon Auth session.
 * Returns null if unauthenticated. Never falls back to default-studio / DSQ-STARTUP-0001.
 */
export async function getServerAuthContext(): Promise<ServerAuthContext | null> {
  const { data: session } = await auth.getSession();
  if (!session?.user?.id) {
    return null;
  }
  return ensureUserProvisioned(session.user, session.session?.id ?? null);
}

export async function requireAuthContext(): Promise<
  | { ok: true; ctx: ServerAuthContext }
  | { ok: false; response: NextResponse }
> {
  const ctx = await getServerAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required. Please sign in to continue." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
  return { ok: true, ctx };
}

export async function requireStartupContext(options?: {
  requireOwner?: boolean;
}): Promise<
  | { ok: true; ctx: ServerAuthContext }
  | { ok: false; response: NextResponse }
> {
  const authResult = await requireAuthContext();
  if (!authResult.ok) return authResult;

  const { ctx } = authResult;
  if (!ctx.startupId) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "No active startup workspace found for account." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  if (
    options?.requireOwner &&
    ctx.memberRole !== "startup_owner" &&
    !ctx.isPlatformAdmin
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: startup_owner permission required." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  return { ok: true, ctx };
}

export async function requirePlatformAdmin(): Promise<
  | { ok: true; ctx: ServerAuthContext }
  | { ok: false; response: NextResponse }
> {
  const authResult = await requireAuthContext();
  if (!authResult.ok) return authResult;

  const { ctx } = authResult;
  if (!ctx.isPlatformAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: platform_admin authorization required." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  return { ok: true, ctx };
}

export async function writeAuditLog(params: {
  actorUserId: string | null;
  actorRole: string | null;
  startupId: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await queryPg(
      `INSERT INTO public.audit_logs (
        id, actor_user_id, actor_role, startup_id, action, target_type, target_id, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
      [
        `audit-${crypto.randomUUID()}`,
        params.actorUserId,
        params.actorRole,
        params.startupId,
        params.action,
        params.targetType,
        params.targetId ?? null,
        JSON.stringify(params.metadata ?? {}),
      ]
    );
  } catch (err) {
    console.error("[audit_logs write skipped]", err);
  }
}
