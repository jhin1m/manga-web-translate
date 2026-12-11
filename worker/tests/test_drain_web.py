"""Endpoint `/drain` của Modal (ASGI thuần): chữ ký đúng → spawn + 202; sai/thiếu/cũ → 401, không spawn."""

from __future__ import annotations

import asyncio
import json
import time
from collections.abc import MutableMapping
from typing import Any

from mtl_worker.dispatch_auth import sign
from mtl_worker.drain_web import MAX_BODY_BYTES, drain_asgi

SECRET = "k" * 32
DISPATCH = "0192a3b4-c5d6-7e8f-9a0b-1c2d3e4f5a6d"


def call(
    app: Any,
    body: bytes = b"",
    *,
    method: str = "POST",
    path: str = "/drain",
    headers: dict[str, str] | None = None,
) -> list[dict[str, Any]]:
    """Một request HTTP qua app ASGI; body chia 2 mảnh như server thật có thể gửi. → các message app đã gửi."""
    chunks = [
        {"type": "http.request", "body": body[:10], "more_body": True},
        {"type": "http.request", "body": body[10:], "more_body": False},
    ]
    sent: list[dict[str, Any]] = []

    async def receive() -> dict[str, Any]:
        return chunks.pop(0)

    async def send(msg: dict[str, Any]) -> None:
        sent.append(msg)

    scope = {
        "type": "http",
        "method": method,
        "path": path,
        "headers": [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()],
    }
    asyncio.run(app(scope, receive, send))
    return sent


def status(sent: list[dict[str, Any]]) -> int:
    return next(m["status"] for m in sent if m["type"] == "http.response.start")


def signed_body(ts: float | None = None) -> tuple[bytes, str]:
    body = json.dumps({"dispatch_id": DISPATCH, "ts": int(time.time() if ts is None else ts)}).encode()
    return body, sign(body, SECRET)


def test_valid_signature_spawns_and_returns_202():
    spawned: list[str] = []

    async def spawn(dispatch_id: str) -> None:
        spawned.append(dispatch_id)

    body, sig = signed_body()
    sent = call(
        drain_asgi(SECRET, spawn), body, headers={"X-MTL-Signature": sig, "content-type": "application/json"}
    )
    assert status(sent) == 202
    assert spawned == [DISPATCH]


def test_sync_spawn_is_supported():
    spawned: list[str] = []
    body, sig = signed_body()
    assert status(call(drain_asgi(SECRET, spawned.append), body, headers={"x-mtl-signature": sig})) == 202
    assert spawned == [DISPATCH]


def test_bad_missing_or_stale_signature_is_401_without_spawn():
    spawned: list[str] = []
    app = drain_asgi(SECRET, spawned.append)
    body, sig = signed_body()
    assert status(call(app, body)) == 401
    assert status(call(app, body, headers={"x-mtl-signature": sign(body, "x" * 32)})) == 401
    assert status(call(app, body.replace(b"ts", b"tz"), headers={"x-mtl-signature": sig})) == 401
    old, old_sig = signed_body(time.time() - 3600)
    assert status(call(app, old, headers={"x-mtl-signature": old_sig})) == 401
    # Byte ngoài ASCII trong header (client tuỳ ý gửi được): vẫn là chữ ký sai, không được thành lỗi 500.
    assert status(call(app, body, headers={"x-mtl-signature": "sha256=é"})) == 401
    assert status(call(app, body, headers={"x-mtl-signature": sig + "é"})) == 401
    assert spawned == []


def test_wrong_route_method_and_oversized_body():
    spawned: list[str] = []
    app = drain_asgi(SECRET, spawned.append)
    body, sig = signed_body()
    assert status(call(app, body, path="/other", headers={"x-mtl-signature": sig})) == 404
    assert status(call(app, b"", method="GET")) == 405
    big = b"{" + b" " * MAX_BODY_BYTES + b"}"
    assert status(call(app, big, headers={"x-mtl-signature": sign(big, SECRET)})) == 413
    assert spawned == []


def test_lifespan_handshake():
    msgs = [{"type": "lifespan.startup"}, {"type": "lifespan.shutdown"}]
    sent: list[MutableMapping[str, Any]] = []

    async def receive() -> MutableMapping[str, Any]:
        return msgs.pop(0)

    async def send(msg: MutableMapping[str, Any]) -> None:
        sent.append(msg)

    asyncio.run(drain_asgi(SECRET, lambda _id: None)({"type": "lifespan"}, receive, send))
    assert [m["type"] for m in sent] == ["lifespan.startup.complete", "lifespan.shutdown.complete"]
