# Signaling API

Base URL in development: `http://<pc-ip>:8000`. Use HTTPS/WSS anywhere outside your own network.

## `GET /health`
`200 {"status": "ok"}`

## `POST /rooms`
Creates a guest room and admits the caller as the first peer.

`201`
```json
{ "room_code": "K7QH3M", "peer_id": "x1Yz…", "token": "<signed>", "expires_at": 1797500000,
  "ice_servers": [{ "urls": ["stun:…"], "username": null, "credential": null }] }
```
`429` too many attempts, or too many open rooms, from one address · `503` if the server is at room capacity.

## `POST /rooms/{code}/join`
Admits the second peer. The code is case-insensitive; spaces and dashes are ignored.

`200` same shape as above · `404` unknown/expired room · `409` room already has two people. A phone that joined but did not
connect within 10 seconds gives up its place, so it can try again when the answer was lost.

## `WS /ws/rooms/{code}?token=<token>`
Closes with `4401` for an invalid/expired token, `4403` if the token is for another room, `4409`
when a newer connection of the same phone replaces this one.

Client → server (JSON, max 64 KB, rate limited):

| `type` | Purpose |
|---|---|
| `offer`, `answer` | SDP and `attempt` number, relayed. A guest's `offer` without SDP asks the host for a new attempt |
| `ice` | ICE candidate, relayed |
| `bye` | Call over; relayed, the room code is retired and the socket closes |
| `ping` | Server replies `{"type":"pong"}`, or `{"type":"expired"}` when the room has ended |

Server → client: relayed messages gain a `from` field (sender peer ID). The server also sends
`peer-joined`, `peer-left` and `{"type":"error","detail":…}`.

## Peer-to-peer message (data channel, not through the server)

```json
{
  "schema_version": 1,
  "session_id": "…",
  "utterance_id": "…",
  "sequence": 12,
  "source_language": "bn",
  "text": "আপনি কোথায় থাকেন?",
  "is_final": true,
  "timestamp": 1797500000123
}
```

Also on the data channel: `{"type":"hello","language":"bn"}` when it opens, `{"type":"ack","sequence":12}` for every
sentence received, and `{"type":"bye"}` when hanging up.
