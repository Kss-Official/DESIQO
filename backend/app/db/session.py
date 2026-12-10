from contextlib import contextmanager
from typing import Iterator, Optional
import certifi
import psycopg2
from psycopg2.extras import RealDictCursor
from psycopg2.pool import ThreadedConnectionPool
from app.core.config import settings


def normalize_pg_url(url: str) -> str:
    clean = url.strip().strip('"').strip("'")
    clean = clean.replace("sslmode=require", "sslmode=verify-full")
    if "sslrootcert=" not in clean:
        sep = "&" if "?" in clean else "?"
        clean = f"{clean}{sep}sslrootcert={certifi.where()}"
    return clean


_pool: Optional[ThreadedConnectionPool] = None


def get_pg_pool() -> ThreadedConnectionPool:
    global _pool
    if _pool is None:
        raw_url = settings.DATABASE_URL or settings.DATABASE_URL_UNPOOLED
        if not raw_url:
            raise RuntimeError("DATABASE_URL is not configured in backend/.env.")
        _pool = ThreadedConnectionPool(
            minconn=1,
            maxconn=10,
            dsn=normalize_pg_url(raw_url),
        )
    return _pool


def close_pg_pool() -> None:
    global _pool
    if _pool is not None:
        _pool.closeall()
        _pool = None


@contextmanager
def get_db_conn():
    pool = get_pg_pool()
    conn = pool.getconn()
    # Recover cleanly if Neon compute scaled to zero and closed the idle TCP socket
    if conn.closed:
        pool.putconn(conn, close=True)
        conn = pool.getconn()
    try:
        with conn.cursor() as ping_cur:
            ping_cur.execute("SELECT 1")
        if not conn.autocommit:
            conn.rollback()
    except (psycopg2.OperationalError, psycopg2.InterfaceError):
        pool.putconn(conn, close=True)
        conn = pool.getconn()

    broken = False
    try:
        yield conn
    except (psycopg2.OperationalError, psycopg2.InterfaceError):
        broken = True
        raise
    except Exception:
        conn.rollback()
        raise
    finally:
        pool.putconn(conn, close=broken)


@contextmanager
def get_db_cursor(commit: bool = False) -> Iterator[RealDictCursor]:
    with get_db_conn() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            yield cur
        if commit:
            conn.commit()


def check_db_health() -> dict:
    with get_db_cursor() as cur:
        cur.execute("SELECT current_database() AS db_name")
        row = cur.fetchone()
        cur.execute(
            """
            SELECT EXISTS (
              SELECT 1 FROM information_schema.tables
              WHERE table_schema = 'public' AND table_name = 'schema_migrations'
            ) AS has_migrations
            """
        )
        mig_exists = bool(cur.fetchone()["has_migrations"])
        applied_versions = []
        if mig_exists:
            cur.execute("SELECT version FROM public.schema_migrations ORDER BY version")
            applied_versions = [r["version"] for r in cur.fetchall()]
    return {
        "database": row["db_name"] if row else None,
        "branch": settings.NEON_BRANCH or None,
        "migrationsApplied": applied_versions,
    }
