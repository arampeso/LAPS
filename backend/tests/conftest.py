from collections.abc import Iterator
from typing import Any

import httpx
import pytest


@pytest.fixture(autouse=True)
def offline(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """A test that forgets to replace a service fails instead of calling the real one."""

    def request(method: str, url: str, **_: Any) -> httpx.Response:
        raise AssertionError(f"Unexpected request: {method} {url}")

    monkeypatch.setattr("httpx.request", request)
    yield
