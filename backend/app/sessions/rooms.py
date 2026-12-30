"""Guest rooms for Connected mode (MVP: room code, two peers, expiry).

Rooms live in memory: the server only brokers WebRTC signaling, it never sees
audio or transcripts. Persistent accounts/friends come in a later phase.
"""

import secrets
import time
from dataclasses import dataclass, field

# No 0/O/1/I/L so codes are easy to read aloud and type.
ROOM_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
ROOM_CODE_LENGTH = 6
MAX_PEERS = 2
# A phone that joined but never connected gives up its place after this time.
JOIN_GRACE_SECONDS = 10


class RoomError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


@dataclass
class Room:
    code: str
    created_at: float
    expires_at: float
    address: str = ""
    # Peer id -> when it got its place; None once it has connected.
    peers: dict[str, float | None] = field(default_factory=dict)
    empty_expires_at: float = float("inf")

    def is_expired(self, now: float) -> bool:
        return now >= self.expires_at or (len(self.peers) < MAX_PEERS and now >= self.empty_expires_at)

    def drop_missing(self, now: float) -> None:
        """Frees the place of a phone whose join answer was lost on the way."""
        for peer, joined in list(self.peers.items()):
            if joined is not None and now - joined >= JOIN_GRACE_SECONDS and peer != self.host:
                del self.peers[peer]

    @property
    def host(self) -> str:
        return next(iter(self.peers))


class RoomManager:
    def __init__(
        self,
        room_ttl_seconds: int,
        max_rooms: int,
        max_rooms_per_address: int = 20,
        empty_room_ttl_seconds: int = 30 * 60,
    ):
        self._rooms: dict[str, Room] = {}
        self._ttl = room_ttl_seconds
        self._max_rooms = max_rooms
        self._max_per_address = max_rooms_per_address
        self._empty_ttl = empty_room_ttl_seconds

    def _now(self) -> float:
        return time.time()

    def purge_expired(self) -> None:
        now = self._now()
        for code in [c for c, r in self._rooms.items() if r.is_expired(now)]:
            del self._rooms[code]

    def create(self, address: str = "") -> tuple[Room, str]:
        self.purge_expired()
        if len(self._rooms) >= self._max_rooms:
            raise RoomError("capacity", "server is at room capacity, try again later")
        if address and sum(r.address == address for r in self._rooms.values()) >= self._max_per_address:
            raise RoomError("too_many", "too many open rooms from this network")
        code = self._new_code()
        now = self._now()
        room = Room(code=code, created_at=now, expires_at=now + self._ttl, address=address)
        room.empty_expires_at = now + self._empty_ttl
        peer_id = secrets.token_urlsafe(8)
        room.peers[peer_id] = now
        self._rooms[code] = room
        return room, peer_id

    def join(self, code: str) -> tuple[Room, str]:
        room = self.get(code)
        now = self._now()
        room.drop_missing(now)
        if len(room.peers) >= MAX_PEERS:
            raise RoomError("full", "room already has two people")
        peer_id = secrets.token_urlsafe(8)
        room.peers[peer_id] = now
        return room, peer_id

    def get(self, code: str) -> Room:
        room = self._rooms.get(normalize_code(code))
        if room is None or room.is_expired(self._now()):
            raise RoomError("not_found", "room not found or expired")
        return room

    def is_member(self, code: str, peer_id: str) -> bool:
        try:
            return peer_id in self.get(code).peers
        except RoomError:
            return False

    def mark_connected(self, code: str, peer_id: str) -> None:
        self.get(code).peers[peer_id] = None

    def close(self, code: str) -> None:
        self._rooms.pop(normalize_code(code), None)

    def _new_code(self) -> str:
        while True:
            code = "".join(secrets.choice(ROOM_ALPHABET) for _ in range(ROOM_CODE_LENGTH))
            if code not in self._rooms:
                return code


def normalize_code(code: str) -> str:
    return code.strip().upper().replace("-", "").replace(" ", "")
