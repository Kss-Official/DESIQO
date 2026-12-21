"""Calendar CSV loader and date validator (sole date authority)."""
import csv
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path


@dataclass(frozen=True)
class CalendarEvent:
    id: str
    name: str
    date: date
    region: str
    type: str
    note: str


def load_calendar(csv_path: Path) -> tuple[list[CalendarEvent], list[str]]:
    """Read events.csv, rejecting rows with missing or invalid YYYY-MM-DD dates."""
    if not csv_path.is_file():
        raise FileNotFoundError(f"Calendar file not found: {csv_path}")

    events: list[CalendarEvent] = []
    rejected: list[str] = []

    with csv_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row_num, row in enumerate(reader, start=2):
            ev_id = (row.get("id") or "").strip()
            name = (row.get("name") or "").strip()
            raw_date = (row.get("date") or "").strip()
            region = (row.get("region") or "India").strip() or "India"
            ev_type = (row.get("type") or "major").strip() or "major"
            note = (row.get("note") or "").strip()

            if not ev_id or not name:
                rejected.append(f"Row {row_num} ({ev_id or 'no-id'}): missing id or name")
                continue
            if not raw_date:
                rejected.append(f"Row {row_num} ({ev_id}): missing date")
                continue
            try:
                parsed_date = date.fromisoformat(raw_date)
            except ValueError:
                rejected.append(
                    f"Row {row_num} ({ev_id}): invalid date '{raw_date}' (expected YYYY-MM-DD)"
                )
                continue

            events.append(
                CalendarEvent(
                    id=ev_id,
                    name=name,
                    date=parsed_date,
                    region=region,
                    type=ev_type,
                    note=note or f"{name} on {parsed_date.isoformat()}.",
                )
            )

    return events, rejected


def upcoming_events(
    events: list[CalendarEvent], days: int, today: date | None = None
) -> list[CalendarEvent]:
    """Return calendar events occurring from today through today + days."""
    ref = today or date.today()
    end = ref + timedelta(days=days)
    return sorted((ev for ev in events if ref <= ev.date <= end), key=lambda e: e.date)

