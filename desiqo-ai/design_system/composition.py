"""DESIQO V2 Composition Planner: normalized (0..1) layers, protected regions, and master templates."""
from typing import Literal

from pydantic import BaseModel, Field, model_validator

LayerType = Literal[
    "background",
    "main_subject",
    "secondary_subject",
    "supporting_imagery",
    "foreground_object",
    "decorative_illustration",
    "decorative",
    "border",
    "logo",
    "headline",
    "supporting_text",
    "typography",
    "icons",
    "footer",
    "brand",
]

BlendMode = Literal["normal", "multiply", "screen", "overlay"]
CropMode = Literal["fit", "contain", "fill"]


class NormalizedBox(BaseModel):
    """Normalized bounding box in [0.0, 1.0] relative to canvas width/height."""

    x1: float = Field(ge=0.0, le=1.0)
    y1: float = Field(ge=0.0, le=1.0)
    x2: float = Field(ge=0.0, le=1.0)
    y2: float = Field(ge=0.0, le=1.0)

    @model_validator(mode="after")
    def _check_order(self) -> "NormalizedBox":
        if self.x2 <= self.x1 or self.y2 <= self.y1:
            raise ValueError(f"Invalid box coordinates: ({self.x1}, {self.y1}, {self.x2}, {self.y2})")
        return self

    def to_pixels(self, width: int, height: int) -> tuple[int, int, int, int]:
        return (
            round(self.x1 * width),
            round(self.y1 * height),
            round(self.x2 * width),
            round(self.y2 * height),
        )

    def overlaps(self, other: "NormalizedBox") -> bool:
        return not (
            self.x2 <= other.x1
            or other.x2 <= self.x1
            or self.y2 <= other.y1
            or other.y2 <= self.y1
        )


class LayerSpec(BaseModel):
    layer_id: str = ""
    name: str = ""
    layer_type: LayerType | None = None
    role: LayerType | None = None
    asset_reference: str | None = None
    x: float | None = Field(default=None, ge=0.0, le=1.0)
    y: float | None = Field(default=None, ge=0.0, le=1.0)
    width: float | None = Field(default=None, gt=0.0, le=1.0)
    height: float | None = Field(default=None, gt=0.0, le=1.0)
    box: NormalizedBox | None = None
    z_index: int | None = Field(default=None, ge=0)
    z_order: int | None = Field(default=None, ge=0)
    opacity: float = Field(default=1.0, ge=0.0, le=1.0)
    scale: float = Field(default=1.0, gt=0.0, le=3.0)
    rotation: float = Field(default=0.0, ge=-360.0, le=360.0)
    blend_mode: BlendMode = "normal"
    mask_reference: str | None = None
    crop_mode: CropMode = "fit"
    protected_region: bool = False
    optional: bool = False
    locked: bool = False
    allow_overlap_with: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _sync_fields(self) -> "LayerSpec":
        if not self.layer_id and self.name:
            self.layer_id = self.name
        if not self.name and self.layer_id:
            self.name = self.layer_id
        if not self.layer_id:
            raise ValueError("LayerSpec requires layer_id or name.")

        if self.layer_type is None and self.role is not None:
            self.layer_type = self.role
        if self.role is None and self.layer_type is not None:
            self.role = self.layer_type
        if self.layer_type is None:
            raise ValueError(f"Layer '{self.layer_id}' requires layer_type or role.")

        if self.z_index is None and self.z_order is not None:
            self.z_index = self.z_order
        if self.z_order is None and self.z_index is not None:
            self.z_order = self.z_index
        if self.z_index is None:
            self.z_index = 0
            self.z_order = 0

        if self.box is None:
            if None in (self.x, self.y, self.width, self.height):
                raise ValueError(f"Layer '{self.layer_id}' requires box or x/y/width/height.")
            self.box = NormalizedBox(
                x1=self.x,
                y1=self.y,
                x2=min(1.0, round(self.x + self.width, 6)),
                y2=min(1.0, round(self.y + self.height, 6)),
            )
        else:
            self.x = self.box.x1
            self.y = self.box.y1
            self.width = round(self.box.x2 - self.box.x1, 6)
            self.height = round(self.box.y2 - self.box.y1, 6)
        return self


class CompositionSpec(BaseModel):
    template_name: str
    canvas_width: int = Field(default=1080, ge=256)
    canvas_height: int = Field(default=1080, ge=256)
    aspect_ratio: str = "1:1"
    background_treatment: str = ""
    border_inset: float = Field(default=0.015, ge=0.0, le=0.1)
    layers: list[LayerSpec]

    def get_layer(self, layer_id: str) -> LayerSpec | None:
        return next(
            (layer for layer in self.layers if layer.layer_id == layer_id or layer.name == layer_id),
            None,
        )


