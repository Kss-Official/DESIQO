import hashlib
import json
import uuid
from dataclasses import dataclass
from typing import Any, Dict, List, Literal, Optional
from fastapi import HTTPException, status
from app.core.security import VerifiedJwtUser, is_allowlisted_admin_email
from app.db.session import get_db_cursor
from app.services.storage_service import delete_object

AuthRole = Literal["platform_admin", "startup_owner", "startup_member"]
MemberRole = Literal["startup_owner", "startup_member"]


@dataclass(frozen=True)
class ServerAuthContext:
    user: VerifiedJwtUser
    role: AuthRole
    is_platform_admin: bool
    startup_id: str
    member_role: MemberRole
    workspaces: tuple[Dict[str, Any], ...] = ()


def _build_tenant_id(user_id: str, hex_length: int = 8) -> str:
    hex_chars = "".join(c for c in user_id if c in "0123456789abcdefABCDEF").upper()
    suffix = hex_chars[:hex_length] or uuid.uuid4().hex[:hex_length].upper()
    return f"DSQ-STARTUP-{suffix}"


def _resolve_or_create_membership(
    cur,
    user: VerifiedJwtUser,
    role: AuthRole,
    requested_startup_id: Optional[str] = None,
) -> tuple[str, MemberRole, tuple[Dict[str, Any], ...]]:
    # Prevent concurrent first-login race conditions for the same user
    cur.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (user.id,))

    cur.execute(
        """
        SELECT
          sm.startup_id,
          sm.member_role,
          s.name AS startup_name,
          s.industry AS startup_industry,
          s.status AS startup_status,
          s.onboarding_completed,
          s.is_demo,
          s.subscription_plan,
          s.billing_cycle
        FROM public.startup_members sm
        INNER JOIN public.startups s ON s.id = sm.startup_id
        WHERE sm.user_id = %s::uuid AND sm.status = 'Active'
        ORDER BY
          CASE WHEN sm.member_role = 'startup_member' THEN 0 ELSE 1 END,
          sm.updated_at DESC,
          sm.created_at ASC
        """,
        (user.id,),
    )
    active_rows = cur.fetchall()
    if active_rows:
        clean_req = (requested_startup_id or "").strip()
        selected = next(
            (row for row in active_rows if row["startup_id"] == clean_req),
            active_rows[0],
        )
        selected_id = selected["startup_id"]
        workspaces = tuple(
            {
                "startupId": row["startup_id"],
                "name": row.get("startup_name") or row["startup_id"],
                "industry": row.get("startup_industry") or "",
                "status": row.get("startup_status") or "Active",
                "memberRole": row["member_role"],
                "isCurrent": row["startup_id"] == selected_id,
                "onboardingCompleted": bool(row.get("onboarding_completed")),
                "isDemo": bool(row.get("is_demo")),
                "subscriptionPlan": row.get("subscription_plan") or "Starter",
                "billingCycle": row.get("billing_cycle") or "monthly",
            }
            for row in active_rows
        )
        return selected_id, selected["member_role"], workspaces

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

    workspaces = (
        {
            "startupId": startup_id,
            "name": initial_company,
            "industry": "Brand Design & Digital Commerce",
            "status": "Active",
            "memberRole": member_role,
            "isCurrent": True,
        },
    )
    return startup_id, member_role, workspaces


