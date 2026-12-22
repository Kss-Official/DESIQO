import io
from contextlib import contextmanager
from unittest.mock import patch

from docx import Document
from fastapi.testclient import TestClient

from app.api.v1.endpoints.events import _parse_document_events
from app.core.security import VerifiedJwtUser
from app.main import app
from app.services.tenancy_service import ServerAuthContext

client = TestClient(app)


def _ctx(
    startup_id: str = "DSQ-STARTUP-TEST9999",
    role: str = "startup_owner",
    user_id: str = "22222222-2222-4222-8222-222222222222",
) -> ServerAuthContext:
    return ServerAuthContext(
        user=VerifiedJwtUser(
            id=user_id, email="owner@brand.example.com", name="Brand Owner"
        ),
        role=role,
        is_platform_admin=False,
        startup_id=startup_id,
        member_role="startup_owner",
    )


def _build_pdf_bytes(lines: list[str]) -> bytes:
    """Builds a minimal valid single-page PDF containing the given text lines."""
    stream_cmds = ["BT", "/F1 12 Tf", "40 740 Td", "18 TL"]
    for idx, line in enumerate(lines):
        escaped = (
            line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        )
        if idx == 0:
            stream_cmds.append(f"({escaped}) Tj")
        else:
            stream_cmds.append(f"T* ({escaped}) Tj")
    stream_cmds.append("ET")
    stream_data = ("\n".join(stream_cmds) + "\n").encode("latin-1")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj\n",
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        (
            f"5 0 obj\n<< /Length {len(stream_data)} >>\nstream\n".encode("latin-1")
            + stream_data
            + b"endstream\nendobj\n"
        ),
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)
    xref_start = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
    pdf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    pdf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_start}\n%%EOF\n".encode(
            "latin-1"
        )
    )
    return bytes(pdf)


def _build_docx_bytes(rows: list[tuple[str, str, str]]) -> bytes:
    doc = Document()
    doc.add_paragraph("Marketing Event Calendar 2027")
    table = doc.add_table(rows=1, cols=3)
    table.rows[0].cells[0].text = "Date"
    table.rows[0].cells[1].text = "Event"
    table.rows[0].cells[2].text = "Category"
    for dt_str, title, cat in rows:
        r = table.add_row()
        r.cells[0].text = dt_str
        r.cells[1].text = title
        r.cells[2].text = cat
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_parse_pdf_event_calendar_extracts_multiple_events():
    pdf_bytes = _build_pdf_bytes(
        [
            "DESIQO Demo Event Calendar 2027",
            "2027-01-14 | Makar Sankranti Harvest Sale | Festival | 09:00 AM",
            "Jan 26, 2027 | Republic Day Brand Campaign | Campaign | 10:00 AM",
            "04 Mar 2027 | Holi Color Celebration | Festival | 11:00 AM",
            "2027-11-01 | Diwali Mega Offer Launch | Product Launch | 08:30 AM",
        ]
    )
    events = _parse_document_events(
        payload=pdf_bytes,
        filename="DESIQO_Demo_Event_Calendar_2027.pdf",
        lower_name="desiqo_demo_event_calendar_2027.pdf",
        calendar_year="2027",
        fallback_category="Campaign",
        default_description=None,
    )
    assert len(events) == 4
    assert [e["title"] for e in events] == [
        "Makar Sankranti Harvest Sale",
        "Republic Day Brand Campaign",
        "Holi Color Celebration",
        "Diwali Mega Offer Launch",
    ]
    assert events[0]["event_date"].isoformat() == "2027-01-14"
    assert events[1]["event_date"].isoformat() == "2027-01-26"
    assert events[2]["event_date"].isoformat() == "2027-03-04"
    assert events[3]["event_date"].isoformat() == "2027-11-01"


def test_parse_docx_event_calendar_extracts_table_events():
    docx_bytes = _build_docx_bytes(
        [
            ("2027-02-14", "Valentine Special Offer", "Campaign"),
            ("2027-08-15", "Independence Day Tribute", "Festival"),
        ]
    )
    events = _parse_document_events(
        payload=docx_bytes,
        filename="Brand_Calendar_2027.docx",
        lower_name="brand_calendar_2027.docx",
        calendar_year="2027",
        fallback_category="Campaign",
        default_description=None,
    )
    assert len(events) == 2
    assert events[0]["title"] == "Valentine Special Offer"
    assert events[1]["event_date"].isoformat() == "2027-08-15"


