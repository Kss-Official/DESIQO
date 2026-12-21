"""Compare gemini-3.1-flash-lite vs gemini-3.5-flash-lite on the same ContentRequest."""
import json
import pathlib
import sqlite3
import sys
import time

from app.agents.prompts import CONTENT_PROMPT
from app.agents.schemas import Brand, ContentOutput, ContentRequest
from app.agents.service import check_content
from app.ai import client, privacy
from app.config import settings

BASE_DIR = pathlib.Path(__file__).resolve().parent
MODELS = ("gemini-3.1-flash-lite", "gemini-3.5-flash-lite")


def build_request() -> ContentRequest:
    job = json.loads((BASE_DIR / "jobs" / "gita-jayanti" / "job.json").read_text(encoding="utf-8"))
    brand_cfg = json.loads((BASE_DIR / "brand" / "brand.json").read_text(encoding="utf-8"))
    research = job["research"]
    brand = Brand(
        company_name=brand_cfg["company_name"],
        tone=brand_cfg["tone"],
        approved_phrases=brand_cfg.get("approved_phrases", []),
        prohibited_claims=brand_cfg.get("prohibited_claims", []),
    )
    return ContentRequest(
        data_category="public",
        event_name="Gita Jayanti",
        event_type=research["event_type"],
        region=research["region"],
        event_date=job["calendar_date"],
        verified_facts=[{"id": f["id"], "text": f["text"]} for f in research["facts"]],
        brand=brand,
        platforms=["LINKEDIN", "INSTAGRAM", "FACEBOOK"],
    )


def latest_usage_for(model_id: str, min_created_at: float) -> dict:
    db_path = pathlib.Path(settings.db_path)
    if not db_path.is_file():
        return {}
    con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    try:
        row = con.execute(
            "SELECT input_tokens, output_tokens, total_tokens, latency_ms, error "
            "FROM ai_usage_records WHERE model = ? AND created_at >= ? "
            "ORDER BY id DESC LIMIT 1",
            (model_id, min_created_at - 1.0),
        ).fetchone()
        return dict(row) if row else {}
    finally:
        con.close()


def run_once(model_id: str, req: ContentRequest, payload: str) -> dict:
    prev_model = settings.gemini_model
    prev_attempts = settings.inline_attempts
    settings.gemini_model = model_id
    settings.inline_attempts = 1
    started_epoch = time.time()
    start = time.monotonic()
    try:
        out = client.generate(
            CONTENT_PROMPT,
            payload,
            ContentOutput,
            purpose="model_comparison_content",
            data_category="public",
        )
        latency_ms = int((time.monotonic() - start) * 1000)
        checked = check_content(req, out)
        usage = latest_usage_for(model_id, started_epoch)
        return {
            "model": model_id,
            "success": True,
            "latency_ms": latency_ms,
            "input_tokens": usage.get("input_tokens"),
            "output_tokens": usage.get("output_tokens"),
            "total_tokens": usage.get("total_tokens"),
            "valid_json": True,
            "status": checked.status,
            "warnings": checked.warnings,
            "error": None,
        }
    except Exception as exc:
        latency_ms = int((time.monotonic() - start) * 1000)
        usage = latest_usage_for(model_id, started_epoch)
        cause = f" ({exc.__cause__})" if exc.__cause__ else ""
        err_str = f"{type(exc).__name__}: {exc}{cause}"
        valid_json = "invalid output:" not in str(exc)
        return {
            "model": model_id,
            "success": False,
            "latency_ms": latency_ms,
            "input_tokens": usage.get("input_tokens"),
            "output_tokens": usage.get("output_tokens"),
            "total_tokens": usage.get("total_tokens"),
            "valid_json": False if not valid_json else None,
            "status": None,
            "warnings": [],
            "error": err_str,
        }
    finally:
        settings.gemini_model = prev_model
        settings.inline_attempts = prev_attempts


def print_table(results: list[dict]) -> None:
    headers = ("model", "result", "latency_ms", "tokens", "valid_json", "status")
    rows = [
        (
            r["model"],
            "OK" if r["success"] else "FAIL",
            str(r["latency_ms"]),
            str(r["total_tokens"] if r["total_tokens"] is not None else "-"),
            str(r["valid_json"] if r["valid_json"] is not None else "-"),
            r["status"] or "-",
        )
        for r in results
    ]
    widths = [
        max(len(headers[i]), *(len(row[i]) for row in rows))
        for i in range(len(headers))
    ]
    fmt = " | ".join(f"{{:<{w}}}" for w in widths)
    print(fmt.format(*headers))
    print("-+-".join("-" * w for w in widths))
    for row in rows:
        print(fmt.format(*row))


def main() -> None:
    req = build_request()
    payload = json.dumps(req.model_dump(mode="json", exclude={"data_category"}))
    hits = privacy.find_sensitive(payload)
    if hits:
        sys.exit(f"Privacy screen blocked payload: {', '.join(hits)}")

    results: list[dict] = []
    for model_id in MODELS:
        res = run_once(model_id, req, payload)
        results.append(res)
        if not res["success"] and ("404" in (res["error"] or "") or "429" in (res["error"] or "")):
            break

    out_path = BASE_DIR / "model_comparison.json"
    out_path.write_text(json.dumps(results, indent=2), encoding="utf-8")

    print_table(results)
    for r in results:
        if r["error"]:
            print(f"\n[{r['model']} error] {r['error']}")


if __name__ == "__main__":
    main()

