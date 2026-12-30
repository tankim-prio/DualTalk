# Security and privacy

## Implemented now
- Room tokens are HMAC-SHA256 signed, short-lived (2 h, as long as the room) and bound to one room and peer.
- WebSocket rejects invalid tokens (4401) and non-members (4403).
- Rooms hold at most two peers and expire (2 h default); total rooms are capped.
- One address (a whole IPv6 /64 block) can hold 20 rooms at most, and a room nobody joins ends after 30 minutes, so one
  person cannot easily fill the server. Many addresses together still could.
- One connection per phone: a newer one replaces the older, so the message limit cannot be multiplied.
- Malformed tokens, deeply nested JSON and broken characters are refused without a server error.
- The interface description (`/docs`) exists only in development.
- Creating and joining rooms is limited per address; a code stops working when the call ends.
- TURN passwords, when a relay is configured, are time-limited.
- History is off by default, text only, deletable; Android backup is off.
- Signaling messages: type allow-list, 64 KB size limit, per-connection rate limit.
- The server never receives audio or transcripts.
- Peer messages are validated (schema version, language, sizes) and de-duplicated by sequence.
- Model downloads must be HTTPS, have a SHA-256, a license, and be approved and redistributable.
- `.env`, keystores and keys are git-ignored; the server refuses to start outside development
  with the default token secret.

## To do before any public release
- [ ] Serve signaling over WSS/HTTPS only.
- [ ] Single-use join (or host approval) so a leaked code can't be reused.
- [ ] Do not claim end-to-end encryption beyond WebRTC's DTLS until identity verification
      exists and is audited.
- [ ] Permissions: mic only at conversation start; camera only for QR; no location/SMS/call logs.
- [ ] Visible recording indicator; stop capture on session end; no background capture.
- [ ] History export.
- [ ] Dependency, SDK and model license audit; pinned versions; malware scan.
- [ ] Signed release; keystore backed up offline, never in the repo.
- [ ] Publish the privacy policy (`PRIVACY.md`) and Play data-safety declarations.