def test_dashboard_summary_filters_logo_and_calendar_out_of_latest_images():
    ctx = _ctx()

    class _FakeCursor:
        def __init__(self):
            self.last_sql = ""

        def execute(self, sql, params=None):
            self.last_sql = " ".join(str(sql).split())

        def fetchone(self):
            if "FROM public.startups" in self.last_sql:
                return {
                    "id": ctx.startup_id,
                    "name": "Acme Brand",
                    "industry": "Retail",
                    "status": "Active",
                    "subscription_plan": "Growth",
                    "billing_cycle": "monthly",
                    "onboarding_completed": True,
                    "onboarding_completed_at": None,
                    "created_at": None,
                }
            if "FROM public.desiqo_profiles" in self.last_sql:
                return None
            if "FROM public.startup_settings" in self.last_sql:
                return None
            if "FROM public.ai_generations" in self.last_sql:
                return {"total_runs": 1}
            return None

        def fetchall(self):
            if "FROM public.desiqo_media_assets" in self.last_sql:
                assert "asset_type IN ('Campaign Creative', 'Poster Art'" in self.last_sql
                # Simulate returning both a Campaign Creative image and a stray CSV/Brand Asset row
                return [
                    {
                        "id": "asset-pdf",
                        "title": "DESIQO_Demo_Event_Calendar_2027.pdf",
                        "asset_type": "Brand Asset",
                        "meta_label": "Event Calendar",
                        "event_tag": "Calendar",
                        "status": "Approved",
                        "storage_key": f"{ctx.startup_id}/cal.pdf",
                        "mime_type": "application/pdf",
                        "folder": "Event Calendars",
                        "created_at": None,
                    },
                    {
                        "id": "asset-img-1",
                        "title": "Diwali Generated Poster",
                        "asset_type": "Campaign Creative",
                        "meta_label": "AI Generated",
                        "event_tag": "Diwali",
                        "status": "Approved",
                        "storage_key": f"{ctx.startup_id}/diwali.png",
                        "mime_type": "image/png",
                        "folder": "AI Studio",
                        "created_at": None,
                    },
                ]
            if "FROM public.social_accounts" in self.last_sql:
                return [
                    {
                        "id": f"soc-{ctx.startup_id}-instagram",
                        "startup_id": ctx.startup_id,
                        "platform": "instagram",
                        "account_name": "@brand_ig",
                        "account_handle": "@brand_ig",
                        "external_account_id": None,
                        "connection_status": "connected",
                        "token_health": "healthy",
                        "followers_count": 0,
                        "published_count": 0,
                        "token_expires_at": None,
                        "last_error": None,
                        "last_synced_at": None,
                        "refresh_token_encrypted": None,
                    },
                    {
                        "id": f"soc-{ctx.startup_id}-facebook",
                        "startup_id": ctx.startup_id,
                        "platform": "facebook",
                        "account_name": "fb.com/brand",
                        "account_handle": "fb.com/brand",
                        "external_account_id": None,
                        "connection_status": "connected",
                        "token_health": "healthy",
                        "followers_count": 0,
                        "published_count": 0,
                        "token_expires_at": None,
                        "last_error": None,
                        "last_synced_at": None,
                        "refresh_token_encrypted": None,
                    },
                    {
                        "id": f"soc-{ctx.startup_id}-linkedin",
                        "startup_id": ctx.startup_id,
                        "platform": "linkedin",
                        "account_name": "linkedin.com/company/brand",
                        "account_handle": "linkedin.com/company/brand",
                        "external_account_id": None,
                        "connection_status": "connected",
                        "token_health": "healthy",
                        "followers_count": 0,
                        "published_count": 0,
                        "token_expires_at": None,
                        "last_error": None,
                        "last_synced_at": None,
                        "refresh_token_encrypted": None,
                    },
                ]
            return []

    @contextmanager
    def _fake_db_cursor(commit=False):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.api.v1.endpoints.dashboard.get_db_cursor", _fake_db_cursor), patch(
        "app.api.v1.endpoints.dashboard.presign_get_url",
        side_effect=lambda key, expires_in=3600: f"https://cdn.example.com/{key}",
    ):
        res = client.get(
            "/api/v1/dashboard/summary", headers={"Authorization": "Bearer dummy"}
        )
        assert res.status_code == 200
        body = res.json()
        assert len(body["latestImages"]) == 1
        assert body["latestImages"][0]["id"] == "asset-img-1"

        by_id = {acc["id"]: acc for acc in body["socialAccounts"]}
        assert by_id["instagram"]["connected"] is True
        assert by_id["facebook"]["connected"] is True
        assert by_id["linkedin"]["connected"] is True
        assert by_id["twitter"]["connected"] is False


