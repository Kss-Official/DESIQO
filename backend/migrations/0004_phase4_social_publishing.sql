-- =============================================================================
-- Migration: 0004_phase4_social_publishing.sql
-- Purpose:   Phase 4 Social OAuth metadata, UTC scheduled publishing timestamps,
--            idempotency keys, and publish job execution audit table
--            on Python FastAPI + Neon PostgreSQL (dev-phase1-rbac ONLY).
-- Notes:     Strictly additive & non-destructive.
-- =============================================================================

ALTER TABLE public.social_accounts
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.desiqo_posts
  ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS external_post_url TEXT,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS publish_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_publish_attempt_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.publish_jobs (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES public.desiqo_posts(id) ON DELETE CASCADE,
  startup_id TEXT NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  platform TEXT NOT NULL
    CONSTRAINT chk_publish_jobs_platform CHECK (platform IN ('instagram', 'facebook', 'linkedin', 'twitter')),
  trigger_source TEXT NOT NULL DEFAULT 'manual'
    CONSTRAINT chk_publish_jobs_trigger CHECK (trigger_source IN ('manual', 'scheduled', 'admin', 'retry')),
  status TEXT NOT NULL DEFAULT 'pending'
    CONSTRAINT chk_publish_jobs_status CHECK (status IN ('pending', 'running', 'succeeded', 'failed')),
  idempotency_key TEXT,
  external_post_id TEXT,
  external_post_url TEXT,
  http_status INT,
  latency_ms INT NOT NULL DEFAULT 0,
  retry_count INT NOT NULL DEFAULT 0,
  next_retry_at TIMESTAMPTZ,
  error_message TEXT,
  response_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_desiqo_posts_due_schedule
  ON public.desiqo_posts (status, scheduled_at)
  WHERE status = 'scheduled' AND scheduled_at IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_desiqo_posts_startup_idempotency
  ON public.desiqo_posts (startup_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_publish_jobs_startup_created
  ON public.publish_jobs (startup_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_publish_jobs_post_created
  ON public.publish_jobs (post_id, created_at DESC);
