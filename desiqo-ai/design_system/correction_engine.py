"""Phase 6: Targeted Correction Engine for Reference Similarity."""
from pathlib import Path
from typing import Callable

from design_system.reference_intel import ReferenceDesignProfile
from design_system.similarity_eval import SimilarityReport, evaluate_reference_similarity
from pipeline_lib.imaging import render_poster


def run_targeted_corrections(
    *,
    bg_path: Path,
    profile: ReferenceDesignProfile,
    headline: str,
    subtext: str,
    company_name: str,
    logo_path: Path | None,
    out_path: Path,
    eyebrow: str = "",
    ribbon_label: str = "",
    brand_contact: dict | None = None,
    base_dir: Path | None = None,
    max_iterations: int = 3,
    use_vision: bool = False,
    regenerate_bg_fn: Callable[[list[str]], Path] | None = None,
) -> dict:
    """Iteratively apply targeted component corrections until >=90% similarity or max_iterations."""
    overrides: dict = {"scrim_alpha_boost": 0}
    history: list[dict] = []

    best_score = -1.0
    best_report: SimilarityReport | None = None
    best_meta: dict = {}
    current_bg = bg_path

    for iteration in range(max_iterations + 1):
        meta = render_poster(
            bg_path=current_bg,
            headline=headline,
            subtext=subtext,
            company_name=company_name,
            logo_path=logo_path,
            out_path=out_path,
            design_brief={"ribbon_label": ribbon_label},
            eyebrow=eyebrow,
            brand_contact=brand_contact,
            reference_profile=profile,
            base_dir=base_dir,
            render_overrides=overrides,
        )
        report = evaluate_reference_similarity(
            poster_path=out_path,
            render_meta=meta,
            profile=profile,
            base_dir=base_dir,
            use_vision=use_vision,
        )
        history.append({
            "iteration": iteration,
            "overall_similarity_pct": report.overall_similarity_pct,
            "meets_target_90": report.meets_target_90,
            "corrections_applied": dict(overrides),
            "recommended_corrections": report.recommended_corrections,
        })

        if report.overall_similarity_pct >= best_score:
            best_score = report.overall_similarity_pct
            best_report = report
            best_meta = meta

        if report.meets_target_90 or iteration == max_iterations:
            break

        # Apply targeted fixes only for flagged issues
        changed = False
        if "BOOST_NEGATIVE_SPACE_SCRIM" in report.recommended_corrections or (
            report.dimension_scores["image_composition"].score_pct < 85.0
        ):
            new_boost = min(110, int(overrides.get("scrim_alpha_boost", 0)) + 45)
            if new_boost != overrides.get("scrim_alpha_boost"):
                overrides["scrim_alpha_boost"] = new_boost
                changed = True

        if (
            not changed
            and regenerate_bg_fn is not None
            and report.dimension_scores["image_composition"].score_pct < 65.0
        ):
            current_bg = regenerate_bg_fn(report.recommended_corrections)
            changed = True

        if not changed:
            break

    return {
        "best_poster_path": str(out_path),
        "best_report": best_report.model_dump(mode="json") if best_report else None,
        "best_meta": best_meta,
        "iterations_run": len(history),
        "history": history,
        "human_review_required": True,
    }

