"""DESIQO local pipeline CLI with per-step configured models and manual approval."""
import argparse
from pathlib import Path
import sys

from dotenv import load_dotenv

from app.ai import client
from pipeline_lib.ai_steps import (
    PrivacyError,
    run_content_step,
    run_design_brief_step,
    run_quality_step,
    run_research_step,
)
from pipeline_lib.calendar_csv import load_calendar, upcoming_events
from pipeline_lib.imaging import (
    SUPPORTED_EXTENSIONS,
    find_logo,
    generate_images_for_event,
    render_poster,
)
from pipeline_lib.jobs import (
    approve_job,
    is_approval_valid,
    load_brand_config,
    load_job,
    load_models_config,
    reject_job,
    save_job,
)

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

IMAGE_PROVIDER_LABELS = {
    "flux": "Hugging Face",
    "cloudflare": "Cloudflare Workers AI",
    "gemini": "Google Gemini",
}


def _log_stage(
    step: str,
    title: str,
    responsibility: str,
    *,
    provider: str | None = None,
    model: str | None = None,
    technology: str | None = None,
) -> None:
    print(f"\n[{step}] {title}")
    if provider:
        print(f"Provider: {provider}")
    if model:
        print(f"Model: {model}")
    if technology:
        print(f"Technology: {technology}")
    print(f"Responsibility: {responsibility}")


def cmd_upcoming(args, base_dir: Path = BASE_DIR) -> int:
    events, rejected = load_calendar(base_dir / "calendar" / "events.csv")
    if rejected:
        print("Rejected calendar rows:")
        for msg in rejected:
            print("  -", msg)
        print()

    items = upcoming_events(events, days=args.days)
    if not items:
        print(f"No calendar events in the next {args.days} day(s).")
        return 0

    print(f"Upcoming events (next {args.days} day(s)):")
    for ev in items:
        print(f"  {ev.date.isoformat()}  {ev.id:<22}  {ev.name} [{ev.region}]")
    return 0


