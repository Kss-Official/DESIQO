from contextlib import contextmanager
import time
from typing import Iterator, Optional
import certifi
import psycopg2
from psycopg2.extras import RealDictCursor
from psycopg2.pool import ThreadedConnectionPool
from app.core.config import settings

_MAX_CONN_ATTEMPTS = 3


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
    if _pool is None or getattr(_pool, "closed", False):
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
        try:
            _pool.closeall()
        except Exception:
            pass
        _pool = None


def _discard_conn(pool: ThreadedConnectionPool, conn: object) -> None:
    if conn is None:
        return
    try:
        if not getattr(pool, "closed", False):
            pool.putconn(conn, close=True)
            return
    except Exception:
        pass
    try:
        close_fn = getattr(conn, "close", None)
        if callable(close_fn):
            close_fn()
    except Exception:
        pass


@contextmanager
def get_db_conn():
    pool: Optional[ThreadedConnectionPool] = None
    conn = None
    last_exc: Optional[Exception] = None

    for attempt in range(_MAX_CONN_ATTEMPTS):
        pool = get_pg_pool()
        candidate = None
        try:
            candidate = pool.getconn()
            if getattr(candidate, "closed", 0):
                _discard_conn(pool, candidate)
                candidate = None
                raise psycopg2.InterfaceError("Pooled connection was closed")
            with candidate.cursor() as ping_cur:
                ping_cur.execute("SELECT 1")
            if not candidate.autocommit:
                candidate.rollback()
            conn = candidate
            break
        except (psycopg2.OperationalError, psycopg2.InterfaceError) as exc:
            last_exc = exc
            had_conn = candidate is not None
            _discard_conn(pool, candidate)
            # Reset pool when connection creation failed or after repeated stale sockets
            if not had_conn or attempt >= 1:
                close_pg_pool()
            if attempt < _MAX_CONN_ATTEMPTS - 1:
                if not had_conn:
                    time.sleep(0.05 * (attempt + 1))
                continue
            raise

    if conn is None or pool is None:
        raise last_exc or psycopg2.OperationalError("Unable to acquire database connection")

    broken = False
    try:
        yield conn
    except (psycopg2.OperationalError, psycopg2.InterfaceError):
        broken = True
        raise
    except Exception:
        if getattr(conn, "closed", 0):
            broken = True
        else:
            try:
                conn.rollback()
            except (psycopg2.OperationalError, psycopg2.InterfaceError):
                broken = True
        raise
    finally:
        is_closed = bool(getattr(conn, "closed", 0))
        if not getattr(pool, "closed", False):
            try:
                pool.putconn(conn, close=broken or is_closed)
            except Exception:
                _discard_conn(pool, conn)
        else:
            _discard_conn(pool, conn)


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
