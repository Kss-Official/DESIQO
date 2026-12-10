import hashlib
import os
from pathlib import Path
from dotenv import load_dotenv
import psycopg2
import certifi


def apply_migration_on_dev(sql_path: Path, version: str, name: str) -> None:
    backend_dir = Path(__file__).resolve().parents[2]
    load_dotenv(backend_dir / ".env")

    branch = os.environ.get("NEON_BRANCH", "").strip()
    if branch != "dev-phase1-rbac":
        raise RuntimeError(
            f"Safety abort: refusing to migrate branch '{branch}'. Only 'dev-phase1-rbac' is allowed."
        )

    db_url = (os.environ.get("DATABASE_URL_UNPOOLED") or os.environ.get("DATABASE_URL") or "").strip()
    if not db_url:
        raise RuntimeError("DATABASE_URL_UNPOOLED / DATABASE_URL not configured.")

    sql_text = sql_path.read_text(encoding="utf-8")
    checksum = hashlib.sha256(sql_text.encode("utf-8")).hexdigest()

    conn = psycopg2.connect(
        db_url.replace("sslmode=require", "sslmode=verify-full"),
        sslrootcert=certifi.where(),
    )
    try:
        conn.autocommit = False
        with conn.cursor() as cur:
            cur.execute("SELECT pg_advisory_xact_lock(789456123)")
            cur.execute(
                "SELECT checksum FROM public.schema_migrations WHERE version = %s LIMIT 1",
                (version,),
            )
            existing = cur.fetchone()
            if existing:
                print(f"Migration {version} ({name}) already applied (checksum={existing[0][:12]}...).")
                conn.rollback()
                return

            cur.execute(sql_text)
            cur.execute(
                """
                INSERT INTO public.schema_migrations (version, name, checksum)
                VALUES (%s, %s, %s)
                ON CONFLICT (version) DO NOTHING
                """,
                (version, name, checksum),
            )
        conn.commit()
        print(f"Applied migration {version} ({name}) to branch '{branch}' (checksum={checksum[:12]}...).")
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    migrations_dir = Path(__file__).resolve().parents[2] / "migrations"
    for version, filename in (
        ("0002", "0002_domain_integration.sql"),
        ("0003", "0003_phase3_ai_enhancements.sql"),
        ("0004", "0004_phase4_social_publishing.sql"),
    ):
        sql_file = migrations_dir / filename
        if sql_file.exists():
            apply_migration_on_dev(
                sql_file,
                version=version,
                name=sql_file.stem,
            )