def cmd_run(args, base_dir: Path = BASE_DIR) -> int:
    events, rejected = load_calendar(base_dir / "calendar" / "events.csv")
    if rejected:
        print("Rejected calendar rows:")
        for msg in rejected:
            print("  -", msg)

    event = next((e for e in events if e.id == args.event_id), None)
    if event is None:
        print(f"Event '{args.event_id}' not found in valid calendar rows.")
        return 1

    models_cfg = load_models_config(base_dir)
    models = models_cfg["models"]
    brand_cfg = load_brand_config(base_dir)

    job = load_job(base_dir, event.id) or {
        "event": event.id,
        "calendar_date": event.date.isoformat(),
        "state": "NEW",
    }

    if job.get("state") == "APPROVED":
        print(f"Job '{event.id}' is already APPROVED; skipping to protect approved assets.")
        return 0

    try:
        if "research" not in job:
            _log_stage(
                "1/6",
                "RESEARCH",
                "Verify calendar date and extract sourced facts",
                provider="Google Gemini",
                model=models["research"],
            )
            job["research"] = run_research_step(event, models["research"])
            save_job(base_dir, event.id, job)
        if not job["research"].get("content_required", True):
            job["state"] = "STOPPED_NO_CONTENT"
            save_job(base_dir, event.id, job)
            print("Research says no post is needed.")
            return 0

        if "content" not in job:
            _log_stage(
                "2/6",
                "CONTENT GENERATION",
                "Draft poster headline, subtext, and platform captions",
                provider="Google Gemini",
                model=models["content"],
            )
            job["content"] = run_content_step(
                event, job["research"], brand_cfg, models["content"]
            )
            save_job(base_dir, event.id, job)

        if "design_brief" not in job:
            _log_stage(
                "3/6",
                "DESIGN BRIEF",
                "Create visual concept and background image prompt",
                provider="Google Gemini",
                model=models["design_brief"],
            )
            brief, refs_used, notice = run_design_brief_step(
                base_dir,
                event,
                job["research"],
                job["content"],
                brand_cfg,
                models["design_brief"],
            )
            job["design_brief"] = brief
            job["image_prompt"] = brief["image_prompt"]
            job["references_used"] = refs_used
            print("Note:", notice)
            save_job(base_dir, event.id, job)

        images_dir = base_dir / "jobs" / event.id / "images"
        images_dir.mkdir(parents=True, exist_ok=True)
        existing_images = sorted(
            p
            for p in images_dir.iterdir()
            if p.is_file() and p.suffix.lower() in SUPPORTED_EXTENSIONS
        )
        generate_all = bool(models_cfg.get("image_generation", {}).get("generate_all_enabled", False))
        if not existing_images or generate_all:
            active_routes = [
                r for r in models_cfg.get("image_routes", []) if r.get("enabled", False)
            ]
            first_route = active_routes[0] if active_routes else {}
            _log_stage(
                "4/6",
                "IMAGE GENERATION",
                "Generate background image with no text or logos",
                provider=IMAGE_PROVIDER_LABELS.get(
                    first_route.get("name", ""), first_route.get("name", "Configured")
                )
                if first_route
                else "None",
                model=first_route.get("target") if first_route else "None",
            )

            def _record_and_save(rec: dict) -> None:
                job.setdefault("image_generation", []).append(rec)
                save_job(base_dir, event.id, job)

            existing_images, img_records = generate_images_for_event(
                base_dir,
                event.id,
                job["design_brief"]["image_prompt"],
                models_cfg,
                on_record=_record_and_save,
            )
            for rec in img_records:
                prov_label = IMAGE_PROVIDER_LABELS.get(rec["provider"], rec["provider"])
                if rec["result"] == "failed":
                    print(f"Provider {prov_label} ({rec['model']}) failed: {rec['error']}")
                elif rec["result"] == "success":
                    print(
                        f"Output: {rec['output_path']} ({prov_label}, {rec['model']}, {rec['duration_seconds']}s)"
                    )
                elif rec["result"] == "skipped":
                    print(f"Skipped existing: {rec['output_path']} ({prov_label}, {rec['model']})")

        known_auto = {
            rec.get("output_path")
            for rec in job.get("image_generation", [])
            if rec.get("source") == "automated" and rec.get("output_path")
        }
        manual_files = [
            str(p.relative_to(base_dir))
            for p in existing_images
            if str(p.relative_to(base_dir)) not in known_auto
        ]
        if manual_files:
            job["manual_images"] = manual_files

        if not existing_images:
            job["state"] = "IMAGE_GENERATION_FAILED"
            save_job(base_dir, event.id, job)
            print("\nAll automated image providers failed. Job saved for resume.")
            print("Manual fallback prompt:")
            print(job["design_brief"]["image_prompt"])
            print(f"Place images in jobs\\{event.id}\\images\\ and re-run: python pipeline.py run {event.id}")
            return 1

        _log_stage(
            "5/6",
            "POSTER RENDERING",
            "Composite headline, subtext, footer, and logo at 1080x1080",
            technology="Pillow (deterministic code rendering)",
        )
        logo_path = find_logo(base_dir)
        posters = job.get("posters", {})
        render_metas = job.get("render_meta", {})
        eyebrow = (job.get("design_brief") or {}).get("eyebrow_text") or job.get("research", {}).get("event_type")
        for img_path in existing_images:
            rel_in = str(img_path.relative_to(base_dir))
            target = base_dir / "jobs" / event.id / f"poster_{img_path.stem}.png"
            if not target.exists():
                meta = render_poster(
                    img_path,
                    job["content"]["poster_headline"],
                    job["content"]["poster_subtext"],
                    brand_cfg["company_name"],
                    logo_path,
                    target,
                    design_brief=job.get("design_brief"),
                    eyebrow=eyebrow,
                    brand_contact=brand_cfg.get("contact"),
                )
                render_metas[img_path.stem] = meta
            rel_out = str(target.relative_to(base_dir))
            print(f"Input: {rel_in} -> Output: {rel_out}")
            posters[img_path.stem] = rel_out
        job["posters"] = posters
        if render_metas:
            job["render_meta"] = render_metas
        save_job(base_dir, event.id, job)

        if "design_critic" not in job and posters:
            from pipeline_lib.critic import evaluate_poster_deterministic

            critic_results = {}
            for stem, rel_poster in posters.items():
                p_path = base_dir / rel_poster
                if p_path.is_file():
                    meta = render_metas.get(stem, {})
                    critic_results[stem] = evaluate_poster_deterministic(
                        p_path, meta, job.get("design_brief")
                    )
            if critic_results:
                job["design_critic"] = critic_results
                save_job(base_dir, event.id, job)

        if "quality" not in job:
            _log_stage(
                "6/6",
                "QUALITY REVIEW",
                "Check draft text against verified facts and brand rules",
                provider="Google Gemini",
                model=models["quality"],
            )
            job["quality"] = run_quality_step(
                event,
                job["research"],
                job["content"],
                job["design_brief"],
                brand_cfg,
                models["quality"],
            )
        job["state"] = "AWAITING_APPROVAL"
        save_job(base_dir, event.id, job)
        print(f"\nReady for your decision. Run: python pipeline.py status {event.id}")
        return 0

    except client.QuotaExhausted as exc:
        job["state"] = "PAUSED_QUOTA"
        job["last_error"] = str(exc)
        save_job(base_dir, event.id, job)
        print(f"Quota reached; progress saved. Error: {exc}")
        return 2
    except PrivacyError as exc:
        print(f"Blocked by privacy screen: {exc}")
        return 3
    except client.AIError as exc:
        job["last_error"] = str(exc)
        save_job(base_dir, event.id, job)
        print(f"AI call failed; progress saved. Error: {exc}")
        return 4


