import json
import uuid
from dataclasses import dataclass
from typing import Any, Dict, Literal, Optional
from app.core.security import VerifiedJwtUser, is_allowlisted_admin_email
from app.db.session import get_db_cursor

AuthRole = Literal["platform_admin", "startup_owner", "startup_member"]
MemberRole = Literal["startup_owner", "startup_member"]


@dataclass(frozen=True)
class ServerAuthContext:
    user: VerifiedJwtUser
    role: AuthRole
    is_platform_admin: bool
    startup_id: str
    member_role: MemberRole


def _build_tenant_id(user_id: str, hex_length: int = 8) -> str:
    hex_chars = "".join(c for c in user_id if c in "0123456789abcdefABCDEF").upper()
    suffix = hex_chars[:hex_length] or uuid.uuid4().hex[:hex_length].upper()
    return f"DSQ-STARTUP-{suffix}"


def _resolve_or_create_membership(
    cur, user: VerifiedJwtUser, role: AuthRole
) -> tuple[str, MemberRole]:
    # Prevent concurrent first-login race conditions for the same user
    cur.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (user.id,))

    cur.execute(
        """
        SELECT sm.startup_id, sm.member_role
        FROM public.startup_members sm
        INNER JOIN public.startups s ON s.id = sm.startup_id
        WHERE sm.user_id = %s::uuid AND sm.status = 'Active'
        ORDER BY sm.created_at ASC
        LIMIT 1
        """,
        (user.id,),
    )
    existing = cur.fetchone()
    if existing:
        return existing["startup_id"], existing["member_role"]

    # DSQ-STARTUP-0001 / default-studio stays strictly unclaimed demo seed data.
    startup_id = _build_tenant_id(user.id, 8)
    cur.execute(
        "SELECT id FROM public.startups WHERE id = %s LIMIT 1",
        (startup_id,),
    )
    if cur.fetchone() or startup_id == "DSQ-STARTUP-0001":
        startup_id = _build_tenant_id(str(uuid.uuid4()), 12)

    display_owner = user.name or (user.email.split("@")[0] if user.email else "Founder")
    initial_company = f"{user.name} Studio" if user.name else "My DESIQO Studio"
    member_role: MemberRole = (
        "startup_member" if role == "startup_member" else "startup_owner"
    )

    cur.execute(
        """
        INSERT INTO public.startups (
          id, name, industry, owner_user_id, status, is_demo
        ) VALUES (%s, %s, %s, %s::uuid, 'Active', FALSE)
        ON CONFLICT (id) DO NOTHING
        """,
        (startup_id, initial_company, "Brand Design & Digital Commerce", user.id),
    )

    member_id = f"mem-{uuid.uuid4()}"
    cur.execute(
        """
        INSERT INTO public.startup_members (
          id, startup_id, user_id, member_role, status
        ) VALUES (%s, %s, %s::uuid, %s, 'Active')
        ON CONFLICT (startup_id, user_id) DO NOTHING
        """,
        (member_id, startup_id, user.id, member_role),
    )

    cur.execute(
        """
        INSERT INTO public.desiqo_profiles (
          id, startup_id, owner_name, company_name, industry, company_email,
          owner_user_id, is_demo
        ) VALUES (%s, %s, %s, %s, %s, %s, %s::uuid, FALSE)
        ON CONFLICT (startup_id) DO NOTHING
        """,
        (
            f"user-{user.id}",
            startup_id,
            display_owner,
            initial_company,
            "Brand Design & Digital Commerce",
            user.email,
            user.id,
        ),
    )

    cur.execute(
        """
        INSERT INTO public.audit_logs (
          id, actor_user_id, actor_role, startup_id, action, target_type, target_id, metadata
        ) VALUES (%s, %s::uuid, %s, %s, 'workspace.provisioned', 'startup', %s, %s::jsonb)
        """,
        (
            f"audit-{uuid.uuid4()}",
            user.id,
            role,
            startup_id,
            startup_id,
            json.dumps({"email": user.email, "memberRole": member_role}),
        ),
    )

    return startup_id, member_role


def ensure_user_provisioned(user: VerifiedJwtUser) -> ServerAuthContext:
    allowlisted_admin = is_allowlisted_admin_email(user.email)

    with get_db_cursor(commit=True) as cur:
        resolved_role: AuthRole
        if allowlisted_admin:
            cur.execute(
                """
                INSERT INTO public.user_roles (user_id, role)
                VALUES (%s::uuid, 'platform_admin')
                ON CONFLICT (user_id) DO UPDATE SET
                  role = 'platform_admin',
                  updated_at = NOW()
                """,
                (user.id,),
            )
            resolved_role = "platform_admin"
        else:
            cur.execute(
                "SELECT role FROM public.user_roles WHERE user_id = %s::uuid LIMIT 1",
                (user.id,),
            )
            role_row = cur.fetchone()
            if role_row:
                db_role = role_row["role"]
                if db_role == "platform_admin":
                    # Fail closed if removed from DESIQO_ADMIN_EMAILS
                    cur.execute(
                        "UPDATE public.user_roles SET role = 'startup_owner', updated_at = NOW() WHERE user_id = %s::uuid",
                        (user.id,),
                    )
                    resolved_role = "startup_owner"
                else:
                    resolved_role = db_role
            else:
                cur.execute(
                    """
                    INSERT INTO public.user_roles (user_id, role)
                    VALUES (%s::uuid, 'startup_owner')
                    ON CONFLICT (user_id) DO NOTHING
                    """,
                    (user.id,),
                )
                resolved_role = "startup_owner"

        startup_id, member_role = _resolve_or_create_membership(
            cur, user, resolved_role
        )

    is_platform_admin = resolved_role == "platform_admin" and allowlisted_admin
    return ServerAuthContext(
        user=user,
        role=resolved_role,
        is_platform_admin=is_platform_admin,
        startup_id=startup_id,
        member_role=member_role,
    )


def write_audit_log(
    *,
    actor_user_id: Optional[str],
    actor_role: Optional[str],
    startup_id: Optional[str],
    action: str,
    target_type: str,
    target_id: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> None:
    metadata_json = json.dumps(metadata or {}, sort_keys=True)
    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute(
                """
                SELECT id
                FROM public.audit_logs
                WHERE actor_user_id IS NOT DISTINCT FROM %s::uuid
                  AND startup_id IS NOT DISTINCT FROM %s
                  AND action = %s
                  AND target_type = %s
                  AND target_id IS NOT DISTINCT FROM %s
                  AND metadata = %s::jsonb
                  AND created_at >= NOW() - interval '5 minutes'
                ORDER BY created_at DESC
                LIMIT 1
                """,
                (
                    actor_user_id,
                    startup_id,
                    action,
                    target_type,
                    target_id,
                    metadata_json,
                ),
            )
            existing = cur.fetchone()
            if existing:
                cur.execute(
                    "UPDATE public.audit_logs SET created_at = NOW() WHERE id = %s",
                    (existing["id"],),
                )
                return

            cur.execute(
                """
                INSERT INTO public.audit_logs (
                  id, actor_user_id, actor_role, startup_id, action, target_type, target_id, metadata
                ) VALUES (%s, %s::uuid, %s, %s, %s, %s, %s, %s::jsonb)
                """,
                (
                    f"audit-{uuid.uuid4()}",
                    actor_user_id,
                    actor_role,
                    startup_id,
                    action,
                    target_type,
                    target_id,
                    metadata_json,
                ),
            )
    except Exception as exc:
        print(f"[audit_logs write skipped] {exc}")
