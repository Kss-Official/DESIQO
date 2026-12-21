"""Asset Generation Planner: decides single composite vs. multi-layer assets per template."""
from pydantic import BaseModel, Field


class AssetPlanItem(BaseModel):
    layer_id: str
    category: str
    strategy: str
    prompt: str


class AssetGenerationPlan(BaseModel):
    mode: str
    items: list[AssetPlanItem] = Field(default_factory=list)


def build_asset_plan(template_name: str, design_brief: dict) -> AssetGenerationPlan:
    """Select whether to generate one composite scene or separate subject/prop layers."""
    if template_name in ("corporate_achievement", "corporate_festival_campaign"):
        primary = design_brief.get("primary_subject") or design_brief.get("main_visual_subject") or "event hero subject"
        env = design_brief.get("environment") or "scenic corporate sunrise landscape"
        fg = design_brief.get("foreground_elements") or "contextual objects flanking lower corners"
        return AssetGenerationPlan(
            mode="composite_background_plus_optional_overlays",
            items=[
                AssetPlanItem(
                    layer_id="background_environment",
                    category="composite_hero_scene",
                    strategy="flux_text_to_image",
                    prompt=design_brief.get("image_prompt")
                    or f"{primary} in the upper-center against {env}, {fg} at the lower sides, bright sky in top-left and top-right corners, soft clean fade at the bottom half, no text, no logos.",
                )
            ],
        )

    return AssetGenerationPlan(
        mode="composite_sanctuary_plus_optional_props",
        items=[
            AssetPlanItem(
                layer_id="background_environment",
                category="devotional_sanctuary",
                strategy="flux_text_to_image",
                prompt=design_brief.get("image_prompt") or "",
            )
        ],
    )

