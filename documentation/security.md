# Security and privacy

## Implemented now
- Room tokens are HMAC-SHA256 signed, short-lived (15 min default) and bound to one room and peer.
- WebSocket rejects invalid tokens (4401) and non-members (4403).
- Rooms hold at most two peers and expire (1 h default); total rooms are capped.
- Signaling messages: type allow-list, 64 KB size limit, per-connection rate limit.
- The server never receives audio or transcripts.
- Peer messages are validated (schema version, language, sizes) and de-duplicated by sequence.
- Model downloads must be HTTPS, have a SHA-256, a license, and be approved and redistributable.
- `.env`, keystores and keys are git-ignored; the server refuses to start outside development
  with the default token secret.

## To do before any public release
- [ ] Serve signaling over WSS/HTTPS only.
- [ ] Time-limited TURN credentials (Coturn `use-auth-secret`), never static passwords.
- [ ] Per-IP rate limits on `POST /rooms` and `/join`.
- [ ] Single-use join (or host approval) so a leaked code can't be reused.
- [ ] Do not claim end-to-end encryption beyond WebRTC's DTLS until identity verification
      exists and is audited.
- [ ] Permissions: mic only at conversation start; camera only for QR; no location/SMS/call logs.
- [ ] Visible recording indicator; stop capture on session end; no background capture.
- [ ] History opt-in with export/delete; translation cache never persisted.
- [ ] Dependency, SDK and model license audit; pinned versions; malware scan.
- [ ] Signed release; keystore backed up offline, never in the repo.
- [ ] Privacy policy and Play data-safety declarations.
