"""WebSocket signaling relay: forwards SDP offers/answers and ICE candidates
between the two peers of a room. Carries no audio or transcript text."""

import ipaddress
import json
import time
from dataclasses import dataclass

from fastapi import WebSocket, WebSocketDisconnect

ALLOWED_TYPES = {"offer", "answer", "ice", "bye", "ping"}


class SignalError(Exception):
    pass


def parse_signal(raw: str, max_bytes: int) -> dict:
    if len(raw.encode()) > max_bytes:
        raise SignalError("message too large")
    try:
        message = json.loads(raw)
        json.dumps(message, ensure_ascii=False).encode()  # Broken characters could not be passed on.
    except (ValueError, RecursionError) as exc:
        raise SignalError("invalid JSON") from exc
    if not isinstance(message, dict) or message.get("type") not in ALLOWED_TYPES:
        raise SignalError("unknown message type")
    return message


def address_key(address: str) -> str:
    """One home or phone owns a whole IPv6 /64 block, so the block counts as one address."""
    try:
        ip = ipaddress.ip_address(address.strip())
    except ValueError:
        return address
    if ip.version == 6 and ip.ipv4_mapped:
        return str(ip.ipv4_mapped)
    return str(ipaddress.ip_network((ip, 64), strict=False)) if ip.version == 6 else str(ip)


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


class AddressLimiter:
    """Slows down guessing of room codes, per network address."""

    def __init__(self, rate: float, burst: int, max_addresses: int = 10_000) -> None:
        self._rate = rate
        self._burst = burst
        self._max = max_addresses
        self._buckets: dict[str, TokenBucket] = {}

    def allow(self, address: str) -> bool:
        bucket = self._buckets.pop(address, None) or TokenBucket(rate=self._rate, burst=self._burst)
        self._buckets[address] = bucket  # Newest last, so the oldest is dropped first.
        if len(self._buckets) > self._max:
            del self._buckets[next(iter(self._buckets))]
        return bucket.allow()


class SignalingHub:
    def __init__(self) -> None:
        # room code -> peer id -> socket
        self._sockets: dict[str, dict[str, WebSocket]] = {}

    def add(self, room: str, peer: str, ws: WebSocket) -> WebSocket | None:
        """Returns the older socket of the same phone, which must be closed."""
        peers = self._sockets.setdefault(room, {})
        older = peers.get(peer)
        peers[peer] = ws
        return older

    def remove(self, room: str, peer: str, ws: WebSocket) -> bool:
        """Removes this socket; a newer one of the same peer stays."""
        peers = self._sockets.get(room)
        if peers is None or peers.get(peer) is not ws:
            return False
        del peers[peer]
        if not peers:
            del self._sockets[room]
        return True

    def others(self, room: str, peer: str) -> list[WebSocket]:
        return [ws for p, ws in self._sockets.get(room, {}).items() if p != peer]

    async def relay(self, room: str, sender: str, message: dict) -> int:
        message = {**message, "from": sender}
        sent = 0
        for ws in self.others(room, sender):
            try:
                await ws.send_json(message)
            except (RuntimeError, WebSocketDisconnect):
                continue  # That phone is just leaving; its own handler cleans up.
            sent += 1
        return sent