def validate_composition(spec: CompositionSpec) -> list[str]:
    """Validate layer z-ordering, uniqueness, and protected-region non-overlap constraints."""
    errors: list[str] = []
    if not spec.layers:
        return ["Composition has no layers."]

    ids = [layer.layer_id for layer in spec.layers]
    if len(ids) != len(set(ids)):
        errors.append("Duplicate layer_id values in composition.")

    z_vals = [int(layer.z_index or 0) for layer in spec.layers]
    if z_vals != sorted(z_vals) or len(z_vals) != len(set(z_vals)):
        errors.append("Layer z_index values must be strictly increasing and unique.")

    # Check protected_region collisions between text/brand layers and protected subject layers
    protected_subjects = [
        l for l in spec.layers if l.protected_region and l.layer_type in ("main_subject", "secondary_subject")
    ]
    text_brand_layers = [
        l for l in spec.layers if l.layer_type in ("headline", "supporting_text", "typography", "logo", "footer", "icons")
    ]
    for tb in text_brand_layers:
        for subj in protected_subjects:
            if subj.layer_id in tb.allow_overlap_with or tb.layer_id in subj.allow_overlap_with:
                continue
            if tb.box.overlaps(subj.box):
                errors.append(f"Protected overlap between '{tb.layer_id}' and '{subj.layer_id}'.")

    # Legacy named protected pairs
    for a_name, b_name in (
        ("headline_region", "main_subject"),
        ("headline_region", "secondary_subject"),
        ("supporting_text_region", "main_subject"),
        ("supporting_text_region", "secondary_subject"),
        ("logo_region", "headline_region"),
        ("footer_region", "headline_region"),
        ("footer_region", "supporting_text_region"),
    ):
        la = spec.get_layer(a_name)
        lb = spec.get_layer(b_name)
        if la and lb and b_name not in la.allow_overlap_with and a_name not in lb.allow_overlap_with:
            if la.box.overlaps(lb.box):
                errors.append(f"Protected overlap between '{a_name}' and '{b_name}'.")

    return errors


def _aspect_label(w: int, h: int) -> str:
    if (w, h) == (1080, 1080):
        return "1:1"
    if (w, h) == (1080, 1350):
        return "4:5"
    if (w, h) == (1080, 1920):
        return "9:16"
    return f"{w}:{h}"


def build_corporate_achievement(width: int = 1080, height: int = 1080) -> CompositionSpec:
    """Master template modeled on the Engineer's Day corporate campaign reference."""
    return CompositionSpec(
        template_name="corporate_achievement",
        canvas_width=width,
        canvas_height=height,
        aspect_ratio=_aspect_label(width, height),
        background_treatment="Scenic contextual environment in upper 58% blending via soft white editorial cloud fade into clean white lower canvas.",
        border_inset=0.0,
        layers=[
            LayerSpec(layer_id="background_environment", layer_type="background", x=0.0, y=0.0, width=1.0, height=0.72, z_index=0),
            LayerSpec(layer_id="main_subject", layer_type="main_subject", x=0.28, y=0.16, width=0.44, height=0.36, z_index=1, protected_region=True),
            LayerSpec(layer_id="supporting_left", layer_type="supporting_imagery", x=0.0, y=0.42, width=0.25, height=0.22, z_index=2, optional=True),
            LayerSpec(layer_id="supporting_right", layer_type="supporting_imagery", x=0.76, y=0.44, width=0.24, height=0.22, z_index=3, optional=True),
            LayerSpec(layer_id="foreground_foliage", layer_type="foreground_object", x=0.0, y=0.58, width=0.20, height=0.20, z_index=4, optional=True),
            LayerSpec(layer_id="logo_region", layer_type="logo", x=0.03, y=0.02, width=0.46, height=0.12, z_index=5, locked=True),
            LayerSpec(layer_id="quote_region", layer_type="supporting_text", x=0.68, y=0.03, width=0.29, height=0.115, z_index=6, optional=True),
            LayerSpec(layer_id="headline_region", layer_type="headline", x=0.12, y=0.53, width=0.76, height=0.18, z_index=7),
            LayerSpec(layer_id="supporting_text_region", layer_type="supporting_text", x=0.16, y=0.72, width=0.68, height=0.12, z_index=8),
            LayerSpec(layer_id="icons_row", layer_type="icons", x=0.03, y=0.85, width=0.94, height=0.08, z_index=9, optional=True),
            LayerSpec(layer_id="footer_region", layer_type="footer", x=0.0, y=0.935, width=1.0, height=0.065, z_index=10, locked=True),
        ],
    )


def build_corporate_festival_campaign(width: int = 1080, height: int = 1080) -> CompositionSpec:
    """Rich layered corporate festival campaign template with service icon strip and footer."""
    spec = build_corporate_achievement(width=width, height=height)
    return spec.model_copy(update={"template_name": "corporate_festival_campaign"})


