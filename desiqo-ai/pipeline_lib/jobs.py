"""Job state, configuration, brand loading, and approval hashing."""
import hashlib
import json
from pathlib import Path


def load_models_config(base_dir: Path) -> dict:
    path = base_dir / "config" / "models.json"
    return json.loads(path.read_text(encoding="utf-8"))


def load_brand_config(base_dir: Path) -> dict:
    path = base_dir / "brand" / "brand.json"
    return json.loads(path.read_text(encoding="utf-8"))


def job_file(base_dir: Path, event_id: str) -> Path:
    return base_dir / "jobs" / event_id / "job.json"


def load_job(base_dir: Path, event_id: str) -> dict | None:
    path = job_file(base_dir, event_id)
    if not path.is_file():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def save_job(base_dir: Path, event_id: str, job: dict) -> Path:
    path = job_file(base_dir, event_id)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(job, indent=2, ensure_ascii=False), encoding="utf-8")
    return path


def compute_approval_hash(content: dict, poster_paths: list[Path]) -> str:
    """Compute a deterministic SHA-256 hash over canonical content and poster bytes."""
    h = hashlib.sha256()
    h.update(json.dumps(content, sort_keys=True, ensure_ascii=False).encode("utf-8"))
    for p in sorted(poster_paths, key=lambda x: x.name):
        h.update(p.name.encode("utf-8"))
        h.update(p.read_bytes())
    return h.hexdigest()


def _resolve_posters(base_dir: Path, job: dict) -> list[Path]:
    posters = job.get("posters") or {}
    paths: list[Path] = []
    for rel in posters.values():
        p = Path(rel)
        if not p.is_absolute():
            p = base_dir / p
        if not p.is_file():
            raise FileNotFoundError(f"Poster file missing: {p}")
        paths.append(p)
    return paths


def approve_job(base_dir: Path, event_id: str) -> dict:
    job = load_job(base_dir, event_id)
    if not job or "content" not in job or not job.get("posters"):
        raise ValueError(f"Job '{event_id}' has no content or posters to approve.")
    poster_paths = _resolve_posters(base_dir, job)
    approval_hash = compute_approval_hash(job["content"], poster_paths)
    job["approval"] = {
        "hash": approval_hash,
        "posters": sorted(p.name for p in poster_paths),
    }
    job["state"] = "APPROVED"
    save_job(base_dir, event_id, job)
    return job


def is_approval_valid(base_dir: Path, job: dict) -> bool:
    approval = job.get("approval")
    if not approval or "hash" not in approval or "content" not in job or not job.get("posters"):
        return False
    try:
        poster_paths = _resolve_posters(base_dir, job)
    except FileNotFoundError:
        return False
    return compute_approval_hash(job["content"], poster_paths) == approval["hash"]


def reject_job(base_dir: Path, event_id: str, reason: str) -> dict:
    job = load_job(base_dir, event_id)
    if not job:
        raise ValueError(f"No job found for '{event_id}'.")
    job["state"] = "CHANGES_REQUESTED"
    job["rejection_reason"] = reason
    job.pop("approval", None)
    save_job(base_dir, event_id, job)
    return job

