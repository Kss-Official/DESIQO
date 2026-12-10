import csv
import datetime as dt
import io
import re
import time
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Body, Depends, File, Form, HTTPException, Response, UploadFile
from app.api.deps import require_startup_context
from app.db.session import get_db_cursor
from app.services.storage_service import (
    delete_object,
    presign_get_url,
    sanitize_storage_key,
    upload_object,
)
from app.services.tenancy_service import ServerAuthContext, write_audit_log

router = APIRouter()

VALID_EVENT_STATUSES = {"upcoming", "in_progress", "completed"}
ALLOWED_CALENDAR_EXTENSIONS = (".pdf", ".doc", ".docx", ".csv")


def serialize_event(row: Dict[str, Any]) -> Dict[str, Any]:
    event_date = row.get("event_date")
    created_at = row.get("created_at")
    return {
        "id": row["id"],
        "startupId": row["startup_id"],
        "title": row["title"],
        "dateIso": event_date.isoformat() if hasattr(event_date, "isoformat") else event_date,
        "month": row.get("month_label") or "",
        "day": row.get("day_label") or "",
        "time": row.get("time_label") or "10:00 AM",
        "category": row.get("category") or "Campaign",
        "description": row.get("description") or "",
        "status": row.get("status") or "upcoming",
        "sourceFileKey": row.get("source_file_key"),
        "createdAt": (
            created_at.isoformat() if hasattr(created_at, "isoformat") else created_at
        ),
    }


def _parse_date_labels(date_iso: Optional[str]) -> tuple[Optional[dt.date], str, str]:
    if not date_iso:
        today = dt.date.today()
        return None, today.strftime("%b").upper(), f"{today.day:02d}"
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%m/%d/%Y", "%b %d, %Y"):
        try:
            parsed = dt.datetime.strptime(date_iso.strip(), fmt).date()
            return parsed, parsed.strftime("%b").upper(), f"{parsed.day:02d}"
        except ValueError:
            continue
    return None, "EVENT", "--"