def test_analytics_returns_accurate_camel_case_platform_campaign_and_series():
    ctx = _ctx()
    import datetime as dt

    today = dt.datetime.now(dt.timezone.utc).date()

    class _FakeCursor:
        def __init__(self):
            self.last_sql = ""

        def execute(self, sql, params=None):
            self.last_sql = " ".join(str(sql).split())

        def fetchone(self):
            if "FROM public.desiqo_posts" in self.last_sql and "GROUP BY" not in self.last_sql:
                return {
                    "total_posts": 3,
                    "published_posts": 2,
                    "scheduled_posts": 1,
                    "pending_posts": 0,
                    "total_views": 400,
                    "total_likes": 40,
                    "total_comments": 10,
                }
            if "FROM public.ai_generations" in self.last_sql:
                return {"total_runs": 2, "total_tokens": 1200, "total_cost_usd": 0.02}
            return None

        def fetchall(self):
            if "GROUP BY platform" in self.last_sql:
                return [
                    {
                        "platform": "instagram",
                        "total_posts": 2,
                        "published_posts": 2,
                        "views": 300,
                        "likes": 30,
                        "comments": 8,
                    },
                    {
                        "platform": "linkedin",
                        "total_posts": 1,
                        "published_posts": 0,
                        "views": 100,
                        "likes": 10,
                        "comments": 2,
                    },
                ]
            if "GROUP BY DATE(created_at)" in self.last_sql:
                return [
                    {
                        "day": today,
                        "posts_created": 3,
                        "views": 400,
                        "likes": 40,
                        "comments": 10,
                    }
                ]
            if "LIMIT 5" in self.last_sql:
                return [
                    {
                        "id": "p-top-1",
                        "title": "Diwali Collection",
                        "platform": "instagram",
                        "status": "published",
                        "campaign": "Diwali",
                        "views": 300,
                        "likes": 30,
                        "comments": 8,
                        "created_at": today,
                    }
                ]
            if "GROUP BY COALESCE(NULLIF(TRIM(campaign)" in self.last_sql:
                return [
                    {
                        "campaign": "Diwali",
                        "posts_count": 2,
                        "published_posts": 2,
                        "views": 300,
                        "likes": 30,
                        "comments": 8,
                    }
                ]
            return []

    @contextmanager
    def _fake_db_cursor(commit=False):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.api.v1.endpoints.analytics.get_db_cursor", _fake_db_cursor):
        res = client.get(
            "/api/v1/analytics?range=30d", headers={"Authorization": "Bearer dummy"}
        )
        assert res.status_code == 200
        body = res.json()
        assert body["kpis"]["totalViews"] == 400
        assert body["kpis"]["totalImpressions"] == 500
        assert body["kpis"]["totalReach"] == 290
        assert body["kpis"]["engagementRate"] == 12.5
        assert len(body["dailySeries"]) == 30
        assert body["dailySeries"][-1]["views"] == 400
        assert body["dailySeries"][-1]["interactions"] == 50
        ig = next(p for p in body["platformBreakdown"] if p["platform"] == "instagram")
        assert ig["totalPosts"] == 2
        assert ig["totalViews"] == 300
        assert ig["totalInteractions"] == 38
        assert body["topPosts"][0]["title"] == "Diwali Collection"
        assert body["topPosts"][0]["engagementRate"] == 12.67
        assert body["campaignBreakdown"][0]["campaign"] == "Diwali"
        assert body["campaignBreakdown"][0]["views"] == 300


def test_list_media_assets_deduplicates_duplicate_event_calendars():
    ctx = _ctx()

    class _FakeCursor:
        def execute(self, sql, params=None):
            pass

        def fetchall(self):
            return [
                {
                    "id": "asset-cal-newest",
                    "startup_id": ctx.startup_id,
                    "title": "DESIQO_Demo_Event_Calendar_2027.pdf",
                    "asset_type": "Brand Asset",
                    "meta_label": "Event Calendar",
                    "event_tag": "Calendar",
                    "status": "Approved",
                    "storage_key": f"{ctx.startup_id}/new-cal.pdf",
                    "mime_type": "application/pdf",
                    "size_bytes": 1024,
                    "folder": "Event Calendars",
                    "created_at": None,
                },
                {
                    "id": "asset-cal-older-dup",
                    "startup_id": ctx.startup_id,
                    "title": "DESIQO_Demo_Event_Calendar_2027.pdf",
                    "asset_type": "Brand Asset",
                    "meta_label": "Event Calendar",
                    "event_tag": "Calendar",
                    "status": "Approved",
                    "storage_key": f"{ctx.startup_id}/old-cal.pdf",
                    "mime_type": "application/pdf",
                    "size_bytes": 1024,
                    "folder": "Event Calendars",
                    "created_at": None,
                },
                {
                    "id": "asset-logo-1",
                    "startup_id": ctx.startup_id,
                    "title": "Company Logo - brand.png",
                    "asset_type": "Brand Asset",
                    "meta_label": "Brand Logo",
                    "event_tag": "Onboarding",
                    "status": "Approved",
                    "storage_key": f"{ctx.startup_id}/logo.png",
                    "mime_type": "image/png",
                    "size_bytes": 512,
                    "folder": None,
                    "created_at": None,
                },
            ]

    @contextmanager
    def _fake_db_cursor(commit=False):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.api.v1.endpoints.storage.get_db_cursor", _fake_db_cursor), patch(
        "app.api.v1.endpoints.storage.presign_get_url",
        side_effect=lambda key, expires_in=3600: f"https://cdn.example.com/{key}",
    ):
        res = client.get("/api/v1/storage/upload", headers={"Authorization": "Bearer dummy"})
        assert res.status_code == 200
        assets = res.json()["assets"]
        cal_items = [a for a in assets if a["title"] == "DESIQO_Demo_Event_Calendar_2027.pdf"]
        assert len(cal_items) == 1
        assert cal_items[0]["id"] == "asset-cal-newest"
        assert len(assets) == 2


