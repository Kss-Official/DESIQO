"""Check whether free models can produce an event poster end-to-end from code."""
from datetime import datetime
import json
import pathlib
import subprocess
import sys
import time

BASE_DIR = pathlib.Path(__file__).resolve().parent


def run_step(cmd: list[str]) -> tuple[int, float, str]:
    start = time.perf_counter()
    proc = subprocess.run(
        cmd,
        cwd=BASE_DIR,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    elapsed = round(time.perf_counter() - start, 2)
    output = (proc.stdout or "") + ("\n" + proc.stderr if proc.stderr else "")
    return proc.returncode, elapsed, output.strip()


def escape_cell(text: str) -> str:
    return text.replace("|", "\\|").replace("\r", " ").replace("\n", " ").strip()


def list_posters(job_dir: pathlib.Path) -> list[dict]:
    posters = []
    for p in sorted(job_dir.glob("poster_*")):
        if p.is_file():
            stat = p.stat()
            posters.append(
                {
                    "name": p.name,
                    "size_kb": round(stat.st_size / 1024, 1),
                    "modified": datetime.fromtimestamp(stat.st_mtime).strftime("%Y-%m-%d %H:%M:%S"),
                }
            )
    return posters


def write_report(
    event: str,
    gen_time: float,
    image_tests: list[dict],
    orch_rc: int,
    orch_time: float,
    orch_output: str,
    posters: list[dict],
) -> pathlib.Path:
    out_dir = BASE_DIR / "poster_tests"
    out_dir.mkdir(exist_ok=True)
    md_path = out_dir / f"free_check_{event}.md"

    lines = [
        f"# Free Poster Check — {event}",
        "",
        f"- `generate_images.py {event}` wall-clock time: `{gen_time:.2f}s`",
        f"- `orchestrator.py continue {event}`: `exit {orch_rc}` (`{orch_time:.2f}s`)",
        "",
        "## Facts",
        "| Route | Automated from code? | Free tier? | Result | Time | Error |",
        "| --- | --- | --- | --- | --- | --- |",
    ]

    limits_seen: list[str] = []
    for item in image_tests:
        route = item.get("route", "unknown")
        ok = bool(item.get("success"))
        err = item.get("error") or ""
        if ok:
            result_label = f"OK ({item.get('file') or 'saved'})"
        elif err.startswith("Skipped:"):
            result_label = "Skipped (existing file)"
        else:
            result_label = "FAIL"
        secs = f"{item.get('seconds', 0.0):.2f}s"
        lines.append(
            f"| {route} | Yes | Yes | {escape_cell(result_label)} | {secs} | {escape_cell(err) or '-'} |"
        )
        if any(k in err.lower() for k in ("429", "quota", "rate", "limit", "resource_exhausted")):
            limits_seen.append(f"- `{route}`: {err}")

    if orch_rc != 0:
        lines.append(
            f"| orchestrator_continue | Yes | Yes | FAIL (exit {orch_rc}) | {orch_time:.2f}s | {escape_cell(orch_output) or '-'} |"
        )
        if any(k in orch_output.lower() for k in ("429", "quota", "rate", "limit", "resource_exhausted")):
            limits_seen.append(f"- `orchestrator.py continue`: {orch_output}")

    lines.extend(
        [
            "",
            "## Posters Produced",
        ]
    )
    if posters:
        for p in posters:
            lines.append(f"- `{p['name']}` — {p['size_kb']} KB (modified {p['modified']})")
    else:
        lines.append("- None")

    lines.extend(
        [
            "",
            "## Scores (fill by hand, 1-5)",
            "| Poster | Matches event | Space for headline/logo | Text readable | AI-drawn text present? | Usable without edits? |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
    )
    for p in posters:
        lines.append(f"| {p['name']} |  |  |  |  |  |")

    lines.extend(["", "## Limits seen"])
    if limits_seen:
        lines.extend(limits_seen)
    else:
        lines.append("- None observed in this run.")

    md_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return md_path


def print_summary(image_tests: list[dict], orch_rc: int, posters: list[dict]) -> None:
    print("route                 | result | seconds | detail")
    print("----------------------+--------+---------+------------------------------")
    for item in image_tests:
        ok = bool(item.get("success"))
        err = item.get("error") or ""
        res = "OK" if ok else ("SKIP" if err.startswith("Skipped:") else "FAIL")
        detail = item.get("file") or (err[:60] + ("..." if len(err) > 60 else ""))
        print(f"{item.get('route', ''):<21} | {res:<6} | {item.get('seconds', 0.0):<7.2f} | {detail}")
    print(f"{'orchestrator_continue':<21} | {'OK' if orch_rc == 0 else 'FAIL':<6} | {'-':<7} | posters={len(posters)}")


def main() -> int:
    event = sys.argv[1] if len(sys.argv) > 1 else "diwali"
    job_dir = BASE_DIR / "jobs" / event

    _, gen_time, _ = run_step([sys.executable, "generate_images.py", event])

    tests_path = job_dir / "image_tests.json"
    image_tests = json.loads(tests_path.read_text(encoding="utf-8")) if tests_path.is_file() else []

    orch_rc, orch_time, orch_output = run_step([sys.executable, "orchestrator.py", "continue", event])

    posters = list_posters(job_dir)
    md_path = write_report(event, gen_time, image_tests, orch_rc, orch_time, orch_output, posters)

    print_summary(image_tests, orch_rc, posters)
    print(f"\nReport written to {md_path.relative_to(BASE_DIR)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