def build_chhath_editorial_master(width: int = 1080, height: int = 1080) -> CompositionSpec:
    """Primary devotional editorial master derived from the approved Chhath Puja reference."""
    return CompositionSpec(
        template_name="chhath_editorial_master",
        canvas_width=width,
        canvas_height=height,
        aspect_ratio=_aspect_label(width, height),
        background_treatment="Warm sunlit peach/cream sanctuary backdrop (#F7E3D4 to #EDCDB8) with soft radial glow behind central typography.",
        border_inset=0.015,
        layers=[
            LayerSpec(layer_id="background_environment", layer_type="background", x=0.0, y=0.0, width=1.0, height=1.0, z_index=0),
            LayerSpec(layer_id="main_subject", layer_type="main_subject", x=0.0, y=0.22, width=0.24, height=0.68, z_index=1, protected_region=True),
            LayerSpec(layer_id="secondary_subject", layer_type="secondary_subject", x=0.76, y=0.28, width=0.24, height=0.48, z_index=2, protected_region=True),
            LayerSpec(layer_id="foreground_offerings", layer_type="foreground_object", x=0.20, y=0.66, width=0.76, height=0.27, z_index=3, optional=True),
            LayerSpec(layer_id="decorative_foliage_left", layer_type="decorative_illustration", x=0.0, y=0.0, width=0.32, height=0.20, z_index=4, optional=True),
            LayerSpec(layer_id="decorative_garland_right", layer_type="decorative_illustration", x=0.74, y=0.0, width=0.26, height=0.23, z_index=5, optional=True),
            LayerSpec(layer_id="decorative_corners_and_border", layer_type="border", x=0.015, y=0.015, width=0.97, height=0.925, z_index=6, allow_overlap_with=["background_environment", "main_subject", "secondary_subject", "foreground_offerings"]),
            LayerSpec(layer_id="headline_region", layer_type="headline", x=0.24, y=0.175, width=0.52, height=0.22, z_index=7),
            LayerSpec(layer_id="supporting_text_region", layer_type="supporting_text", x=0.26, y=0.41, width=0.48, height=0.14, z_index=8),
            LayerSpec(layer_id="logo_region", layer_type="logo", x=0.31, y=0.018, width=0.38, height=0.132, z_index=9, locked=True),
            LayerSpec(layer_id="footer_region", layer_type="footer", x=0.0, y=0.946, width=1.0, height=0.054, z_index=10, locked=True),
        ],
    )


def build_devotional_editorial(width: int = 1080, height: int = 1080) -> CompositionSpec:
    spec = build_chhath_editorial_master(width=width, height=height)
    return spec.model_copy(update={"template_name": "devotional_editorial"})


def build_festival_greeting(width: int = 1080, height: int = 1080) -> CompositionSpec:
    spec = build_chhath_editorial_master(width=width, height=height)
    return spec.model_copy(update={"template_name": "festival_greeting"})


def build_devotional_poster(width: int = 1080, height: int = 1080) -> CompositionSpec:
    spec = build_chhath_editorial_master(width=width, height=height)
    return spec.model_copy(update={"template_name": "devotional_poster"})


def build_corporate_announcement(width: int = 1080, height: int = 1080) -> CompositionSpec:
    spec = build_corporate_achievement(width=width, height=height)
    filtered = [l for l in spec.layers if l.layer_id != "icons_row"]
    return spec.model_copy(update={"template_name": "corporate_announcement", "layers": filtered})


def build_ganesh_asymmetric_master(width: int = 1080, height: int = 1080) -> CompositionSpec:
    """Secondary documented master template (upper-left text, lower-right subject)."""
    return CompositionSpec(
        template_name="ganesh_asymmetric_master",
        canvas_width=width,
        canvas_height=height,
        aspect_ratio=_aspect_label(width, height),
        background_treatment="Sunlit cream architectural wall with lower-right focal subject.",
        border_inset=0.015,
        layers=[
            LayerSpec(layer_id="background_environment", layer_type="background", x=0.0, y=0.0, width=1.0, height=1.0, z_index=0),
            LayerSpec(layer_id="main_subject", layer_type="main_subject", x=0.56, y=0.34, width=0.42, height=0.58, z_index=1, protected_region=True),
            LayerSpec(layer_id="logo_region", layer_type="logo", x=0.03, y=0.025, width=0.27, height=0.115, z_index=2, locked=True),
            LayerSpec(layer_id="headline_region", layer_type="headline", x=0.05, y=0.17, width=0.50, height=0.21, z_index=3),
            LayerSpec(layer_id="supporting_text_region", layer_type="supporting_text", x=0.05, y=0.39, width=0.50, height=0.16, z_index=4),
            LayerSpec(layer_id="footer_region", layer_type="footer", x=0.0, y=0.95, width=1.0, height=0.05, z_index=5, locked=True),
        ],
    )


TEMPLATE_BUILDERS = {
    "corporate_achievement": build_corporate_achievement,
    "corporate_festival_campaign": build_corporate_festival_campaign,
    "corporate_announcement": build_corporate_announcement,
    "festival_greeting": build_festival_greeting,
    "devotional_poster": build_devotional_poster,
    "chhath_editorial_master": build_chhath_editorial_master,
    "devotional_editorial": build_devotional_editorial,
    "ganesh_asymmetric_master": build_ganesh_asymmetric_master,
}