def test_reuploading_event_calendar_replaces_existing_media_and_events():
    ctx = _ctx()
    pdf_bytes = _build_pdf_bytes(
        [
            "DESIQO Demo Event Calendar 2027",
            "2027-01-14 | Makar Sankranti | Festival | 09:00 AM",
        ]
    )
    executed_sqls: list[str] = []

    class _FakeCursor:
        def __init__(self):
            self.last_sql = ""

        def execute(self, sql, params=None):
            norm = " ".join(str(sql).split())
            self.last_sql = norm
            executed_sqls.append(norm)

        def fetchall(self):
            if "SELECT id, storage_key FROM public.desiqo_media_assets" in self.last_sql:
                return [{"id": "asset-cal-old", "storage_key": f"{ctx.startup_id}/old.pdf"}]
            return []

        def fetchone(self):
            if "INSERT INTO public.event_calendar_items" in self.last_sql:
                return {
                    "id": "evt-doc-1",
                    "startup_id": ctx.startup_id,
                    "title": "Makar Sankranti",
                    "event_date": None,
                    "month_label": "JAN",
                    "day_label": "14",
                    "time_label": "09:00 AM",
                    "category": "Festival",
                    "description": "Imported",
                    "status": "upcoming",
                    "source_file_key": f"{ctx.startup_id}/DESIQO_Demo_Event_Calendar_2027.pdf",
                    "created_at": None,
                }
            return None

    @contextmanager
    def _fake_db_cursor(commit=False):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.api.v1.endpoints.events.get_db_cursor", _fake_db_cursor), patch(
        "app.api.v1.endpoints.events.upload_object"
    ), patch(
        "app.api.v1.endpoints.events.delete_object"
    ) as mock_del_obj, patch(
        "app.api.v1.endpoints.events.presign_get_url",
        return_value="https://cdn.example.com/cal.pdf",
    ), patch("app.api.v1.endpoints.events.write_audit_log"):
        res = client.post(
            "/api/v1/events/upload",
            headers={"Authorization": "Bearer dummy"},
            files={
                "file": (
                    "DESIQO_Demo_Event_Calendar_2027.pdf",
                    pdf_bytes,
                    "application/pdf",
                )
            },
            data={"calendarYear": "2027", "calendarType": "Festival Calendar"},
        )
        assert res.status_code == 200
        assert any("DELETE FROM public.desiqo_media_assets" in s for s in executed_sqls)
        assert any("DELETE FROM public.event_calendar_items WHERE startup_id" in s and "source_file_key" in s for s in executed_sqls)
        mock_del_obj.assert_called_once_with(f"{ctx.startup_id}/old.pdf")