def cmd_approve(args, base_dir: Path = BASE_DIR) -> int:
    job = approve_job(base_dir, args.event_id)
    print(f"Approved {args.event_id} (hash: {job['approval']['hash']}). Nothing is published.")
    return 0


def cmd_reject(args, base_dir: Path = BASE_DIR) -> int:
    from app.orchestrator.agentic import reject_campaign, run_agentic_campaign

    reject_campaign(args.event_id, args.reason, base_dir)
    print(f"Rejected {args.event_id}: {args.reason}")
    if getattr(args, "revise", False):
        job = run_agentic_campaign(args.event_id, base_dir, revision_feedback=args.reason)
        print(f"Regenerated {args.event_id}: state={job.get('state')}, version={job.get('current_version_id')}, revisions={job.get('revision_count', 0)}")
    return 0


def cmd_status(args, base_dir: Path = BASE_DIR) -> int:
    job = load_job(base_dir, args.event_id)
    if not job:
        print(f"No job found for '{args.event_id}'.")
        return 1
    print(f"Event: {job['event']}  State: {job['state']}  Revisions: {job.get('revision_count', 0)}")
    for step in ("research", "content", "quality"):
        if step in job:
            notes = job[step].get("warnings", job[step].get("issues", []))
            print(f"  {step}: {job[step].get('status')}")
            for note in notes:
                print(f"    - {note}")
    if "approval" in job:
        valid = is_approval_valid(base_dir, job)
        print(f"  approval: {'VALID' if valid else 'VOID (content or poster changed)'}")
    return 0


def cmd_agentic(args, base_dir: Path = BASE_DIR) -> int:
    from app.orchestrator.agentic import run_agentic_campaign

    job = run_agentic_campaign(
        args.event_id,
        base_dir,
        max_revisions=args.max_revisions,
        use_vision_critic=not args.no_vision,
        revision_feedback=args.feedback or "",
    )
    print(f"Agentic run finished for {args.event_id}: state={job.get('state')}, revisions={job.get('revision_count', 0)}")
    return 0


def cmd_publish(args, base_dir: Path = BASE_DIR) -> int:
    from app.publishing.scheduler import process_due_posts, schedule_campaign_posts

    platforms = [p.strip().upper() for p in args.platforms.split(",") if p.strip()]
    schedule_campaign_posts(event_id=args.event_id, platforms=platforms, base_dir=base_dir)
    results = process_due_posts(base_dir, dry_run=args.dry_run)
    for r in results:
        print(f"  {r['platform']}: {r['status']} ({r.get('external_post_id') or r.get('error')})")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="DESIQO local poster pipeline")
    sub = parser.add_subparsers(dest="command", required=True)

    p_up = sub.add_parser("upcoming", help="List calendar events in the next N days")
    p_up.add_argument("--days", type=int, default=30)

    p_run = sub.add_parser("run", help="Run pipeline steps for an event")
    p_run.add_argument("event_id")

    p_ag = sub.add_parser("agentic", help="Run AI-driven agentic campaign loop with auto-revision")
    p_ag.add_argument("event_id")
    p_ag.add_argument("--max-revisions", type=int, default=None)
    p_ag.add_argument("--no-vision", action="store_true")
    p_ag.add_argument("--feedback", default="")

    p_pub = sub.add_parser("publish", help="Schedule and publish an approved campaign")
    p_pub.add_argument("event_id")
    p_pub.add_argument("--platforms", default="LINKEDIN,INSTAGRAM")
    p_pub.add_argument("--dry-run", action="store_true")

    p_app = sub.add_parser("approve", help="Approve exact content + poster hash")
    p_app.add_argument("event_id")

    p_rej = sub.add_parser("reject", help="Reject with reason (use --revise to auto-regenerate)")
    p_rej.add_argument("event_id")
    p_rej.add_argument("reason")
    p_rej.add_argument("--revise", action="store_true", help="Automatically regenerate a higher version")

    p_st = sub.add_parser("status", help="Show job status")
    p_st.add_argument("event_id")

    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    dispatch = {
        "upcoming": cmd_upcoming,
        "run": cmd_run,
        "agentic": cmd_agentic,
        "publish": cmd_publish,
        "approve": cmd_approve,
        "reject": cmd_reject,
        "status": cmd_status,
    }
    return dispatch[args.command](args)


if __name__ == "__main__":
    sys.exit(main())

