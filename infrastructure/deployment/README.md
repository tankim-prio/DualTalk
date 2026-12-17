# Deployment

Development: run the backend on your PC and point the phone at `http://<pc-ip>:8000`
(same Wi-Fi). Two phones on the same network usually connect directly with STUN only.

Later (Connected mode across networks):
- Host the FastAPI backend behind HTTPS/WSS (free tiers have quotas and sleep; not guaranteed).
- Run Coturn on a host with a public IP (see `../coturn/`). Public TURN hosting may cost money.
- Set `DUALTALK_ENVIRONMENT=production` and a real `DUALTALK_TOKEN_SECRET`.