def test_onboarding_complete_persists_only_connected_accounts():
    ctx = _ctx()
    upserted_platforms: list[tuple[str, str]] = []
    disconnected_platforms: list[str] = []

    class _FakeCursor:
        def __init__(self):
            self.last_sql = ""

        def execute(self, sql, params=None):
            self.last_sql = " ".join(str(sql).split())
            if "INSERT INTO public.social_accounts" in self.last_sql and params:
                upserted_platforms.append((params[2], params[4]))
            elif "UPDATE public.social_accounts" in self.last_sql and params:
                disconnected_platforms.append(params[1])

        def fetchone(self):
            if "UPDATE public.startups" in self.last_sql:
                return {
                    "id": ctx.startup_id,
                    "name": "Acme Brand",
                    "industry": "Retail",
                    "status": "Active",
                    "subscription_plan": "Growth",
                    "billing_cycle": "monthly",
                    "onboarding_completed": True,
                    "onboarding_completed_at": None,
                }
            return None

        def fetchall(self):
            if "FROM public.social_accounts" in self.last_sql:
                return [
                    {
                        "id": f"soc-{ctx.startup_id}-{plat}",
                        "startup_id": ctx.startup_id,
                        "platform": plat,
                        "account_name": handle,
                        "account_handle": handle,
                        "external_account_id": None,
                        "connection_status": "connected",
                        "token_health": "healthy",
                        "followers_count": 0,
                        "published_count": 0,
                        "token_expires_at": None,
                        "last_error": None,
                        "last_synced_at": None,
                        "refresh_token_encrypted": None,
                    }
                    for plat, handle in upserted_platforms
                ]
            return []

    @contextmanager
    def _fake_db_cursor(commit=False):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.api.v1.endpoints.onboarding.get_db_cursor", _fake_db_cursor), patch(
        "app.api.v1.endpoints.onboarding.upsert_startup_profile",
        return_value={
            "id": "prof-1",
            "startup_id": ctx.startup_id,
            "owner_name": "Brand Owner",
            "company_name": "Acme Brand",
            "industry": "Retail",
            "company_email": "owner@brand.example.com",
            "brand_colors": ["#590907"],
            "preferred_platforms": ["instagram", "facebook", "linkedin"],
        },
    ), patch("app.api.v1.endpoints.onboarding.write_audit_log"):
        res = client.put(
            "/api/v1/onboarding/complete",
            headers={"Authorization": "Bearer dummy"},
            json={
                "startupId": ctx.startup_id,
                "companyName": "Acme Brand",
                "subscriptionPlan": "Growth",
                "billingCycle": "monthly",
                "connectedAccounts": {
                    "instagram": "@acme_ig",
                    "facebook": "fb.com/acme",
                    "linkedin": "linkedin.com/company/acme",
                },
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert upserted_platforms == [
            ("instagram", "@acme_ig"),
            ("facebook", "fb.com/acme"),
            ("linkedin", "linkedin.com/company/acme"),
        ]
        assert disconnected_platforms == ["twitter"]
        by_id = {acc["id"]: acc for acc in body["socialAccounts"]}
        assert by_id["instagram"]["connected"] is True
        assert by_id["facebook"]["connected"] is True
        assert by_id["linkedin"]["connected"] is True
        assert by_id["twitter"]["connected"] is False


def test_analytics_returns_accurate_camel_case_platform_campaign_and_series():
    ctx = _ctx()
    import datetime as dt

    today = dt.datetime.now(dt.timezone.utc).date()

    class _FakeCursor:
        def __init__(self):
            self.last_sql = ""

        def execute(self, sql, params=None):
            self.last_sql = " ".join(str(sql).split())

        def fetchone(self):
            if "FROM public.desiqo_posts" in self.last_sql and "GROUP BY" not in self.last_sql:
                return {
                    "total_posts": 3,
                    "published_posts": 2,
                    "scheduled_posts": 1,
                    "pending_posts": 0,
                    "total_views": 400,
                    "total_likes": 40,
                    "total_comments": 10,
                }
            if "FROM public.ai_generations" in self.last_sql:
                return {"total_runs": 2, "total_tokens": 1200, "total_cost_usd": 0.02}
            return None

        def fetchall(self):
            if "GROUP BY platform" in self.last_sql:
                return [
                    {
                        "platform": "instagram",
                        "total_posts": 2,
                        "published_posts": 2,
                        "views": 300,
                        "likes": 30,
                        "comments": 8,
                    },
                    {
                        "platform": "linkedin",
                        "total_posts": 1,
                        "published_posts": 0,
                        "views": 100,
                        "likes": 10,
                        "comments": 2,
                    },
                ]
            if "GROUP BY DATE(created_at)" in self.last_sql:
                return [
                    {
                        "day": today,
                        "posts_created": 3,
                        "views": 400,
                        "likes": 40,
                        "comments": 10,
                    }
                ]
            if "LIMIT 5" in self.last_sql:
                return [
                    {
                        "id": "p-top-1",
                        "title": "Diwali Collection",
                        "platform": "instagram",
                        "status": "published",
                        "campaign": "Diwali",
                        "views": 300,
                        "likes": 30,
                        "comments": 8,
                        "created_at": today,
                    }
                ]
            if "GROUP BY COALESCE(NULLIF(TRIM(campaign)" in self.last_sql:
                return [
                    {
                        "campaign": "Diwali",
                        "posts_count": 2,
                        "published_posts": 2,
                        "views": 300,
                        "likes": 30,
                        "comments": 8,
                    }
                ]
            return []

    @contextmanager
    def _fake_db_cursor(commit=False):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.api.v1.endpoints.analytics.get_db_cursor", _fake_db_cursor):
        res = client.get(
            "/api/v1/analytics?range=30d", headers={"Authorization": "Bearer dummy"}
        )
        assert res.status_code == 200
        body = res.json()
        assert body["kpis"]["totalViews"] == 400
        assert body["kpis"]["totalImpressions"] == 500
        assert body["kpis"]["totalReach"] == 290
        assert body["kpis"]["engagementRate"] == 12.5
        assert len(body["dailySeries"]) == 30
        assert body["dailySeries"][-1]["views"] == 400
        assert body["dailySeries"][-1]["interactions"] == 50
        ig = next(p for p in body["platformBreakdown"] if p["platform"] == "instagram")
        assert ig["totalPosts"] == 2
        assert ig["totalViews"] == 300
        assert ig["totalInteractions"] == 38
        assert body["topPosts"][0]["title"] == "Diwali Collection"
        assert body["topPosts"][0]["engagementRate"] == 12.67
        assert body["campaignBreakdown"][0]["campaign"] == "Diwali"
        assert body["campaignBreakdown"][0]["views"] == 300


def test_list_media_assets_deduplicates_duplicate_event_calendars():
    ctx = _ctx()

    class _FakeCursor:
        def execute(self, sql, params=None):
            pass

        def fetchall(self):
            return [
                {
                    "id": "asset-cal-newest",
                    "startup_id": ctx.startup_id,
                    "title": "DESIQO_Demo_Event_Calendar_2027.pdf",
                    "asset_type": "Brand Asset",
                    "meta_label": "Event Calendar",
                    "event_tag": "Calendar",
                    "status": "Approved",
                    "storage_key": f"{ctx.startup_id}/new-cal.pdf",
                    "mime_type": "application/pdf",
                    "size_bytes": 1024,
                    "folder": "Event Calendars",
                    "created_at": None,
                },
                {
                    "id": "asset-cal-older-dup",
                    "startup_id": ctx.startup_id,
                    "title": "DESIQO_Demo_Event_Calendar_2027.pdf",
                    "asset_type": "Brand Asset",
                    "meta_label": "Event Calendar",
                    "event_tag": "Calendar",
                    "status": "Approved",
                    "storage_key": f"{ctx.startup_id}/old-cal.pdf",
                    "mime_type": "application/pdf",
                    "size_bytes": 1024,
                    "folder": "Event Calendars",
                    "created_at": None,
                },
                {
                    "id": "asset-logo-1",
                    "startup_id": ctx.startup_id,
                    "title": "Company Logo - brand.png",
                    "asset_type": "Brand Asset",
                    "meta_label": "Brand Logo",
                    "event_tag": "Onboarding",
                    "status": "Approved",
                    "storage_key": f"{ctx.startup_id}/logo.png",
                    "mime_type": "image/png",
                    "size_bytes": 512,
                    "folder": None,
                    "created_at": None,
                },
            ]

    @contextmanager
    def _fake_db_cursor(commit=False):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.api.v1.endpoints.storage.get_db_cursor", _fake_db_cursor), patch(
        "app.api.v1.endpoints.storage.presign_get_url",
        side_effect=lambda key, expires_in=3600: f"https://cdn.example.com/{key}",
    ):
        res = client.get("/api/v1/storage/upload", headers={"Authorization": "Bearer dummy"})
        assert res.status_code == 200
        assets = res.json()["assets"]
        cal_items = [a for a in assets if a["title"] == "DESIQO_Demo_Event_Calendar_2027.pdf"]
        assert len(cal_items) == 1
        assert cal_items[0]["id"] == "asset-cal-newest"
        assert len(assets) == 2


def test_reuploading_event_calendar_replaces_existing_media_and_events():
    ctx = _ctx()
    pdf_bytes = _build_pdf_bytes(
        [
            "DESIQO Demo Event Calendar 2027",
            "2027-01-14 | Makar Sankranti | Festival | 09:00 AM",
        ]
    )
    executed_sqls: list[str] = []

    class _FakeCursor:
        def __init__(self):
            self.last_sql = ""

        def execute(self, sql, params=None):
            norm = " ".join(str(sql).split())
            self.last_sql = norm
            executed_sqls.append(norm)

        def fetchall(self):
            if "SELECT id, storage_key FROM public.desiqo_media_assets" in self.last_sql:
                return [{"id": "asset-cal-old", "storage_key": f"{ctx.startup_id}/old.pdf"}]
            return []

        def fetchone(self):
            if "INSERT INTO public.event_calendar_items" in self.last_sql:
                return {
                    "id": "evt-doc-1",
                    "startup_id": ctx.startup_id,
                    "title": "Makar Sankranti",
                    "event_date": None,
                    "month_label": "JAN",
                    "day_label": "14",
                    "time_label": "09:00 AM",
                    "category": "Festival",
                    "description": "Imported",
                    "status": "upcoming",
                    "source_file_key": f"{ctx.startup_id}/DESIQO_Demo_Event_Calendar_2027.pdf",
                    "created_at": None,
                }
            return None

    @contextmanager
    def _fake_db_cursor(commit=False):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.api.v1.endpoints.events.get_db_cursor", _fake_db_cursor), patch(
        "app.api.v1.endpoints.events.upload_object"
    ), patch(
        "app.api.v1.endpoints.events.delete_object"
    ) as mock_del_obj, patch(
        "app.api.v1.endpoints.events.presign_get_url",
        return_value="https://cdn.example.com/cal.pdf",
    ), patch("app.api.v1.endpoints.events.write_audit_log"):
        res = client.post(
            "/api/v1/events/upload",
            headers={"Authorization": "Bearer dummy"},
            files={
                "file": (
                    "DESIQO_Demo_Event_Calendar_2027.pdf",
                    pdf_bytes,
                    "application/pdf",
                )
            },
            data={"calendarYear": "2027", "calendarType": "Festival Calendar"},
        )
        assert res.status_code == 200
        assert any("DELETE FROM public.desiqo_media_assets" in s for s in executed_sqls)
        assert any("DELETE FROM public.event_calendar_items WHERE startup_id" in s and "source_file_key" in s for s in executed_sqls)
        mock_del_obj.assert_called_once_with(f"{ctx.startup_id}/old.pdf")


