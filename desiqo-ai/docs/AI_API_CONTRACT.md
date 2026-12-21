# DESIQO AI Engine — Frozen API Contract (v1.1)

Base URL (local): `http://127.0.0.1:8000`
CORS enabled for `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:4173`, `http://127.0.0.1:4173`.

---

## 1. Health & System Controls

### `GET /health`
Response `200`:
```json
{
  "model": "gemini-3.1-flash-lite",
  "api_key_set": true,
  "workspace_id": "default",
  "stop_all_posts": false,
  "paused_platforms": []
}
```

### `GET /controls/stop-all-posts`
Response `200`: `{ "stop_all_posts": false, "paused_platforms": [] }`

### `POST /controls/stop-all-posts`
Request:
```json
{ "stop": true, "paused_platforms": ["INSTAGRAM"], "actor": "admin" }
```
Response `200`: `{ "stop_all_posts": true, "paused_platforms": ["INSTAGRAM"] }`

---

## 2. Hybrid Agentic Campaigns (Core Flow)

### `POST /campaigns/{event_id}/run`
Runs Research → Content → Design Brief (Reference-Driven) → FLUX Background → 1080×1080 Pillow Render → Vision/Deterministic Critic + Quality Review with autonomous revision loop, stopping at `AWAITING_APPROVAL`.

Request (all fields optional):
```json
{
  "max_revisions": 2,
  "use_vision_critic": true,
  "revision_feedback": ""
}
```
Response `200`: Full job JSON (`event`, `calendar_date`, `state`, `revision_count`, `research`, `content`, `design_brief`, `posters`, `design_critic`, `quality`, `agent_trace`, `current_version_id`).
Errors: `404` (event not in `calendar/events.csv`), `429` (quota exhausted; progress saved), `502` (provider/privacy error).

### `GET /campaigns`
Response `200`: List of campaign rows (`id`, `workspace_id`, `event_id`, `event_name`, `calendar_date`, `state`, `revision_count`, `current_version_id`, `updated_at`).

### `GET /campaigns/{event_id}`
Response `200`: Campaign row + `versions` array (`id`, `version_num`, `content_hash`, `created_at`).

### `POST /campaigns/{event_id}/approve`
Mandatory human approval gate (binds SHA-256 hash of content + poster PNGs).
Request (optional): `{ "approver": "admin" }`
Response `200`: Updated job JSON with `state: "APPROVED"` and `approval: { "hash": "...", "posters": [...] }`.

### `POST /campaigns/{event_id}/reject`
Request (`auto_revise` defaults to `true`, automatically regenerating a higher `version_num` with the rejection feedback):
```json
{ "reason": "Shorten headline", "approver": "admin", "auto_revise": true }
```
Response `200`: Regenerated job JSON with incremented `current_version_id` / `revision_count` and `state: "AWAITING_APPROVAL"` (or `state: "CHANGES_REQUESTED"` if `auto_revise: false`).

---

## 3. Scheduling, Publishing & Analytics

### `POST /campaigns/{event_id}/schedule`
Requires `state == "APPROVED"` and valid approval hash.
Request:
```json
{
  "platforms": ["LINKEDIN", "INSTAGRAM"],
  "scheduled_for": 1796900000,
  "time_zone": "Asia/Kolkata"
}
```
Response `200`:
```json
[
  { "scheduled_post_id": 1, "platform": "LINKEDIN", "status": "SCHEDULED", "idempotency_key": "..." },
  { "scheduled_post_id": 2, "platform": "INSTAGRAM", "status": "SCHEDULED", "idempotency_key": "..." }
]
```

### `POST /publishing/run-due?dry_run=false`
Publishes due scheduled posts (honors `stop_all_posts`, `paused_platforms`, and approval validity).
Response `200`: `{ "results": [ { "id": 1, "platform": "LINKEDIN", "status": "PUBLISHED", "mode": "live|dry_run", "external_post_id": "..." } ] }`

### `POST /social-accounts`
Stores encrypted OAuth token at rest.
Request:
```json
{
  "platform": "LINKEDIN",
  "account_ref": "urn:li:organization:123456",
  "access_token": "oauth_token_here",
  "scopes": "w_organization_social"
}
```
Response `200`: `{ "id": 1, "platform": "LINKEDIN", "account_ref": "urn:li:organization:123456", "status": "CONNECTED" }`

### `GET /analytics/summary?ai=true`
Response `200`: `{ "workspace_id": "default", "publishing_counts": [...], "metrics": [...], "metrics_available": false, "ai_summary": { "headline": "...", "summary": "...", "recommendations": [...] } }`

---

## 4. Direct Agent & Telemetry Endpoints

* `POST /agents/research` — `ResearchRequest` → `ResearchOutput` (or `202` `{ "status": "QUEUED", "job_id": 1 }` on `429`)
* `POST /agents/content` — `ContentRequest` → `ContentOutput` (or `202` on `429`)
* `GET /jobs/{job_id}` — Queued async job status & result
* `GET /usage` — Latest 100 `ai_usage_records`
* `GET /audit-logs` — Latest 100 `audit_logs`
* `GET /alerts` — Latest 100 `alerts`
* `GET /studio/*` — Interactive Studio endpoints (text compare, image gen, reference upload/analyze, poster render/evaluate)

