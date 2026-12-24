"""Rules for text fields that several routes share."""

from pydantic import StringConstraints


def text(max_length: int, min_length: int = 0) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)
