-- =============================================================================
-- Migration: 0003_phase3_ai_enhancements.sql
-- Purpose:   Phase 3 AI integration metadata (platform, generation mode,
--            visual prompt, title, structured JSON metadata, and post links)
--            on Python FastAPI + Neon PostgreSQL (dev-phase1-rbac ONLY).
-- Notes:     Strictly additive & non-destructive.
-- =============================================================================

ALTER TABLE public.ai_generations
  ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS platform TEXT NOT NULL DEFAULT 'instagram',
  ADD COLUMN IF NOT EXISTS generation_mode TEXT NOT NULL DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS visual_prompt TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.desiqo_posts
  ADD COLUMN IF NOT EXISTS ai_generation_id TEXT REFERENCES public.ai_generations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS storage_key TEXT,
  ADD COLUMN IF NOT EXISTS hashtags JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_desiqo_posts_startup_status_created
  ON public.desiqo_posts (startup_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_generations_startup_status_created
  ON public.ai_generations (startup_id, status, created_at DESC);
