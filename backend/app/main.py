"""DualTalk signaling backend.

Responsibilities (spec §3, §8): guest rooms, short-lived tokens and WebRTC
signaling. Speech recognition, translation and TTS run on the phones.
"""

from fastapi import Depends, FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.config import Settings, get_settings
from app.security.ice import IceServer, ice_servers
from app.security.tokens import InvalidToken, issue_token, verify_token
from app.sessions.rooms import RoomError, RoomManager, normalize_code
from app.signaling.hub import AddressLimiter, SignalError, SignalingHub, TokenBucket, address_key, parse_signal

ERROR_STATUS = {"not_found": 404, "full": 409, "too_many": 429, "capacity": 503}


class RoomTicket(BaseModel):
    room_code: str
    peer_id: str
    token: str
    expires_at: int
    ice_servers: list[IceServer]


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    # The interface description is for development only.
    docs = {} if settings.environment == "development" else {"docs_url": None, "redoc_url": None, "openapi_url": None}
    app = FastAPI(title="DualTalk signaling", version="0.1.0", **docs)
    rooms = RoomManager(
        settings.room_ttl_seconds,
        settings.max_rooms,
        settings.max_rooms_per_address,
        settings.empty_room_ttl_seconds,
    )
    hub = SignalingHub()
    limiter = AddressLimiter(settings.join_rate_per_second, settings.join_burst)

    def caller(request: Request) -> str:
        address = request.headers.get(settings.client_ip_header) if settings.client_ip_header else None
        return address_key(address or (request.client.host if request.client else "unknown"))

    def limit(request: Request) -> None:
        if not limiter.allow(caller(request)):
            raise HTTPException(status_code=429, detail="too many attempts, wait a little")

    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_methods=["GET", "POST"],
            allow_headers=["Authorization", "Content-Type"],
        )

    def ticket(room_code: str, peer_id: str, expires_at: float) -> RoomTicket:
        ttl = min(settings.token_ttl_seconds, max(1, int(expires_at - rooms._now())))
        token = issue_token(settings.token_secret, room_code, peer_id, ttl)
        return RoomTicket(
            room_code=room_code,
            peer_id=peer_id,
            token=token,
            expires_at=int(rooms._now() + ttl),
            ice_servers=ice_servers(settings, peer_id),
        )

    def http_error(err: RoomError) -> HTTPException:
        return HTTPException(status_code=ERROR_STATUS.get(err.code, 400), detail=str(err))

    @app.get("/health")
    def health() -> dict:
        return {"status": "ok"}

    @app.post(
        "/rooms",
        status_code=status.HTTP_201_CREATED,
        response_model=RoomTicket,
        response_model_exclude_none=True,
        dependencies=[Depends(limit)],
    )
    async def create_room(request: Request) -> RoomTicket:
        try:
            room, peer_id = rooms.create(caller(request))
        except RoomError as err:
            raise http_error(err) from err
        return ticket(room.code, peer_id, room.expires_at)

    @app.post(
        "/rooms/{code}/join",
        response_model=RoomTicket,
        response_model_exclude_none=True,
        dependencies=[Depends(limit)],
    )
    async def join_room(code: str) -> RoomTicket:
        try:
            room, peer_id = rooms.join(code)
        except RoomError as err:
            raise http_error(err) from err
        return ticket(room.code, peer_id, room.expires_at)

    @app.websocket("/ws/rooms/{code}")
    async def signaling(ws: WebSocket, code: str, token: str) -> None:
        code = normalize_code(code)
        try:
            claims = verify_token(settings.token_secret, token)
        except InvalidToken:
            await ws.close(code=4401, reason="invalid token")
            return
        if claims.room_code != code or not rooms.is_member(code, claims.peer_id):
            await ws.close(code=4403, reason="not a member of this room")
            return

        rooms.mark_connected(code, claims.peer_id)
        await ws.accept()
        older = hub.add(code, claims.peer_id, ws)
        if older is not None:
            # One connection per phone, so the message limit cannot be avoided.
            try:
                await older.close(code=4409, reason="replaced by a newer connection")
            except RuntimeError:
                pass  # Already closed.
        await hub.relay(code, claims.peer_id, {"type": "peer-joined"})
        bucket = TokenBucket(rate=settings.signal_rate_per_second, burst=settings.signal_burst)
        try:
            while True:
                raw = await ws.receive_text()
                if not bucket.allow():
                    await ws.send_json({"type": "error", "detail": "rate limited"})
                    continue
                try:
                    message = parse_signal(raw, settings.max_signal_bytes)
                except SignalError as err:
                    await ws.send_json({"type": "error", "detail": str(err)})
                    continue
                if message["type"] == "ping":
                    # The app ends its waiting screen on "expired"; a running call is not disturbed.
                    alive = rooms.is_member(code, claims.peer_id)
                    await ws.send_json({"type": "pong" if alive else "expired"})
                    continue
                await hub.relay(code, claims.peer_id, message)
                if message["type"] == "bye":
                    # The call is over, so its code must not work again.
                    rooms.close(code)
                    await ws.close()
                    break
        except (WebSocketDisconnect, RuntimeError):
            pass  # RuntimeError: closed here meanwhile, because the phone connected again.
        finally:
            # False when the same phone has already reconnected.
            if hub.remove(code, claims.peer_id, ws):
                await hub.relay(code, claims.peer_id, {"type": "peer-left"})

    return app


app = create_app()
