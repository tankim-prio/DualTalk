"""WebSocket signaling relay: forwards SDP offers/answers and ICE candidates
between the two peers of a room. Carries no audio or transcript text."""

import json
import time
from dataclasses import dataclass

from fastapi import WebSocket

ALLOWED_TYPES = {"offer", "answer", "ice", "bye", "ping"}


class SignalError(Exception):
    pass


def parse_signal(raw: str, max_bytes: int) -> dict:
    if len(raw.encode()) > max_bytes:
        raise SignalError("message too large")
    try:
        message = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise SignalError("invalid JSON") from exc
    if not isinstance(message, dict) or message.get("type") not in ALLOWED_TYPES:
        raise SignalError("unknown message type")
    return message


@dataclass
class TokenBucket:
    """Per-connection rate limit."""

    rate: float
    burst: int
    tokens: float = 0.0
    updated: float = 0.0

    def __post_init__(self) -> None:
        self.tokens = float(self.burst)
        self.updated = time.monotonic()

    def allow(self) -> bool:
        now = time.monotonic()
        self.tokens = min(self.burst, self.tokens + (now - self.updated) * self.rate)
        self.updated = now
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False


class SignalingHub:
    def __init__(self) -> None:
        # room code -> peer id -> socket
        self._sockets: dict[str, dict[str, WebSocket]] = {}

    def add(self, room: str, peer: str, ws: WebSocket) -> None:
        self._sockets.setdefault(room, {})[peer] = ws

    def remove(self, room: str, peer: str) -> None:
        peers = self._sockets.get(room)
        if peers is None:
            return
        peers.pop(peer, None)
        if not peers:
            del self._sockets[room]

    def others(self, room: str, peer: str) -> list[WebSocket]:
        return [ws for p, ws in self._sockets.get(room, {}).items() if p != peer]

    async def relay(self, room: str, sender: str, message: dict) -> int:
        message = {**message, "from": sender}
        sent = 0
        for ws in self.others(room, sender):
            await ws.send_json(message)
            sent += 1
        return sent
