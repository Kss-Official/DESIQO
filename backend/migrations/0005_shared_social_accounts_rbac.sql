-- =============================================================================
-- Migration Plan: 0005_shared_social_accounts_rbac.sql
-- Purpose:        Support workspace-level shared social accounts & team member
--                 lookup indexes without touching existing production tokens.
-- Notes:          Strictly additive & non-destructive.
--                 DO NOT run data-reconciliation statements without explicit
--                 approval after verifying target startup_id and team emails.
-- =============================================================================

-- 1. Speed up resolution of active workspace memberships (favoring most recently
--    assigned active shared workspace membership).
CREATE INDEX IF NOT EXISTS idx_startup_members_user_active
  ON public.startup_members (user_id, status, updated_at DESC);

-- 2. Speed up duplicate Instagram Business account detection across non-demo
--    workspaces without rejecting existing historical rows until reconciled.
CREATE INDEX IF NOT EXISTS idx_social_accounts_ig_user_id
  ON public.social_accounts ((metadata->>'ig_user_id'))
  WHERE platform = 'instagram' AND connection_status = 'connected';
