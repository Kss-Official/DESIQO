import re
from typing import Any, Dict
from urllib.parse import urlparse
from fastapi import HTTPException

_WEBSITE_HOST_RE = re.compile(
    r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
    r"(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,}$"
)
_LETTERS_SPACES_RE = re.compile(r"^[A-Za-z ]+$")
_ADDRESS_RE = re.compile(r"^[A-Za-z0-9 ,.\-/#&():']+$")
_EMAIL_LOCAL_RE = re.compile(r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$")
_EMAIL_LABEL_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$")
_EMAIL_TLD_RE = re.compile(r"^[A-Za-z]{2,}$")
_INDIAN_MOBILE_RE = re.compile(r"^[6-9]\d{9}$")


def validate_website_url(raw_url: str) -> str:
    trimmed = (raw_url or "").strip()
    if not trimmed or any(ch.isspace() for ch in trimmed):
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid website URL (e.g., https://yourbusiness.com).",
        )
    has_scheme = bool(re.match(r"^[A-Za-z][A-Za-z0-9+.-]*://", trimmed))
    if has_scheme and not re.match(r"^https?://", trimmed, re.IGNORECASE):
        raise HTTPException(
            status_code=422,
            detail="Website URL must start with http:// or https://.",
        )
    candidate = trimmed if has_scheme else f"https://{trimmed}"
    parsed = urlparse(candidate)
    if (
        parsed.scheme not in ("http", "https")
        or not parsed.hostname
        or not _WEBSITE_HOST_RE.match(parsed.hostname)
    ):
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid website URL (e.g., https://yourbusiness.com).",
        )
    return candidate


def validate_letters_spaces(value: str, label: str, max_len: int) -> str:
    raw = str(value or "")
    trimmed = raw.strip()
    if not trimmed:
        raise HTTPException(status_code=422, detail=f"Please enter {label}.")
    if len(raw) > max_len:
        raise HTTPException(
            status_code=422,
            detail=f"{label} must not exceed {max_len} characters.",
        )
    if not _LETTERS_SPACES_RE.match(raw):
        raise HTTPException(
            status_code=422,
            detail=f"{label} can only contain letters and spaces.",
        )
    return trimmed


def validate_company_email(raw_email: str) -> str:
    email = (raw_email or "").strip()
    if not email or len(email) > 254 or any(ch.isspace() for ch in email):
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid company email address.",
        )
    if email.count("@") != 1:
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid company email address.",
        )
    local_part, domain_part = email.split("@", 1)
    if (
        not local_part
        or len(local_part) > 64
        or local_part.startswith(".")
        or local_part.endswith(".")
        or ".." in local_part
        or not _EMAIL_LOCAL_RE.match(local_part)
    ):
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid company email address.",
        )
    if (
        not domain_part
        or len(domain_part) > 253
        or "." not in domain_part
        or domain_part.startswith(".")
        or domain_part.endswith(".")
        or ".." in domain_part
    ):
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid company email address.",
        )
    if re.search(r"\.com.+", domain_part, re.IGNORECASE):
        raise HTTPException(
            status_code=422,
            detail="Additional characters or numbers after .com are not allowed.",
        )
    labels = domain_part.split(".")
    if len(labels) < 2 or not all(_EMAIL_LABEL_RE.match(lb) for lb in labels):
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid company email address.",
        )
    if not _EMAIL_TLD_RE.match(labels[-1]):
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid company email address.",
        )
    return email


def validate_indian_mobile(raw_phone: str) -> str:
    raw = (raw_phone or "").strip()
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if not _INDIAN_MOBILE_RE.match(digits):
        raise HTTPException(
            status_code=422,
            detail="Contact Number must be a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.",
        )
    return f"+91 {digits}"


def validate_company_address(raw_addr: str) -> str:
    raw = str(raw_addr or "")
    trimmed = raw.strip()
    if not trimmed:
        raise HTTPException(status_code=422, detail="Please enter your company address.")
    if len(raw) > 100:
        raise HTTPException(
            status_code=422,
            detail="Company Address must not exceed 100 characters.",
        )
    if not _ADDRESS_RE.match(raw):
        raise HTTPException(
            status_code=422,
            detail="Company Address can only contain letters, numbers, spaces, and common symbols (, . - / # & ( ) : ').",
        )
    return trimmed


def validate_onboarding_business_payload(body: Dict[str, Any]) -> None:
    """
    Validates any submitted business onboarding fields against DesiQo's strict
    Tell Us About Your Business rules (Website URL, Company Name, Email, Indian
    10-digit Mobile, Company Address, Owner Name, and Business Goals).
    """
    if body.get("websiteUrl") is not None and str(body.get("websiteUrl")).strip() != "":
        body["websiteUrl"] = validate_website_url(str(body.get("websiteUrl")))

    if body.get("companyName") is not None and str(body.get("companyName")).strip() != "":
        validate_letters_spaces(str(body.get("companyName")), "Company Name", 100)

    if body.get("companyEmail") is not None and str(body.get("companyEmail")).strip() != "":
        validate_company_email(str(body.get("companyEmail")))

    if body.get("contactNumber") is not None and str(body.get("contactNumber")).strip() != "":
        body["contactNumber"] = validate_indian_mobile(str(body.get("contactNumber")))

    if body.get("companyAddress") is not None and str(body.get("companyAddress")).strip() != "":
        validate_company_address(str(body.get("companyAddress")))

    if body.get("ownerName") is not None and str(body.get("ownerName")).strip() != "":
        validate_letters_spaces(str(body.get("ownerName")), "Founder / Owner Name", 25)

    if body.get("businessGoals") is not None and str(body.get("businessGoals")).strip() != "":
        validate_letters_spaces(str(body.get("businessGoals")), "Business Goals", 25)

    if body.get("requireConnected"):
        if not str(body.get("websiteUrl") or "").strip():
            raise HTTPException(status_code=422, detail="Please enter a valid website URL.")
        validate_letters_spaces(str(body.get("companyName") or ""), "Company Name", 100)
        validate_company_email(str(body.get("companyEmail") or ""))
        validate_indian_mobile(str(body.get("contactNumber") or ""))
        validate_company_address(str(body.get("companyAddress") or ""))
        validate_letters_spaces(str(body.get("ownerName") or ""), "Founder / Owner Name", 25)
        validate_letters_spaces(str(body.get("businessGoals") or ""), "Business Goals", 25)
