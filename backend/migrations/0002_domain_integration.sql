-- =============================================================================
-- Migration: 0002_domain_integration.sql
-- Purpose:   Phase 2 full domain integration schema for Customer & Admin Portals
--            on Python FastAPI + Neon PostgreSQL (dev-phase1-rbac ONLY).
-- Notes:     Additive & non-destructive. Keeps all existing tables and
--            DSQ-STARTUP-0001 / default-studio seed rows intact.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extend Existing Tenant & Domain Tables (Additive)
-- -----------------------------------------------------------------------------

ALTER TABLE public.startups
  DROP CONSTRAINT IF EXISTS chk_startups_status;

ALTER TABLE public.startups
  ADD CONSTRAINT chk_startups_status
  CHECK (status IN ('Active', 'Inactive', 'Pending', 'Suspended'));

ALTER TABLE public.startups
  ADD COLUMN IF NOT EXISTS subscription_plan TEXT NOT NULL DEFAULT 'Starter',
  ADD COLUMN IF NOT EXISTS billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ;

ALTER TABLE public.desiqo_profiles
  ADD COLUMN IF NOT EXISTS company_logo_key TEXT,
  ADD COLUMN IF NOT EXISTS company_logo_name TEXT,
  ADD COLUMN IF NOT EXISTS guidelines_file_key TEXT,
  ADD COLUMN IF NOT EXISTS guidelines_file_name TEXT,
  ADD COLUMN IF NOT EXISTS event_calendar_file_key TEXT,
  ADD COLUMN IF NOT EXISTS event_calendar_file_name TEXT,
  ADD COLUMN IF NOT EXISTS template_preferences JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.desiqo_posts
  ADD COLUMN IF NOT EXISTS campaign TEXT NOT NULL DEFAULT 'Campaign',
  ADD COLUMN IF NOT EXISTS post_version TEXT NOT NULL DEFAULT 'V1',
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS external_post_id TEXT,
  ADD COLUMN IF NOT EXISTS publish_error TEXT,
  ADD COLUMN IF NOT EXISTS likes_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS views_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS comments_count INT NOT NULL DEFAULT 0;

-- -----------------------------------------------------------------------------
-- 2. Social Media Accounts & OAuth CSRF/PKCE State
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.social_accounts (
  id TEXT PRIMARY KEY,
  startup_id TEXT NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  platform TEXT NOT NULL
    CONSTRAINT chk_social_accounts_platform CHECK (platform IN ('instagram', 'facebook', 'linkedin', 'twitter')),
  account_name TEXT NOT NULL DEFAULT '',
  account_handle TEXT NOT NULL DEFAULT '',
  external_account_id TEXT,
  connection_status TEXT NOT NULL DEFAULT 'disconnected'
    CONSTRAINT chk_social_accounts_conn_status CHECK (connection_status IN ('connected', 'disconnected', 'expired', 'error')),
  token_health TEXT NOT NULL DEFAULT 'Active'
    CONSTRAINT chk_social_accounts_token_health CHECK (token_health IN ('Active', 'Expiring Soon', 'Expired')),
  followers_count INT NOT NULL DEFAULT 0,
  published_count INT NOT NULL DEFAULT 0,
  access_token_encrypted TEXT,
  refresh_token_encrypted TEXT,
  token_expires_at TIMESTAMPTZ,
  last_error TEXT,
  last_synced_at TIMESTAMPTZ,
  scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_social_accounts_startup_platform UNIQUE (startup_id, platform)
);