def test_mandatory_onboarding_progress_and_social_connection_gate():
    base_ctx = _ctx()
    startup_state = {
        "onboarding_completed": False,
        "subscription_plan": "Starter",
        "billing_cycle": "monthly",
        "connected_accounts": [],
    }
    ctx = base_ctx.__class__(
        user=base_ctx.user,
        role=base_ctx.role,
        is_platform_admin=base_ctx.is_platform_admin,
        startup_id=base_ctx.startup_id,
        member_role=base_ctx.member_role,
        workspaces=(
            {
                "startupId": base_ctx.startup_id,
                "name": "Acme Brand",
                "industry": "Retail",
                "status": "Active",
                "memberRole": "startup_owner",
                "isCurrent": True,
                "onboardingCompleted": False,
                "isDemo": False,
                "subscriptionPlan": "Starter",
                "billingCycle": "monthly",
            },
        ),
    )

    class _GateCursor:
        def __init__(self):
            self.last_sql = ""
            self.last_params = ()

        def execute(self, sql, params=None):
            self.last_sql = " ".join(str(sql).split())
            self.last_params = params or ()
            if "UPDATE public.startups SET subscription_plan = %s, billing_cycle = %s, updated_at = NOW()" in self.last_sql:
                startup_state["subscription_plan"] = params[0]
                startup_state["billing_cycle"] = params[1]
            elif "UPDATE public.startups SET subscription_plan = %s, billing_cycle = %s, onboarding_completed = TRUE" in self.last_sql:
                startup_state["subscription_plan"] = params[0]
                startup_state["billing_cycle"] = params[1]
                startup_state["onboarding_completed"] = True

        def fetchone(self):
            if "COUNT(*)::int AS cnt FROM public.social_accounts" in self.last_sql:
                return {"cnt": len(startup_state["connected_accounts"])}
            if "UPDATE public.startups" in self.last_sql:
                return {
                    "id": ctx.startup_id,
                    "name": "Acme Brand",
                    "industry": "Retail",
                    "status": "Active",
                    "subscription_plan": startup_state["subscription_plan"],
                    "billing_cycle": startup_state["billing_cycle"],
                    "onboarding_completed": startup_state["onboarding_completed"],
                    "onboarding_completed_at": None,
                }
            return None

        def fetchall(self):
            if "FROM public.social_accounts" in self.last_sql:
                return list(startup_state["connected_accounts"])
            return []

    @contextmanager
    def _fake_db_cursor(commit=False):
        yield _GateCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.api.v1.endpoints.onboarding.get_db_cursor", _fake_db_cursor), patch(
        "app.api.v1.endpoints.onboarding.upsert_startup_profile",
        return_value={
            "id": "prof-1",
            "startup_id": ctx.startup_id,
            "owner_name": "Brand Owner",
            "company_name": "Acme Brand",
            "industry": "Retail",
            "company_email": "owner@brand.example.com",
            "brand_colors": ["#590907"],
            "preferred_platforms": ["instagram"],
        },
    ), patch("app.api.v1.endpoints.onboarding.write_audit_log"):
        me_res = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer dummy"})
        assert me_res.status_code == 200
        assert me_res.json()["onboardingCompleted"] is False

        # Step 3 plan choice saves draft progress without completing onboarding
        prog_res = client.put(
            "/api/v1/onboarding/progress",
            headers={"Authorization": "Bearer dummy"},
            json={
                "startupId": ctx.startup_id,
                "companyName": "Acme Brand",
                "subscriptionPlan": "Growth",
                "billingCycle": "yearly",
            },
        )
        assert prog_res.status_code == 200
        assert startup_state["onboarding_completed"] is False
        assert startup_state["subscription_plan"] == "Growth"
        assert startup_state["billing_cycle"] == "yearly"

        valid_full_payload = {
            "startupId": ctx.startup_id,
            "websiteUrl": "https://acme.com",
            "companyName": "Acme Brand",
            "companyEmail": "owner@acme.com",
            "contactNumber": "+91 9876543210",
            "companyAddress": "120 MG Road, Bengaluru",
            "ownerName": "Brand Owner",
            "businessGoals": "Brand Growth",
            "subscriptionPlan": "Growth",
            "billingCycle": "yearly",
            "requireConnected": True,
        }

        # Step 4 completion requires at least 1 connected social media account
        blocked_res = client.put(
            "/api/v1/onboarding/complete",
            headers={"Authorization": "Bearer dummy"},
            json=valid_full_payload,
        )
        assert blocked_res.status_code == 400
        assert startup_state["onboarding_completed"] is False

        # After connecting Instagram via OAuth, completion succeeds and returns socialAccounts
        startup_state["connected_accounts"].append(
            {
                "id": f"soc-{ctx.startup_id}-instagram",
                "startup_id": ctx.startup_id,
                "platform": "instagram",
                "account_name": "Acme IG",
                "account_handle": "@acme_ig",
                "external_account_id": "17841400099",
                "connection_status": "connected",
                "token_health": "Active",
                "followers_count": 420,
                "published_count": 0,
                "token_expires_at": None,
                "last_error": None,
                "last_synced_at": None,
                "refresh_token_encrypted": None,
                "metadata": {"ig_user_id": "17841400099"},
            }
        )
        ok_res = client.put(
            "/api/v1/onboarding/complete",
            headers={"Authorization": "Bearer dummy"},
            json=valid_full_payload,
        )
        assert ok_res.status_code == 200
        body = ok_res.json()
        assert body["onboardingCompleted"] is True
        assert startup_state["onboarding_completed"] is True
        ig_acc = next(a for a in body["socialAccounts"] if a["id"] == "instagram")
        assert ig_acc["connected"] is True
        assert ig_acc["handle"] == "@acme_ig"


