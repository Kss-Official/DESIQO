-- =============================================================================
-- Migration: 0001_phase1_tenancy_rbac.sql
-- Purpose:   Introduce multi-tenant startup registry, platform/tenant RBAC
--            tables, audit logging, tenant foreign keys, and query indexes
--            while preserving all existing tables and demo seed records intact.
-- Notes:     Executed inside an explicit transaction (BEGIN ... COMMIT) with a
--            session advisory lock by frontend/src/lib/neon/db.ts.
--            Non-destructive: no DROP, TRUNCATE, DELETE, or data overwrites.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Migration Ledger Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.schema_migrations (
  version TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  checksum TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. New Tables
-- -----------------------------------------------------------------------------

-- Core startup / tenant registry.
-- TEXT PK preserves existing 'DSQ-STARTUP-0001' and desiqo_*.startup_id values.
CREATE TABLE IF NOT EXISTS public.startups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT 'Brand Design & Digital Commerce',
  owner_user_id UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'Active'
    CONSTRAINT chk_startups_status CHECK (status IN ('Active', 'Inactive', 'Suspended')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Platform-level role assignment mapped 1:1 to Neon Auth users.
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'startup_owner'
    CONSTRAINT chk_user_roles_role CHECK (role IN ('platform_admin', 'startup_owner', 'startup_member')),
  granted_by UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tenant membership mapping between users and startups.
CREATE TABLE IF NOT EXISTS public.startup_members (
  id TEXT PRIMARY KEY,
  startup_id TEXT NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'startup_owner'
    CONSTRAINT chk_startup_members_role CHECK (member_role IN ('startup_owner', 'startup_member')),
  status TEXT NOT NULL DEFAULT 'Active'
    CONSTRAINT chk_startup_members_status CHECK (status IN ('Active', 'Invited', 'Disabled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_startup_members_startup_user UNIQUE (startup_id, user_id)
);

-- Immutable security & admin action audit log.
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  actor_role TEXT,
  startup_id TEXT REFERENCES public.startups(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. Additive Columns on Existing Tables (Non-Destructive)
-- -----------------------------------------------------------------------------

ALTER TABLE public.desiqo_profiles
  ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.desiqo_posts
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL;

ALTER TABLE public.desiqo_media_assets
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL;

-- -----------------------------------------------------------------------------
-- 4. Append-Only Backfill of public.startups BEFORE Adding Tenant Foreign Keys
-- -----------------------------------------------------------------------------

-- 4a. Seed public.startups from existing desiqo_profiles rows without overwriting.
--     Explicitly leaves owner_user_id = NULL so 'default-studio' remains unclaimed.
INSERT INTO public.startups (id, name, industry, owner_user_id, status, is_demo)
SELECT
  p.startup_id,
  p.company_name,
  p.industry,
  NULL::uuid,
  'Active',
  CASE WHEN p.id = 'default-studio' THEN TRUE ELSE FALSE END
FROM public.desiqo_profiles p
WHERE p.startup_id IS NOT NULL AND BTRIM(p.startup_id) <> ''
ON CONFLICT (id) DO NOTHING;

-- 4b. Guarantee the canonical demo tenant row exists even on a fresh database.
INSERT INTO public.startups (id, name, industry, owner_user_id, status, is_demo)
VALUES (
  'DSQ-STARTUP-0001',
  'DESIQO Demo Studio',
  'Brand Design & Digital Commerce',
  NULL,
  'Active',
  TRUE
)
ON CONFLICT (id) DO NOTHING;

-- 4c. Backfill any additional startup_id values referenced in existing child tables.
INSERT INTO public.startups (id, name, owner_user_id, status, is_demo)
SELECT DISTINCT src.startup_id, src.startup_id, NULL::uuid, 'Active', FALSE
FROM (
  SELECT startup_id FROM public.desiqo_posts
  UNION
  SELECT startup_id FROM public.desiqo_media_assets
  UNION
  SELECT startup_id FROM public.desiqo_notifications
) src
WHERE src.startup_id IS NOT NULL AND BTRIM(src.startup_id) <> ''
ON CONFLICT (id) DO NOTHING;

-- 4d. Flag ONLY the newly added is_demo column on the existing 'default-studio'
--     seed row (owner_user_id stays NULL; no existing data is overwritten).
UPDATE public.desiqo_profiles
SET is_demo = TRUE
WHERE id = 'default-studio' AND is_demo = FALSE;

-- -----------------------------------------------------------------------------
-- 5. Named Tenant Foreign Keys & Uniqueness Constraints on Existing Tables
-- -----------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_desiqo_profiles_startup'
  ) THEN
    ALTER TABLE public.desiqo_profiles
      ADD CONSTRAINT fk_desiqo_profiles_startup
      FOREIGN KEY (startup_id) REFERENCES public.startups(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_desiqo_profiles_startup_id'
  ) THEN
    ALTER TABLE public.desiqo_profiles
      ADD CONSTRAINT uq_desiqo_profiles_startup_id
      UNIQUE (startup_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_desiqo_posts_startup'
  ) THEN
    ALTER TABLE public.desiqo_posts
      ADD CONSTRAINT fk_desiqo_posts_startup
      FOREIGN KEY (startup_id) REFERENCES public.startups(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_desiqo_media_assets_startup'
  ) THEN
    ALTER TABLE public.desiqo_media_assets
      ADD CONSTRAINT fk_desiqo_media_assets_startup
      FOREIGN KEY (startup_id) REFERENCES public.startups(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_desiqo_notifications_startup'
  ) THEN
    ALTER TABLE public.desiqo_notifications
      ADD CONSTRAINT fk_desiqo_notifications_startup
      FOREIGN KEY (startup_id) REFERENCES public.startups(id) ON DELETE CASCADE;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 6. Indexes for RBAC Lookup, Tenant Isolation & Timeline Queries
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_startups_owner_user_id
  ON public.startups (owner_user_id);

CREATE INDEX IF NOT EXISTS idx_user_roles_role
  ON public.user_roles (role);

CREATE INDEX IF NOT EXISTS idx_startup_members_user_status
  ON public.startup_members (user_id, status);

CREATE INDEX IF NOT EXISTS idx_startup_members_startup_status
  ON public.startup_members (startup_id, status);

CREATE INDEX IF NOT EXISTS idx_desiqo_profiles_owner_user_id
  ON public.desiqo_profiles (owner_user_id);

CREATE INDEX IF NOT EXISTS idx_desiqo_posts_startup_created
  ON public.desiqo_posts (startup_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_desiqo_media_assets_startup_created
  ON public.desiqo_media_assets (startup_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_desiqo_media_assets_storage_key
  ON public.desiqo_media_assets (storage_key);

CREATE INDEX IF NOT EXISTS idx_desiqo_notifications_startup_unread_created
  ON public.desiqo_notifications (startup_id, unread, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_startup_created
  ON public.audit_logs (startup_id, created_at DESC);
