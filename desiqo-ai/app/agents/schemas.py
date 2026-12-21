from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

DataCategory = Literal["public", "pre_approved"]
Status = Literal["OK", "NEEDS_REVIEW"]
Platform = Literal["LINKEDIN", "INSTAGRAM", "FACEBOOK", "PINTEREST"]


# ---------- Research & Event ----------
class Source(BaseModel):
    id: str
    url: str = Field(description="Public URL or calendar name")
    text: str = Field(max_length=5000)


class ResearchRequest(BaseModel):
    data_category: DataCategory
    event_name: str
    calendar_date: date | None = None   # from the confirmed calendar, the only date authority
    region: str = "India"
    time_zone: str = "Asia/Kolkata"
    sources: list[Source] = []


class Fact(BaseModel):
    id: str
    text: str
    source_id: str


class ResearchOutput(BaseModel):
    status: Status
    event_type: Literal["FESTIVAL", "NATIONAL_DAY", "OBSERVANCE", "SOLEMN",
                        "COMPANY_EVENT", "UNKNOWN"]
    summary: str
    date_found_in_sources: str | None = Field(description="YYYY-MM-DD or null")
    date_source_id: str | None
    region: str
    time_zone: str
    facts: list[Fact]
    content_required: bool
    content_required_reason: str
    warnings: list[str]


# ---------- Content ----------
class VerifiedFact(BaseModel):
    id: str
    text: str


class Brand(BaseModel):
    company_name: str
    tone: str
    approved_phrases: list[str] = []
    prohibited_claims: list[str] = []


class ContentRequest(BaseModel):
    data_category: DataCategory
    event_name: str
    event_type: str
    region: str = "India"
    event_date: date | None = None
    verified_facts: list[VerifiedFact] = []
    brand: Brand
    platforms: list[Platform]


class Variant(BaseModel):
    platform: Platform
    hook: str
    caption: str
    hashtags: list[str]
    call_to_action: str


class ContentOutput(BaseModel):
    status: Status
    poster_headline: str
    poster_subtext: str
    variants: list[Variant]
    used_fact_ids: list[str]
    warnings: list[str]