def test_onboarding_business_field_validation_rules():
    ctx = _ctx()

    class _NoopCursor:
        def execute(self, *_args, **_kwargs):
            return None

        def fetchone(self):
            return None

    @contextmanager
    def _fake_db_cursor(commit=False):
        yield _NoopCursor()

    base_valid = {
        "websiteUrl": "desiqo.com",
        "companyName": "DesiQo Labs",
        "companyEmail": "founder@desiqo.com",
        "contactNumber": "+91 9876543210",
        "companyAddress": "120 Heritage Arcade, Indiranagar #4/2",
        "ownerName": "Priya Kushwah",
        "businessGoals": "Brand Awareness",
        "subscriptionPlan": "Growth",
        "billingCycle": "monthly",
    }

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.api.v1.endpoints.onboarding.get_db_cursor", _fake_db_cursor), patch(
        "app.api.v1.endpoints.onboarding.upsert_startup_profile",
        return_value={
            "id": "prof-1",
            "startup_id": ctx.startup_id,
            "owner_name": "Priya Kushwah",
            "company_name": "DesiQo Labs",
            "industry": "Retail",
            "company_email": "founder@desiqo.com",
            "brand_colors": ["#590907"],
            "preferred_platforms": ["instagram"],
        },
    ):
        # 1. Valid payload succeeds and normalizes website URL & Indian phone
        ok = client.put(
            "/api/v1/onboarding/progress",
            headers={"Authorization": "Bearer dummy"},
            json=dict(base_valid),
        )
        assert ok.status_code == 200

        # 2. Invalid website URL
        bad_url = client.put(
            "/api/v1/onboarding/progress",
            headers={"Authorization": "Bearer dummy"},
            json={**base_valid, "websiteUrl": "not-a-valid-url"},
        )
        assert bad_url.status_code == 422

        # 3. Company Name rejects numbers, symbols, and >100 chars
        for invalid_co in ("DesiQo 123", "DesiQo@Labs", "A" * 101):
            bad_co = client.put(
                "/api/v1/onboarding/progress",
                headers={"Authorization": "Bearer dummy"},
                json={**base_valid, "companyName": invalid_co},
            )
            assert bad_co.status_code == 422

        # 4. Email rejects trailing chars/numbers after .com
        for invalid_email in ("user@company.com123", "user@company.comabc", "bad-email"):
            bad_em = client.put(
                "/api/v1/onboarding/progress",
                headers={"Authorization": "Bearer dummy"},
                json={**base_valid, "companyEmail": invalid_email},
            )
            assert bad_em.status_code == 422

        # 5. Contact Number requires exact 10-digit Indian mobile starting 6-9
        for invalid_phone in ("1234567890", "987654321", "98765432101", "98765abcde"):
            bad_ph = client.put(
                "/api/v1/onboarding/progress",
                headers={"Authorization": "Bearer dummy"},
                json={**base_valid, "contactNumber": invalid_phone},
            )
            assert bad_ph.status_code == 422

        # 6. Company Address rejects >100 chars and unsupported special chars
        for invalid_addr in ("Addr " * 25, "120 Street ^~"):
            bad_ad = client.put(
                "/api/v1/onboarding/progress",
                headers={"Authorization": "Bearer dummy"},
                json={**base_valid, "companyAddress": invalid_addr},
            )
            assert bad_ad.status_code == 422

        # 7. Founder/Owner Name rejects digits/symbols and >25 chars
        for invalid_owner in ("Priya1", "Priya!", "A" * 26):
            bad_ow = client.put(
                "/api/v1/onboarding/progress",
                headers={"Authorization": "Bearer dummy"},
                json={**base_valid, "ownerName": invalid_owner},
            )
            assert bad_ow.status_code == 422

        # 8. Business Goals rejects digits/symbols and >25 chars
        for invalid_goals in ("Grow 10x", "Grow & Scale", "G" * 26):
            bad_gl = client.put(
                "/api/v1/onboarding/progress",
                headers={"Authorization": "Bearer dummy"},
                json={**base_valid, "businessGoals": invalid_goals},
            )
            assert bad_gl.status_code == 422

