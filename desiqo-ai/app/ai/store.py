"""SQLite storage for AI usage, retry queue, campaigns, approvals, publishing, analytics, and audit."""
import json
import sqlite3
import time
from contextlib import contextmanager

from app.config import settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS ai_usage_records(
  id INTEGER PRIMARY KEY, created_at REAL, provider TEXT, model TEXT, purpose TEXT,
  data_category TEXT, input_tokens INTEGER, output_tokens INTEGER, total_tokens INTEGER,
  latency_ms INTEGER, error TEXT);
CREATE TABLE IF NOT EXISTS ai_jobs(
  id INTEGER PRIMARY KEY, agent TEXT, payload TEXT, status TEXT, attempts INTEGER,
  next_run_at REAL, result TEXT, error TEXT);

CREATE TABLE IF NOT EXISTS workspaces(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at REAL);
CREATE TABLE IF NOT EXISTS campaigns(
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, event_id TEXT NOT NULL,
  event_name TEXT NOT NULL, calendar_date TEXT NOT NULL, state TEXT NOT NULL,
  revision_count INTEGER DEFAULT 0, current_version_id INTEGER,
  last_error TEXT, created_at REAL, updated_at REAL);
CREATE TABLE IF NOT EXISTS post_versions(
  id INTEGER PRIMARY KEY, campaign_id TEXT NOT NULL, workspace_id TEXT NOT NULL,
  version_num INTEGER NOT NULL, research_json TEXT, content_json TEXT,
  design_brief_json TEXT, posters_json TEXT, validation_json TEXT,
  content_hash TEXT, created_at REAL);
CREATE TABLE IF NOT EXISTS approvals(
  id INTEGER PRIMARY KEY, campaign_id TEXT NOT NULL, workspace_id TEXT NOT NULL,
  version_id INTEGER NOT NULL, decision TEXT NOT NULL, approver TEXT NOT NULL,
  reason TEXT, content_hash TEXT NOT NULL, created_at REAL);
CREATE TABLE IF NOT EXISTS social_accounts(
  id INTEGER PRIMARY KEY, workspace_id TEXT NOT NULL, platform TEXT NOT NULL,
  account_ref TEXT NOT NULL, scopes TEXT, encrypted_token TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'CONNECTED', expires_at REAL, updated_at REAL);
CREATE TABLE IF NOT EXISTS scheduled_posts(
  id INTEGER PRIMARY KEY, workspace_id TEXT NOT NULL, campaign_id TEXT NOT NULL,
  version_id INTEGER NOT NULL, platform TEXT NOT NULL, account_ref TEXT,
  scheduled_for REAL NOT NULL, time_zone TEXT NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL, status TEXT NOT NULL,
  attempts INTEGER DEFAULT 0, last_error TEXT, created_at REAL, updated_at REAL);
CREATE TABLE IF NOT EXISTS publishing_logs(
  id INTEGER PRIMARY KEY, workspace_id TEXT NOT NULL, scheduled_post_id INTEGER NOT NULL,
  platform TEXT NOT NULL, status TEXT NOT NULL, external_post_id TEXT,
  response_json TEXT, error TEXT, created_at REAL);
CREATE TABLE IF NOT EXISTS analytics_metrics(
  id INTEGER PRIMARY KEY, workspace_id TEXT NOT NULL, campaign_id TEXT NOT NULL,
  platform TEXT NOT NULL, external_post_id TEXT, metric_name TEXT NOT NULL,
  metric_value REAL NOT NULL, collected_at REAL);
CREATE TABLE IF NOT EXISTS audit_logs(
  id INTEGER PRIMARY KEY, workspace_id TEXT NOT NULL, actor TEXT NOT NULL,
  action TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
  details_json TEXT, created_at REAL);
CREATE TABLE IF NOT EXISTS alerts(
  id INTEGER PRIMARY KEY, workspace_id TEXT NOT NULL, severity TEXT NOT NULL,
  category TEXT NOT NULL, message TEXT NOT NULL, acknowledged INTEGER DEFAULT 0,
  created_at REAL);
CREATE TABLE IF NOT EXISTS system_controls(
  workspace_id TEXT PRIMARY KEY, stop_all_posts INTEGER DEFAULT 0,
  paused_platforms_json TEXT DEFAULT '[]', updated_at REAL);
"""


@contextmanager
def db():
    con = sqlite3.connect(settings.db_path)
    con.row_factory = sqlite3.Row
    try:
        con.executescript(SCHEMA)
        con.execute(
            "INSERT OR IGNORE INTO workspaces(id,name,created_at) VALUES(?,?,?)",
            (settings.workspace_id, "Kalpanaaa Software Solutions", time.time()),
        )
        con.execute(
            "INSERT OR IGNORE INTO system_controls(workspace_id,stop_all_posts,paused_platforms_json,updated_at) "
            "VALUES(?,0,'[]',?)",
            (settings.workspace_id, time.time()),
        )
        with con:
            yield con
    finally:
        con.close()


def log_usage(**row):
    row = {"created_at": time.time(), "provider": "google-gemini", **row}
    cols = ",".join(row)
    marks = ",".join("?" * len(row))
    with db() as con:
        con.execute(f"INSERT INTO ai_usage_records({cols}) VALUES({marks})", list(row.values()))


def log_audit(
    actor: str,
    action: str,
    target_type: str,
    target_id: str,
    details: dict | None = None,
    workspace_id: str | None = None,
) -> None:
    ws = workspace_id or settings.workspace_id
    with db() as con:
        con.execute(
            "INSERT INTO audit_logs(workspace_id,actor,action,target_type,target_id,details_json,created_at) "
            "VALUES(?,?,?,?,?,?,?)",
            (ws, actor, action, target_type, target_id, json.dumps(details or {}), time.time()),
        )


def create_alert(
    severity: str,
    category: str,
    message: str,
    workspace_id: str | None = None,
) -> None:
    ws = workspace_id or settings.workspace_id
    with db() as con:
        con.execute(
            "INSERT INTO alerts(workspace_id,severity,category,message,acknowledged,created_at) "
            "VALUES(?,?,?,?,0,?)",
            (ws, severity, category, message, time.time()),
        )


def is_stop_all_posts(workspace_id: str | None = None) -> tuple[bool, list[str]]:
    ws = workspace_id or settings.workspace_id
    with db() as con:
        row = con.execute(
            "SELECT stop_all_posts, paused_platforms_json FROM system_controls WHERE workspace_id=?",
            (ws,),
        ).fetchone()
    if not row:
        return False, []
    return bool(row["stop_all_posts"]), json.loads(row["paused_platforms_json"] or "[]")


def set_stop_all_posts(
    stop: bool,
    paused_platforms: list[str] | None = None,
    actor: str = "admin",
    workspace_id: str | None = None,
) -> None:
    ws = workspace_id or settings.workspace_id
    with db() as con:
        if paused_platforms is None:
            row = con.execute(
                "SELECT paused_platforms_json FROM system_controls WHERE workspace_id=?", (ws,)
            ).fetchone()
            paused_json = row["paused_platforms_json"] if row else "[]"
        else:
            paused_json = json.dumps(sorted(set(p.upper() for p in paused_platforms)))
        con.execute(
            "UPDATE system_controls SET stop_all_posts=?, paused_platforms_json=?, updated_at=? "
            "WHERE workspace_id=?",
            (1 if stop else 0, paused_json, time.time(), ws),
        )
    log_audit(actor, "STOP_ALL_POSTS" if stop else "RESUME_POSTS", "system_controls", ws,
              {"stop_all_posts": stop, "paused_platforms_json": paused_json}, workspace_id=ws)