@router.get("")
def list_events(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT * FROM public.event_calendar_items
            WHERE startup_id = %s
            ORDER BY event_date ASC NULLS LAST, created_at DESC
            LIMIT 100
            """,
            (ctx.startup_id,),
        )
        rows = cur.fetchall()
    return {"events": [serialize_event(r) for r in rows]}


@router.post("")
def create_event(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    title = str(body.get("title") or "").strip()
    if not title:
        raise HTTPException(status_code=400, detail="Event title is required.")

    raw_id = body.get("id")
    event_id = (
        raw_id.strip()
        if isinstance(raw_id, str) and raw_id.strip()
        else f"evt-{int(time.time() * 1000)}"
    )
    date_iso = str(body.get("dateIso") or "").strip() or None
    parsed_date, fallback_month, fallback_day = _parse_date_labels(date_iso)
    month_label = str(body.get("month") or fallback_month).strip().upper()
    day_label = str(body.get("day") or fallback_day).strip()
    time_label = str(body.get("time") or "10:00 AM").strip()
    category = str(body.get("category") or "Campaign").strip()
    description = str(body.get("description") or "").strip()
    ev_status = str(body.get("status") or "upcoming").strip().lower()
    if ev_status not in VALID_EVENT_STATUSES:
        ev_status = "upcoming"

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT startup_id FROM public.event_calendar_items WHERE id = %s LIMIT 1",
            (event_id,),
        )
        existing = cur.fetchone()
        if existing and existing["startup_id"] != ctx.startup_id:
            raise HTTPException(
                status_code=403, detail="Forbidden: event belongs to another startup."
            )

        cur.execute(
            """
            INSERT INTO public.event_calendar_items (
              id, startup_id, title, event_date, month_label, day_label, time_label,
              category, description, status, created_by
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::uuid)
            ON CONFLICT (id) DO UPDATE SET
              title = EXCLUDED.title,
              event_date = EXCLUDED.event_date,
              month_label = EXCLUDED.month_label,
              day_label = EXCLUDED.day_label,
              time_label = EXCLUDED.time_label,
              category = EXCLUDED.category,
              description = EXCLUDED.description,
              status = EXCLUDED.status,
              updated_at = NOW()
            RETURNING *
            """,
            (
                event_id,
                ctx.startup_id,
                title,
                parsed_date,
                month_label,
                day_label,
                time_label,
                category,
                description,
                ev_status,
                ctx.user.id,
            ),
        )
        saved = cur.fetchone()

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="event.created",
        target_type="event_calendar_item",
        target_id=saved["id"],
        metadata={"title": title, "category": category},
    )

    return {"ok": True, "event": serialize_event(saved)}


_MONTH_MAP = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}

_MONTH_NAMES_RE = (
    r"January|February|March|April|May|June|July|August|September|October|November|December|"
    r"Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec"
)


def _infer_event_category(text: str, fallback: str) -> str:
    lower = text.lower()
    if "festival" in lower or any(
        kw in lower
        for kw in (
            "diwali", "holi", "pongal", "sankranti", "navratri", "dussehra",
            "eid", "christmas", "raksha", "onam", "ganesh", "republic day",
            "independence day", "new year", "valentine", "janmashtami",
            "baisakhi", "lohri", "ugadi", "gudi padwa", "maha shivratri",
        )
    ):
        return "Festival"
    if "product launch" in lower or "launch" in lower or "release" in lower:
        return "Product Launch"
    if "sale" in lower or "discount" in lower or "black friday" in lower or "cyber monday" in lower or "offer" in lower:
        return "Sale"
    if "webinar" in lower or "workshop" in lower or "summit" in lower or "live" in lower:
        return "Webinar"
    return fallback


def _detect_default_year(calendar_year: Optional[str], filename: str, raw_text: str) -> int:
    for candidate in (calendar_year or "", filename or "", raw_text[:800]):
        m = re.search(r"\b(202[4-9]|203\d)\b", str(candidate))
        if m:
            return int(m.group(1))
    return dt.date.today().year


def _extract_lines_from_payload(payload: bytes, lower_name: str) -> List[str]:
    lines: List[str] = []
    if lower_name.endswith(".pdf"):
        try:
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(payload))
            for page in reader.pages:
                txt = page.extract_text() or ""
                for raw_line in txt.splitlines():
                    cleaned = re.sub(r"\s+", " ", raw_line).strip()
                    if cleaned:
                        lines.append(cleaned)
        except Exception:
            lines = []
        if not lines:
            decoded = payload.decode("latin-1", errors="ignore")
            for chunk in re.findall(r"[A-Za-z0-9][A-Za-z0-9 ,./:&()\-|]{5,}", decoded):
                lines.append(chunk.strip())
    elif lower_name.endswith(".docx") or lower_name.endswith(".doc"):
        try:
            from docx import Document

            doc = Document(io.BytesIO(payload))
            for p in doc.paragraphs:
                cleaned = re.sub(r"\s+", " ", p.text or "").strip()
                if cleaned:
                    lines.append(cleaned)
            for table in doc.tables:
                for row in table.rows:
                    cells = [re.sub(r"\s+", " ", c.text or "").strip() for c in row.cells]
                    joined = " | ".join([c for c in cells if c])
                    if joined:
                        lines.append(joined)
        except Exception:
            decoded = payload.decode("utf-8", errors="ignore")
            for raw_line in re.findall(r"[A-Za-z0-9][A-Za-z0-9 ,./:&()\-|]{4,}", decoded):
                lines.append(raw_line.strip())
    return lines


def _extract_date_from_line(
    line: str, default_year: int
) -> tuple[Optional[dt.date], str]:
    """Extracts the first recognizable date from a line and returns (date, remainder_text)."""
    # 1. YYYY-MM-DD or YYYY/MM/DD
    m = re.search(r"\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b", line)
    if m:
        try:
            d = dt.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            rem = (line[:m.start()] + " " + line[m.end():]).strip()
            return d, rem
        except ValueError:
            pass

    # 2. Month DD, YYYY or Month DD
    m = re.search(
        rf"\b({_MONTH_NAMES_RE})\s+(\d{{1,2}})(?:st|nd|rd|th)?(?:\s*,?\s*(20\d{{2}}))?\b",
        line,
        re.IGNORECASE,
    )
    if m:
        mon = _MONTH_MAP.get(m.group(1).lower())
        day = int(m.group(2))
        yr = int(m.group(3)) if m.group(3) else default_year
        if mon:
            try:
                d = dt.date(yr, mon, day)
                rem = (line[:m.start()] + " " + line[m.end():]).strip()
                return d, rem
            except ValueError:
                pass

    # 3. DD Month YYYY or DD Month
    m = re.search(
        rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+({_MONTH_NAMES_RE})(?:\s*,?\s*(20\d{{2}}))?\b",
        line,
        re.IGNORECASE,
    )
    if m:
        day = int(m.group(1))
        mon = _MONTH_MAP.get(m.group(2).lower())
        yr = int(m.group(3)) if m.group(3) else default_year
        if mon:
            try:
                d = dt.date(yr, mon, day)
                rem = (line[:m.start()] + " " + line[m.end():]).strip()
                return d, rem
            except ValueError:
                pass

    # 4. DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY
    m = re.search(r"\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b", line)
    if m:
        p1, p2, yr_raw = int(m.group(1)), int(m.group(2)), int(m.group(3))
        yr = yr_raw + 2000 if yr_raw < 100 else yr_raw
        pairs = [(p2, p1), (p1, p2)] if p1 > 12 or p2 <= 12 else [(p1, p2), (p2, p1)]
        for mon, day in pairs:
            if 1 <= mon <= 12 and 1 <= day <= 31:
                try:
                    d = dt.date(yr, mon, day)
                    rem = (line[:m.start()] + " " + line[m.end():]).strip()
                    return d, rem
                except ValueError:
                    continue

    return None, line


def _parse_document_events(
    payload: bytes,
    filename: str,
    lower_name: str,
    calendar_year: Optional[str],
    fallback_category: str,
    default_description: Optional[str],
) -> List[Dict[str, Any]]:
    lines = _extract_lines_from_payload(payload, lower_name)
    if not lines:
        return []

    default_year = _detect_default_year(calendar_year, filename, "\n".join(lines[:20]))
    extracted: List[Dict[str, Any]] = []
    seen_keys: set[tuple[str, str]] = set()
    active_month: Optional[int] = None
    active_year: int = default_year
    skip_next = False
    base_ts = int(time.time() * 1000)

    for idx, line in enumerate(lines):
        if skip_next:
            skip_next = False
            continue

        lower_line = line.lower().strip()
        if lower_line in {"date | event | category", "date", "event calendar", "notes"} or (
            "date" in lower_line and "event" in lower_line and len(line) < 60 and not re.search(r"\d", line)
        ):
            continue

        # Track standalone month headers such as "January 2027" or "February"
        hdr = re.match(
            rf"^(?:month\s*:\s*)?({_MONTH_NAMES_RE})(?:\s+(20\d{{2}}))?$",
            line.strip(),
            re.IGNORECASE,
        )
        if hdr:
            active_month = _MONTH_MAP.get(hdr.group(1).lower())
            if hdr.group(2):
                active_year = int(hdr.group(2))
            continue

        parsed_date, remainder = _extract_date_from_line(line, active_year)

        # Check day-only prefix under active month section heading (e.g. "14 | Makar Sankranti")
        if parsed_date is None and active_month is not None:
            dm = re.match(r"^(\d{1,2})(?:st|nd|rd|th)?\s*[-–:|.\s]+(.+)$", line)
            if dm:
                day_num = int(dm.group(1))
                try:
                    parsed_date = dt.date(active_year, active_month, day_num)
                    remainder = dm.group(2).strip()
                except ValueError:
                    parsed_date = None

        if parsed_date is None:
            continue

        # Extract optional time token from remainder or next line
        time_match = re.search(
            r"\b(?:1[0-2]|0?[1-9]):[0-5]\d\s*(?:AM|PM)\b|\b(?:[01]?\d|2[0-3]):[0-5]\d\b",
            remainder,
            re.IGNORECASE,
        )
        time_label = "10:00 AM"
        if time_match:
            time_label = time_match.group(0).upper()
            remainder = (remainder[:time_match.start()] + " " + remainder[time_match.end():]).strip()

        # If date was alone on its line, check next line for event title
        cleaned_rem = re.sub(r"^[\s|•\-\–—:,.]+|[\s|•\-\–—:,.]+$", "", remainder)
        cleaned_rem = re.sub(r"\s*\|\s*", " | ", cleaned_rem).strip()
        if not cleaned_rem and idx + 1 < len(lines):
            next_line = lines[idx + 1]
            next_date, _ = _extract_date_from_line(next_line, active_year)
            if next_date is None and not re.match(rf"^({_MONTH_NAMES_RE})(?:\s+20\d{{2}})?$", next_line, re.IGNORECASE):
                cleaned_rem = next_line
                skip_next = True

        if not cleaned_rem or len(cleaned_rem) < 2:
            continue

        parts = [p.strip() for p in cleaned_rem.split("|") if p.strip()]
        ev_title = parts[0][:120]
        extra_cat = None
        ev_desc = default_description or f"Imported from {filename}"

        for extra in parts[1:]:
            lower_ex = extra.lower()
            if lower_ex in {"festival", "campaign", "sale", "product launch", "launch", "webinar"}:
                extra_cat = "Product Launch" if lower_ex == "launch" else extra.title()
            elif re.match(r"^(?:1[0-2]|0?[1-9]):[0-5]\d\s*(?:AM|PM)$", extra, re.IGNORECASE):
                time_label = extra.upper()
            elif len(extra) > 3:
                ev_desc = extra[:300]

        # Clean stray leading/trailing punctuation from title
        ev_title = re.sub(r"^[\s•\-\–—:]+|[\s•\-\–—:]+$", "", ev_title).strip()
        if not ev_title or ev_title.lower() in {"event", "title", "holiday", "campaign"}:
            continue

        category = extra_cat or _infer_event_category(cleaned_rem, fallback_category)
        dedup_key = (parsed_date.isoformat(), ev_title.lower())
        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)

        extracted.append(
            {
                "id": f"evt-doc-{base_ts}-{len(extracted)}",
                "title": ev_title,
                "event_date": parsed_date,
                "month_label": parsed_date.strftime("%b").upper(),
                "day_label": f"{parsed_date.day:02d}",
                "time_label": time_label,
                "category": category,
                "description": ev_desc,
            }
        )

    return extracted


@router.post("/upload")
async def upload_event_calendar(
    response: Response,
    file: UploadFile = File(...),
    calendarType: Optional[str] = Form(None),
    calendarYear: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    """
    Uploads an Event Calendar file (PDF, DOC, DOCX, CSV <= 10 MB)
    to Neon Object Storage, links it on desiqo_profiles, and parses structured CSV rows
    into event_calendar_items when CSV is provided.
    """
    response.headers["Cache-Control"] = "no-store"
    filename = file.filename or "event-calendar.pdf"
    lower_name = filename.lower()
    if not any(lower_name.endswith(ext) for ext in ALLOWED_CALENDAR_EXTENSIONS):
        raise HTTPException(
            status_code=400,
            detail="Unsupported file format. Accepted formats: PDF, DOC, DOCX, or CSV.",
        )

    payload = await file.read()
    if len(payload) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Maximum file size is 10 MB.")

    content_type = file.content_type or "application/octet-stream"
    key = sanitize_storage_key(filename, ctx.startup_id)
    upload_object(key, payload, content_type)
    signed_url = presign_get_url(key, expires_in=3600)

    cat_map = {
        "Festival Calendar": "Festival",
        "Product Launch Calendar": "Product Launch",
    }
    fallback_category = cat_map.get(calendarType or "", "Campaign")

    imported_events: List[Dict[str, Any]] = []
    parsed_structured = False
    if lower_name.endswith(".csv"):
        try:
            text_stream = io.StringIO(payload.decode("utf-8-sig", errors="replace"))
            reader = csv.DictReader(text_stream)
            for idx, row in enumerate(reader):
                norm = {str(k or "").strip().lower(): str(v or "").strip() for k, v in row.items()}
                ev_title = norm.get("title") or norm.get("event") or norm.get("name") or norm.get("campaign") or ""
                if not ev_title:
                    continue
                date_str = norm.get("date") or norm.get("event_date") or norm.get("day") or ""
                parsed_date, mon, dy = _parse_date_labels(date_str)
                imported_events.append(
                    {
                        "id": f"evt-csv-{int(time.time() * 1000)}-{idx}",
                        "title": ev_title,
                        "event_date": parsed_date,
                        "month_label": mon,
                        "day_label": dy,
                        "time_label": norm.get("time") or "10:00 AM",
                        "category": norm.get("category") or _infer_event_category(ev_title, fallback_category),
                        "description": norm.get("description") or norm.get("details") or norm.get("notes") or description or f"Imported from {filename}",
                    }
                )
            parsed_structured = len(imported_events) > 0
        except Exception:
            imported_events = []
    else:
        imported_events = _parse_document_events(
            payload=payload,
            filename=filename,
            lower_name=lower_name,
            calendar_year=calendarYear,
            fallback_category=fallback_category,
            default_description=description,
        )
        parsed_structured = len(imported_events) > 0

    if not imported_events:
        detected_year = _detect_default_year(calendarYear, filename, "")
        today = dt.date.today()
        fallback_date = dt.date(detected_year, 1, 1) if detected_year != today.year else today
        base_title = filename.rsplit(".", 1)[0] if "." in filename else filename
        imported_events.append(
            {
                "id": f"evt-doc-{int(time.time() * 1000)}",
                "title": f"{base_title} ({calendarYear})" if calendarYear else f"Calendar Schedule ({filename})",
                "event_date": fallback_date,
                "month_label": fallback_date.strftime("%b").upper(),
                "day_label": f"{fallback_date.day:02d}",
                "time_label": "09:00 AM",
                "category": fallback_category,
                "description": description or f"Uploaded Event Calendar document: {filename}.",
            }
        )

    old_keys: List[str] = []
    saved_rows: List[Dict[str, Any]] = []
    with get_db_cursor(commit=True) as cur:
        if parsed_structured:
            # Remove prior single-row fallback placeholders so real parsed schedules take over cleanly.
            cur.execute(
                """
                DELETE FROM public.event_calendar_items
                WHERE startup_id = %s
                  AND id LIKE 'evt-doc-%%'
                  AND title LIKE 'Calendar Schedule (%%'
                """,
                (ctx.startup_id,),
            )

        # Deduplicate prior Media Library entries for the same Event Calendar filename
        cur.execute(
            """
            SELECT id, storage_key
            FROM public.desiqo_media_assets
            WHERE startup_id = %s
              AND (folder = 'Event Calendars' OR meta_label = 'Event Calendar')
              AND LOWER(title) = LOWER(%s)
            """,
            (ctx.startup_id, filename),
        )
        existing_cal_assets = cur.fetchall()
        old_keys = [
            str(r["storage_key"])
            for r in existing_cal_assets
            if r.get("storage_key") and r.get("storage_key") != key
        ]
        if existing_cal_assets:
            cur.execute(
                """
                DELETE FROM public.desiqo_media_assets
                WHERE startup_id = %s
                  AND (folder = 'Event Calendars' OR meta_label = 'Event Calendar')
                  AND LOWER(title) = LOWER(%s)
                """,
                (ctx.startup_id, filename),
            )
        if old_keys:
            cur.execute(
                """
                DELETE FROM public.event_calendar_items
                WHERE startup_id = %s
                  AND source_file_key = ANY(%s)
                """,
                (ctx.startup_id, old_keys),
            )

        cur.execute(
            """
            UPDATE public.desiqo_profiles
            SET
              event_calendar_file_key = %s,
              event_calendar_file_name = %s,
              updated_at = NOW()
            WHERE startup_id = %s
            """,
            (key, filename, ctx.startup_id),
        )

        asset_id = f"asset-cal-{int(time.time() * 1000)}"
        cur.execute(
            """
            INSERT INTO public.desiqo_media_assets (
              id, startup_id, title, asset_type, meta_label, event_tag, status,
              storage_key, mime_type, size_bytes, folder, created_by
            ) VALUES (%s, %s, %s, 'Brand Asset', 'Event Calendar', 'Calendar', 'Approved', %s, %s, %s, 'Event Calendars', %s::uuid)
            """,
            (asset_id, ctx.startup_id, filename, key, content_type, len(payload), ctx.user.id),
        )

        for ev in imported_events:
            cur.execute(
                """
                INSERT INTO public.event_calendar_items (
                  id, startup_id, title, event_date, month_label, day_label, time_label,
                  category, description, status, source_file_key, created_by
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'upcoming', %s, %s::uuid)
                RETURNING *
                """,
                (
                    ev["id"],
                    ctx.startup_id,
                    ev["title"],
                    ev["event_date"],
                    ev["month_label"],
                    ev["day_label"],
                    ev["time_label"],
                    ev["category"],
                    ev["description"],
                    key,
                    ctx.user.id,
                ),
            )
            saved_rows.append(cur.fetchone())

    for stale_key in old_keys:
        try:
            delete_object(stale_key)
        except Exception:
            pass

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="event_calendar.uploaded",
        target_type="desiqo_media_asset",
        target_id=key,
        metadata={"fileName": filename, "importedCount": len(saved_rows)},
    )

    return {
        "ok": True,
        "key": key,
        "url": signed_url,
        "fileName": filename,
        "parsedCount": len(saved_rows),
        "usedFallback": not parsed_structured,
        "events": [serialize_event(r) for r in saved_rows],
    }


@router.patch("/{event_id}")
def update_event(
    event_id: str,
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    next_status = str(body.get("status") or "").strip().lower() or None
    if next_status and next_status not in VALID_EVENT_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid event status")

    title = str(body.get("title") or "").strip() or None
    description = str(body.get("description") or "").strip() if "description" in body else None
    category = str(body.get("category") or "").strip() or None

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            UPDATE public.event_calendar_items
            SET
              title = COALESCE(%s, title),
              description = COALESCE(%s, description),
              category = COALESCE(%s, category),
              status = COALESCE(%s, status),
              updated_at = NOW()
            WHERE id = %s AND startup_id = %s
            RETURNING *
            """,
            (title, description, category, next_status, event_id, ctx.startup_id),
        )
        updated = cur.fetchone()

    if not updated:
        raise HTTPException(status_code=404, detail="Event not found for current startup.")

    return {"ok": True, "event": serialize_event(updated)}


@router.delete("/{event_id}")
def delete_event(
    event_id: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "DELETE FROM public.event_calendar_items WHERE id = %s AND startup_id = %s RETURNING id",
            (event_id, ctx.startup_id),
        )
        deleted = cur.fetchone()

    if not deleted:
        raise HTTPException(status_code=404, detail="Event not found for current startup.")

    return {"ok": True, "deletedId": deleted["id"]}
