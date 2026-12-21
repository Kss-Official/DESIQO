"""Basic screen before anything goes to the free tier. A safety net, not a guarantee:
a person must still confirm that the input is public or pre-approved."""
import re

PATTERNS = {
    "email address": r"[\w.+-]+@[\w-]+\.\w+",
    "phone number": r"(?<!\d)(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)",
    "API key or token": r"AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9_-]{20,}|Bearer\s+\S{20,}",
    "confidential marker": r"(?i)\b(confidential|internal only|password|salary)\b",
}


def find_sensitive(text: str) -> list[str]:
    return [name for name, rx in PATTERNS.items() if re.search(rx, text)]
