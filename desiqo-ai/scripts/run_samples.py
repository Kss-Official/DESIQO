"""Run every sample against the local server and save outputs/ for the end-of-day report."""
import json
import pathlib
import time

import httpx

out = pathlib.Path("outputs")
out.mkdir(exist_ok=True)
for path in sorted(pathlib.Path("samples").glob("*.json")):
    agent = path.name.split("_")[0]
    r = httpx.post(f"http://127.0.0.1:8000/agents/{agent}",
                   json=json.loads(path.read_text(encoding="utf-8")), timeout=120)
    (out / path.name).write_text(
        json.dumps({"http_status": r.status_code, "response": r.json()}, indent=2,
                   ensure_ascii=False), encoding="utf-8")
    status = r.json().get("status", r.json().get("detail")) if r.is_success else r.text
    print(path.stem, r.status_code, status)
    time.sleep(5)   # stay under the per-minute limit
usage = httpx.get("http://127.0.0.1:8000/usage").json()
(out / "usage_records.json").write_text(json.dumps(usage, indent=2), encoding="utf-8")
