import base64
import hashlib
import hmac

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.config import Settings
from app.main import create_app
from app.security.ice import ice_servers
from app.security.tokens import InvalidToken, issue_token, verify_token

SECRET = "test-secret-0123456789"


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_app(Settings(token_secret=SECRET)))


def test_health(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok"}


def test_room_allows_exactly_two_peers(client: TestClient) -> None:
    host = client.post("/rooms").json()
    assert len(host["room_code"]) == 6

    guest = client.post(f"/rooms/{host['room_code'].lower()}/join")
    assert guest.status_code == 200
    assert guest.json()["peer_id"] != host["peer_id"]

    third = client.post(f"/rooms/{host['room_code']}/join")
    assert third.status_code == 409


def test_join_unknown_room(client: TestClient) -> None:
    assert client.post("/rooms/ZZZZZZ/join").status_code == 404


def test_signaling_relays_between_peers(client: TestClient) -> None:
    host = client.post("/rooms").json()
    guest = client.post(f"/rooms/{host['room_code']}/join").json()
    code = host["room_code"]

    with client.websocket_connect(f"/ws/rooms/{code}?token={host['token']}") as ws_host:
        with client.websocket_connect(f"/ws/rooms/{code}?token={guest['token']}") as ws_guest:
            assert ws_host.receive_json()["type"] == "peer-joined"

            ws_host.send_json({"type": "offer", "sdp": "v=0"})
            relayed = ws_guest.receive_json()
            assert relayed == {"type": "offer", "sdp": "v=0", "from": host["peer_id"]}

            ws_guest.send_text("not json")
            assert ws_guest.receive_json()["type"] == "error"

            ws_guest.send_json({"type": "ping"})
            assert ws_guest.receive_json() == {"type": "pong"}


def test_signaling_rejects_bad_or_foreign_token(client: TestClient) -> None:
    room_a = client.post("/rooms").json()
    room_b = client.post("/rooms").json()

    with pytest.raises(WebSocketDisconnect) as bad:
        with client.websocket_connect(f"/ws/rooms/{room_a['room_code']}?token=garbage") as ws:
            ws.receive_json()
    assert bad.value.code == 4401

    with pytest.raises(WebSocketDisconnect) as foreign:
        with client.websocket_connect(f"/ws/rooms/{room_a['room_code']}?token={room_b['token']}") as ws:
            ws.receive_json()
    assert foreign.value.code == 4403


def test_token_expiry_and_tampering() -> None:
    token = issue_token(SECRET, "ABC234", "peer", ttl_seconds=60, now=1000)
    assert verify_token(SECRET, token, now=1030).peer_id == "peer"
    with pytest.raises(InvalidToken):
        verify_token(SECRET, token, now=2000)
    with pytest.raises(InvalidToken):
        verify_token("another-secret-xxxxxxxx", token, now=1030)


def test_ending_a_call_retires_the_code(client: TestClient) -> None:
    host = client.post("/rooms").json()
    code = host["room_code"]
    with client.websocket_connect(f"/ws/rooms/{code}?token={host['token']}") as ws:
        ws.send_json({"type": "bye"})
        with pytest.raises(WebSocketDisconnect):
            ws.receive_json()
    assert client.post(f"/rooms/{code}/join").status_code == 404


def test_reconnecting_phone_stays_reachable(client: TestClient) -> None:
    host = client.post("/rooms").json()
    code = host["room_code"]
    guest = client.post(f"/rooms/{code}/join").json()
    url = f"/ws/rooms/{code}?token="
    with client.websocket_connect(url + guest["token"]) as ws_guest:
        with client.websocket_connect(url + host["token"]) as old:
            assert ws_guest.receive_json()["type"] == "peer-joined"
            with client.websocket_connect(url + host["token"]) as new:
                assert ws_guest.receive_json()["type"] == "peer-joined"
                old.close()
                ws_guest.send_json({"type": "ping"})
                assert ws_guest.receive_json() == {"type": "pong"}
                ws_guest.send_json({"type": "offer", "sdp": "v=0"})
                assert new.receive_json()["type"] == "offer"


def test_guessing_codes_is_slowed_down() -> None:
    client = TestClient(create_app(Settings(token_secret=SECRET, join_burst=3, join_rate_per_second=0.001)))
    codes = [client.post("/rooms/ZZZZZZ/join").status_code for _ in range(4)]
    assert codes == [404, 404, 404, 429]


def test_turn_password_is_time_limited() -> None:
    settings = Settings(
        token_secret=SECRET, room_ttl_seconds=60, stun_urls=[], turn_urls=["turn:example.org"], turn_secret="north"
    )
    [server] = ice_servers(settings, "peer", now=1000)
    assert server.username == "1060:peer"
    expected = hmac.new(b"north", b"1060:peer", hashlib.sha1).digest()
    assert base64.b64decode(server.credential) == expected
    assert ice_servers(Settings(token_secret=SECRET), "peer")[0].username is None


def test_ticket_has_no_empty_login(client: TestClient) -> None:
    # Android's WebRTC closes the app when it gets an empty user name.
    [stun] = client.post("/rooms").json()["ice_servers"]
    assert set(stun) == {"urls"}