CREATE TABLE IF NOT EXISTS public.oauth_states (
  state TEXT PRIMARY KEY,
  startup_id TEXT NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  platform TEXT NOT NULL
    CONSTRAINT chk_oauth_states_platform CHECK (platform IN ('instagram', 'facebook', 'linkedin', 'twitter')),
  action TEXT NOT NULL DEFAULT 'connect'
    CONSTRAINT chk_oauth_states_action CHECK (action IN ('connect', 'refresh')),
  code_verifier TEXT,
  redirect_after TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. Event Calendar Items
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.event_calendar_items (
  id TEXT PRIMARY KEY,
  startup_id TEXT NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  event_date DATE,
  month_label TEXT NOT NULL DEFAULT '',
  day_label TEXT NOT NULL DEFAULT '',
  time_label TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Campaign',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'upcoming'
    CONSTRAINT chk_event_calendar_status CHECK (status IN ('upcoming', 'in_progress', 'completed')),
  source_file_key TEXT,
  created_by UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. AI Content Studio Generations & Token Metering
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.ai_generations (
  id TEXT PRIMARY KEY,
  startup_id TEXT NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  event_id TEXT REFERENCES public.event_calendar_items(id) ON DELETE SET NULL,
  agent_id TEXT NOT NULL DEFAULT 'content-agent',
  provider TEXT NOT NULL DEFAULT 'setup_required',
  model_name TEXT NOT NULL DEFAULT '',
  prompt TEXT NOT NULL,
  generated_caption TEXT,
  generated_hashtags JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT,
  storage_key TEXT,
  status TEXT NOT NULL DEFAULT 'completed'
    CONSTRAINT chk_ai_generations_status CHECK (status IN ('completed', 'setup_required', 'failed')),
  input_tokens INT NOT NULL DEFAULT 0,
  output_tokens INT NOT NULL DEFAULT 0,
  total_tokens INT NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
  latency_ms INT NOT NULL DEFAULT 0,
  error_message TEXT,
  created_by UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. Per-Startup Settings & Global Admin Platform Settings
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.startup_settings (
  startup_id TEXT PRIMARY KEY REFERENCES public.startups(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL DEFAULT '(UTC+05:30) India Standard Time',
  notification_prefs JSONB NOT NULL DEFAULT '{"approvals":true,"publishing":true,"oauth":true,"aiReady":true,"weeklyDigest":false}'::jsonb,
  automation_prefs JSONB NOT NULL DEFAULT '{"autoSchedule":true,"culturalGuardrails":true,"smartPeakQueue":true,"autoRegenerateDrafts":false}'::jsonb,
  security_prefs JSONB NOT NULL DEFAULT '{"twoFactorEnabled":false,"loginAlerts":true,"sessionTimeout":"30 Minutes"}'::jsonb,
  agents_state JSONB NOT NULL DEFAULT '{"master-orchestrator":true,"research-event":true,"content-agent":true,"design-agent":true,"quality-compliance":true,"publishing-scheduling":true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id TEXT PRIMARY KEY DEFAULT 'global',
  platform_name TEXT NOT NULL DEFAULT 'DESIQO',
  timezone TEXT NOT NULL DEFAULT '(UTC+05:30) India Standard Time',
  default_language TEXT NOT NULL DEFAULT 'English',
  session_timeout TEXT NOT NULL DEFAULT '30 Minutes',
  enforce_2fa BOOLEAN NOT NULL DEFAULT TRUE,
  active_ai_model TEXT NOT NULL DEFAULT 'Gemini 2.5 Pro',
  global_daily_token_limit BIGINT NOT NULL DEFAULT 10000000,
  startup_daily_token_limit BIGINT NOT NULL DEFAULT 1000000,
  global_publishing_active BOOLEAN NOT NULL DEFAULT TRUE,
  platform_channels_active JSONB NOT NULL DEFAULT '{"instagram":true,"facebook":true,"linkedin":true,"twitter":true}'::jsonb,
  ai_agents_active JSONB NOT NULL DEFAULT '{"master-orchestrator":true,"research-event":true,"content-agent":true,"design-agent":true,"quality-compliance":true,"publishing-scheduling":true,"analytics-agent":true}'::jsonb,
  notification_prefs JSONB NOT NULL DEFAULT '{"startupRegistrations":true,"publishingAlerts":true,"aiAgentUpdates":true,"systemSync":true}'::jsonb,
  admin_profile JSONB NOT NULL DEFAULT '{"fullName":"Platform Administrator","emailAddress":"","phoneNumber":""}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_settings (id)
VALUES ('global')
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 6. Domain Query Indexes
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_social_accounts_startup_platform
  ON public.social_accounts (startup_id, platform);

CREATE INDEX IF NOT EXISTS idx_oauth_states_expires
  ON public.oauth_states (expires_at);

CREATE INDEX IF NOT EXISTS idx_event_calendar_startup_date
  ON public.event_calendar_items (startup_id, event_date ASC NULLS LAST, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_generations_startup_created
  ON public.ai_generations (startup_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_desiqo_posts_status_created
  ON public.desiqo_posts (status, created_at DESC);
