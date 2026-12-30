"""Short-lived signed room tokens (HMAC-SHA256, stdlib only)."""

import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass


class InvalidToken(Exception):
    pass


@dataclass(frozen=True)
class RoomClaims:
    room_code: str
    peer_id: str
    expires_at: int


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _unb64(data: str) -> bytes:
    return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))


def issue_token(secret: str, room_code: str, peer_id: str, ttl_seconds: int, now: float | None = None) -> str:
    expires_at = int((now if now is not None else time.time()) + ttl_seconds)
    payload = _b64(json.dumps({"r": room_code, "p": peer_id, "e": expires_at}, separators=(",", ":")).encode())
    signature = _b64(hmac.new(secret.encode(), payload.encode(), hashlib.sha256).digest())
    return f"{payload}.{signature}"


def verify_token(secret: str, token: str, now: float | None = None) -> RoomClaims:
    try:
        payload, signature = token.split(".", 1)
    except ValueError as exc:
        raise InvalidToken("malformed token") from exc

    expected = _b64(hmac.new(secret.encode(), payload.encode(), hashlib.sha256).digest())
    if not hmac.compare_digest(expected.encode(), signature.encode()):
        raise InvalidToken("bad signature")

    try:
        data = json.loads(_unb64(payload))
        claims = RoomClaims(room_code=str(data["r"]), peer_id=str(data["p"]), expires_at=int(data["e"]))
    except (ValueError, KeyError, TypeError) as exc:
        raise InvalidToken("bad payload") from exc

    if claims.expires_at < (now if now is not None else time.time()):
        raise InvalidToken("expired")
    return claims
