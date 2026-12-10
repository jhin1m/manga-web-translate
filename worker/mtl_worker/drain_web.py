"""Endpoint `POST /drain` của Modal (`modal_app.drain_web`) dạng ASGI thuần: kiểm HMAC (`dispatch_auth.verify`) rồi
gọi `spawn(dispatch_id)` và trả 202; chữ ký sai/thiếu/cũ → 401. Không dùng framework: handler FastAPI khai báo trong
hàm, với `from __future__ import annotations`, khiến chú thích `req: Request` không phân giải được và FastAPI coi `req`
là query param bắt buộc → mọi lần dispatcher gọi đều nhận 422. ASGI thuần không phụ thuộc chú thích và test được ở
local không cần Modal."""

from __future__ import annotations

import inspect
from collections.abc import Awaitable, Callable, Coroutine, MutableMapping
from typing import Any

from .dispatch_auth import DrainAuthError, verify

Message = MutableMapping[str, Any]
Receive = Callable[[], Awaitable[Message]]
Send = Callable[[Message], Awaitable[None]]
AsgiApp = Callable[[MutableMapping[str, Any], Receive, Send], Coroutine[Any, Any, None]]

# Body hợp lệ chỉ là `{dispatch_id, ts}` (~80 byte): không đọc body lớn từ endpoint công khai chưa xác thực.
MAX_BODY_BYTES = 4096


async def _reply(send: Send, status: int) -> None:
    await send({"type": "http.response.start", "status": status, "headers": [(b"content-length", b"0")]})
    await send({"type": "http.response.body", "body": b""})


async def _lifespan(receive: Receive, send: Send) -> None:
    while True:
        msg = await receive()
        if msg["type"] == "lifespan.startup":
            await send({"type": "lifespan.startup.complete"})
        elif msg["type"] == "lifespan.shutdown":
            await send({"type": "lifespan.shutdown.complete"})
            return


def drain_asgi(secret: str, spawn: Callable[[str], object]) -> AsgiApp:
    """`spawn` = `drain.spawn.aio` trên Modal (trả awaitable thì được await)."""

    async def app(scope: MutableMapping[str, Any], receive: Receive, send: Send) -> None:
        if scope["type"] == "lifespan":
            await _lifespan(receive, send)
            return
        if scope["type"] != "http":
            return
        if scope["path"] != "/drain":
            await _reply(send, 404)
            return
        if scope["method"] != "POST":
            await _reply(send, 405)
            return
        body = b""
        more = True
        while more:
            msg = await receive()
            body += msg.get("body", b"")
            more = bool(msg.get("more_body", False))
            if len(body) > MAX_BODY_BYTES:
                await _reply(send, 413)
                return
        signature = next(
            (v.decode("latin-1") for k, v in scope.get("headers", []) if k.lower() == b"x-mtl-signature"),
            None,
        )
        try:
            dispatch_id = verify(body, signature, secret)
        except DrainAuthError:
            await _reply(send, 401)
            return
        started = spawn(dispatch_id)
        if inspect.isawaitable(started):
            await started
        await _reply(send, 202)

    return app