def ensure_user_provisioned(
    user: VerifiedJwtUser,
    requested_startup_id: Optional[str] = None,
) -> ServerAuthContext:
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

        startup_id, member_role, workspaces = _resolve_or_create_membership(
            cur, user, resolved_role, requested_startup_id=requested_startup_id
        )

    is_platform_admin = resolved_role == "platform_admin" and allowlisted_admin
    effective_role: AuthRole = (
        "platform_admin" if is_platform_admin else member_role
    )
    return ServerAuthContext(
        user=user,
        role=effective_role,
        is_platform_admin=is_platform_admin,
        startup_id=startup_id,
        member_role=member_role,
        workspaces=workspaces,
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


def _collect_startup_storage_keys(cur, startup_id: str) -> List[str]:
    keys: set[str] = set()
    queries = (
        "SELECT storage_key FROM public.desiqo_media_assets WHERE startup_id = %s AND storage_key IS NOT NULL",
        "SELECT storage_key FROM public.desiqo_posts WHERE startup_id = %s AND storage_key IS NOT NULL",
        "SELECT storage_key FROM public.ai_generations WHERE startup_id = %s AND storage_key IS NOT NULL",
        "SELECT source_file_key FROM public.event_calendar_items WHERE startup_id = %s AND source_file_key IS NOT NULL",
        """
        SELECT company_logo_key, guidelines_file_key, event_calendar_file_key
        FROM public.desiqo_profiles
        WHERE startup_id = %s
        """,
    )
    for sql in queries:
        cur.execute(sql, (startup_id,))
        for row in cur.fetchall() or []:
            values = row.values() if isinstance(row, dict) else row
            for val in values:
                key = str(val or "").strip()
                if key and key.startswith(f"{startup_id}/"):
                    keys.add(key)
    return sorted(keys)


def delete_user_account_and_data(
    ctx: ServerAuthContext,
    *,
    reason: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Permanently disconnects social OAuth tokens, deletes user/workspace data in
    PostgreSQL, removes uploaded storage objects, and logs a scrubbed audit entry.
    """
    if ctx.startup_id == "DSQ-STARTUP-0001":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Demo workspace DSQ-STARTUP-0001 cannot be deleted.",
        )
    if ctx.is_platform_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Platform administrator accounts cannot be self-deleted.",
        )

    storage_keys: List[str] = []
    deleted_counts: Dict[str, int] = {
        "socialAccountsDisconnected": 0,
        "postsDeleted": 0,
        "mediaAssetsDeleted": 0,
        "eventsDeleted": 0,
        "aiGenerationsDeleted": 0,
        "notificationsDeleted": 0,
        "storageObjectsRemoved": 0,
    }
    delete_workspace = False

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT id, is_demo FROM public.startups WHERE id = %s LIMIT 1",
            (ctx.startup_id,),
        )
        startup_row = cur.fetchone()
        if startup_row and startup_row.get("is_demo"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Demo workspace cannot be deleted.",
            )

        cur.execute(
            """
            SELECT COUNT(*)::int AS cnt
            FROM public.startup_members
            WHERE startup_id = %s AND user_id <> %s::uuid AND status = 'Active'
            """,
            (ctx.startup_id, ctx.user.id),
        )
        other_members_row = cur.fetchone() or {}
        other_members = int(other_members_row.get("cnt") or 0)
        delete_workspace = bool(
            startup_row and ctx.member_role == "startup_owner" and other_members == 0
        )

        if delete_workspace:
            storage_keys = _collect_startup_storage_keys(cur, ctx.startup_id)

            for key, table in (
                ("socialAccountsDisconnected", "public.social_accounts"),
                ("postsDeleted", "public.desiqo_posts"),
                ("mediaAssetsDeleted", "public.desiqo_media_assets"),
                ("eventsDeleted", "public.event_calendar_items"),
                ("aiGenerationsDeleted", "public.ai_generations"),
                ("notificationsDeleted", "public.desiqo_notifications"),
            ):
                cur.execute(f"SELECT COUNT(*)::int AS cnt FROM {table} WHERE startup_id = %s", (ctx.startup_id,))
                cnt_row = cur.fetchone() or {}
                deleted_counts[key] = int(cnt_row.get("cnt") or 0)

            # Explicitly scrub encrypted OAuth credentials before cascading deletion.
            cur.execute(
                """
                UPDATE public.social_accounts
                SET
                  connection_status = 'disconnected',
                  access_token_encrypted = NULL,
                  refresh_token_encrypted = NULL,
                  token_expires_at = NULL,
                  last_error = NULL,
                  metadata = '{}'::jsonb,
                  updated_at = NOW()
                WHERE startup_id = %s
                """,
                (ctx.startup_id,),
            )
            cur.execute(
                "DELETE FROM public.oauth_states WHERE startup_id = %s OR user_id = %s::uuid",
                (ctx.startup_id, ctx.user.id),
            )
            cur.execute(
                "DELETE FROM public.startups WHERE id = %s AND is_demo = FALSE RETURNING id",
                (ctx.startup_id,),
            )
            if not cur.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Workspace not found or protected.",
                )
        else:
            cur.execute(
                "DELETE FROM public.oauth_states WHERE user_id = %s::uuid",
                (ctx.user.id,),
            )
            cur.execute(
                "DELETE FROM public.startup_members WHERE startup_id = %s AND user_id = %s::uuid",
                (ctx.startup_id, ctx.user.id),
            )

        cur.execute(
            "DELETE FROM public.user_roles WHERE user_id = %s::uuid",
            (ctx.user.id,),
        )
        cur.execute(
            """
            UPDATE public.audit_logs
            SET
              actor_user_id = NULL,
              metadata = COALESCE(metadata, '{}'::jsonb) - 'email' - 'handle' - 'ownerName'
            WHERE actor_user_id = %s::uuid
            """,
            (ctx.user.id,),
        )

    removed_storage = 0
    for key in storage_keys:
        try:
            delete_object(key)
            removed_storage += 1
        except Exception:
            pass
    deleted_counts["storageObjectsRemoved"] = removed_storage

    redacted_subject = hashlib.sha256(ctx.user.id.encode("utf-8")).hexdigest()[:12]
    safe_reason = str(reason or "").strip()[:160]
    write_audit_log(
        actor_user_id=None,
        actor_role=ctx.role,
        startup_id=None,
        action="account.deleted",
        target_type="user_account",
        target_id=f"redacted-{redacted_subject}",
        metadata={
            "workspaceDeleted": delete_workspace,
            "deletedCounts": deleted_counts,
            **({"reason": safe_reason} if safe_reason else {}),
        },
    )

    return {
        "ok": True,
        "deleted": True,
        "workspaceDeleted": delete_workspace,
        "summary": deleted_counts,
        "message": (
            "Your DESIQO account data, connected social tokens, and workspace records have been permanently deleted."
            if delete_workspace
            else "Your DESIQO membership and personal access records have been permanently deleted."
        ),
    }


def list_startup_workspace_members(startup_id: str) -> List[Dict[str, Any]]:
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT
              sm.id,
              sm.startup_id,
              sm.user_id,
              sm.member_role,
              sm.status,
              sm.created_at,
              sm.updated_at,
              u.email,
              u.name
            FROM public.startup_members sm
            LEFT JOIN neon_auth."user" u ON u.id = sm.user_id
            WHERE sm.startup_id = %s AND sm.status <> 'Disabled'
            ORDER BY
              CASE WHEN sm.member_role = 'startup_owner' THEN 0 ELSE 1 END,
              sm.created_at ASC
            """,
            (startup_id,),
        )
        rows = cur.fetchall()

    members: List[Dict[str, Any]] = []
    for r in rows:
        ca = r.get("created_at")
        ua = r.get("updated_at")
        members.append(
            {
                "id": r["id"],
                "startupId": r["startup_id"],
                "userId": str(r["user_id"]),
                "email": r.get("email") or "",
                "name": r.get("name") or "",
                "memberRole": r["member_role"],
                "status": r["status"],
                "createdAt": ca.isoformat() if hasattr(ca, "isoformat") else ca,
                "updatedAt": ua.isoformat() if hasattr(ua, "isoformat") else ua,
            }
        )
    return members


def assign_user_to_startup_workspace(
    *,
    startup_id: str,
    email: str,
    member_role: MemberRole,
    actor: ServerAuthContext,
) -> Dict[str, Any]:
    if startup_id == "DSQ-STARTUP-0001":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Demo workspace DSQ-STARTUP-0001 cannot be shared.",
        )

    clean_email = (email or "").strip().lower()
    if not clean_email or "@" not in clean_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid team member email address is required.",
        )

    safe_role: MemberRole = (
        "startup_member" if member_role == "startup_member" else "startup_owner"
    )

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT id, is_demo FROM public.startups WHERE id = %s LIMIT 1",
            (startup_id,),
        )
        startup = cur.fetchone()
        if not startup or startup.get("is_demo"):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Target startup workspace not found.",
            )

        cur.execute(
            'SELECT id, email, name FROM neon_auth."user" WHERE LOWER(email) = %s LIMIT 1',
            (clean_email,),
        )
        target_user = cur.fetchone()
        if not target_user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User must sign up in DesiQo before being added to a workspace.",
            )

        target_uid = str(target_user["id"])

        # Preserve any existing active workspaces and startup_owner roles owned by target_uid;
        # only upsert their membership in the target shared workspace.
        cur.execute(
            """
            INSERT INTO public.startup_members (
              id, startup_id, user_id, member_role, status, updated_at
            ) VALUES (%s, %s, %s::uuid, %s, 'Active', NOW())
            ON CONFLICT (startup_id, user_id) DO UPDATE SET
              member_role = EXCLUDED.member_role,
              status = 'Active',
              updated_at = NOW()
            RETURNING id, startup_id, user_id, member_role, status
            """,
            (f"mem-{uuid.uuid4()}", startup_id, target_uid, safe_role),
        )
        saved = cur.fetchone()

    write_audit_log(
        actor_user_id=actor.user.id,
        actor_role=actor.role,
        startup_id=startup_id,
        action="workspace.member_assigned",
        target_type="startup_member",
        target_id=saved["id"] if saved else target_uid,
        metadata={"memberRole": safe_role, "targetUserId": target_uid},
    )
    return {
        "ok": True,
        "member": {
            "id": saved["id"],
            "startupId": saved["startup_id"],
            "userId": str(saved["user_id"]),
            "email": target_user.get("email") or clean_email,
            "name": target_user.get("name") or "",
            "memberRole": saved["member_role"],
            "status": saved["status"],
        },
    }


def remove_startup_workspace_member(
    *,
    startup_id: str,
    target_user_id: str,
    actor: ServerAuthContext,
) -> Dict[str, Any]:
    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT owner_user_id FROM public.startups WHERE id = %s LIMIT 1",
            (startup_id,),
        )
        startup = cur.fetchone()
        if not startup:
            raise HTTPException(status_code=404, detail="Startup workspace not found.")
        if startup.get("owner_user_id") and str(startup["owner_user_id"]) == str(target_user_id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Primary workspace owner cannot be removed.",
            )
        cur.execute(
            """
            UPDATE public.startup_members
            SET status = 'Disabled', updated_at = NOW()
            WHERE startup_id = %s AND user_id = %s::uuid
            RETURNING id
            """,
            (startup_id, target_user_id),
        )
        updated = cur.fetchone()
        if not updated:
            raise HTTPException(status_code=404, detail="Workspace member not found.")

    write_audit_log(
        actor_user_id=actor.user.id,
        actor_role=actor.role,
        startup_id=startup_id,
        action="workspace.member_removed",
        target_type="startup_member",
        target_id=updated["id"],
        metadata={"targetUserId": str(target_user_id)},
    )
    return {"ok": True, "removedId": updated["id"]}
