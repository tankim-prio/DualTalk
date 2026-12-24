"""Connection helpers for WebRTC: public STUN, and TURN with time-limited passwords."""

import base64
import hashlib
import hmac
import time

from pydantic import BaseModel

from app.config import Settings


class IceServer(BaseModel):
    urls: list[str]
    username: str | None = None
    credential: str | None = None


def ice_servers(settings: Settings, peer_id: str, now: float | None = None) -> list[IceServer]:
    servers = [IceServer(urls=settings.stun_urls)] if settings.stun_urls else []
    if settings.turn_urls and settings.turn_secret:
        # Coturn's use-auth-secret scheme: the name carries the expiry, the password is its HMAC-SHA1.
        username = f"{int((now if now is not None else time.time()) + settings.room_ttl_seconds)}:{peer_id}"
        digest = hmac.new(settings.turn_secret.encode(), username.encode(), hashlib.sha1).digest()
        servers.append(
            IceServer(urls=settings.turn_urls, username=username, credential=base64.b64encode(digest).decode())
        )
    return servers
