"""PII-redacting logging filter scrubbing MRZ, Aadhaar, PAN, email & Indian mobile numbers."""
import logging
import re


class PIIMaskingFilter(logging.Filter):
    PATTERNS = (
        (re.compile(r"\b[A-Z0-9<]{30,44}\b"), "[REDACTED_MRZ]"),
        (re.compile(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b"), "[REDACTED_AADHAAR_ID]"),
        (re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"), "[REDACTED_PAN]"),
        (re.compile(r"(?:\+91[\s-]?)?[6-9]\d{9}\b"), "[REDACTED_IN_MOBILE]"),
        (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "[REDACTED_EMAIL]"),
    )

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            rendered = record.getMessage()
            for pattern, replacement in self.PATTERNS:
                rendered = pattern.sub(replacement, rendered)
            record.msg = rendered
            record.args = None
        except Exception:
            record.msg = "[LOG_REDACTION_ERROR]"
            record.args = None
        return True
