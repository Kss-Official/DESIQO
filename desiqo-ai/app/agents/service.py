"""Runs an agent, then enforces in code what the model must not be trusted with."""
import json

from app.ai import client
from app.agents.prompts import CONTENT_PROMPT, RESEARCH_PROMPT
from app.agents.schemas import (ContentOutput, ContentRequest, ResearchOutput,
                                ResearchRequest)

CAPTION_WORDS = {"LINKEDIN": (40, 90), "INSTAGRAM": (20, 50),
                 "FACEBOOK": (30, 70), "PINTEREST": (20, 50)}


def _flag(out, problems):
    if problems:
        out.status = "NEEDS_REVIEW"
        out.warnings += [f"CHECK: {p}" for p in problems]
    return out


def check_research(req: ResearchRequest, out: ResearchOutput) -> ResearchOutput:
    ids = {s.id for s in req.sources}
    problems = [f"fact {f.id} cites unknown source" for f in out.facts if f.source_id not in ids]
    out.facts = [f for f in out.facts if f.source_id in ids]
    if not out.facts:
        problems.append("no sourced facts")
    if req.calendar_date is None:
        problems.append("no confirmed calendar date")
    elif out.date_found_in_sources not in (None, req.calendar_date.isoformat()):
        problems.append("source date differs from calendar date")
    out.region, out.time_zone = req.region, req.time_zone
    return _flag(out, problems)


def check_content(req: ContentRequest, out: ContentOutput) -> ContentOutput:
    problems = []
    ids = {f.id for f in req.verified_facts}
    if not ids:
        problems.append("no verified facts")
    if set(out.used_fact_ids) - ids:
        problems.append("unknown fact id used")
    if sorted(v.platform for v in out.variants) != sorted(req.platforms):
        problems.append("platform variants do not match request")
    if len(out.poster_headline.split()) > 6:
        problems.append("poster headline too long")
    if len(out.poster_subtext.split()) > 15:
        problems.append("poster subtext too long")
    texts = [out.poster_headline, out.poster_subtext]
    for v in out.variants:
        low, high = CAPTION_WORDS[v.platform]
        if not low <= len(v.caption.split()) <= high:
            problems.append(f"{v.platform} caption length")
        if not 3 <= len(v.hashtags) <= 6 or any(not h.startswith("#") for h in v.hashtags):
            problems.append(f"{v.platform} hashtags")
        if len(v.hook.split()) > 12 or len(v.call_to_action.split()) > 10:
            problems.append(f"{v.platform} hook or call to action too long")
        texts += [v.hook, v.caption, v.call_to_action, " ".join(v.hashtags)]
    everything = " ".join(texts).lower()
    problems += [f"prohibited wording: {p}" for p in req.brand.prohibited_claims
                 if p.lower() in everything]
    return _flag(out, problems)


AGENTS = {
    "research": (ResearchRequest, ResearchOutput, RESEARCH_PROMPT, check_research),
    "content": (ContentRequest, ContentOutput, CONTENT_PROMPT, check_content),
}


def run(agent: str, req):
    _, schema, prompt, check = AGENTS[agent]
    payload = json.dumps(req.model_dump(mode="json", exclude={"data_category"}))
    out = client.generate(prompt, payload, schema, purpose=agent, data_category=req.data_category)
    return check(req, out)
