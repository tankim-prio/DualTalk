# Deployment

## Call server on Render (free)
`render.yaml` in the repository root describes everything, including a generated secret.

1. Create a free account at https://render.com with GitHub.
2. Open https://render.com/deploy?repo=https://github.com/tankim-prio/DualTalk and press **Apply**.
   The file must be on the `main` branch first.
3. Check that `https://<service address>/health` answers `{"status":"ok"}`.
4. Put the address in `extra.signalingUrl` in `mobile/app.json`. The next APK has calls switched on.

The free plan sleeps after 15 minutes without use; the first call then waits about a minute.

## Development
```powershell
cd backend
.venv\Scripts\python -m uvicorn app.main:app --no-access-log
```
`DUALTALK_SERVER_URL` replaces the address from `app.json` while testing. Phones accept only HTTPS addresses.

## Relay for difficult networks (later)
Some mobile networks block direct connections. Coturn on a host with a public IP (see `../coturn/`) solves this:
set `DUALTALK_TURN_URLS` and `DUALTALK_TURN_SECRET`. Such a host may cost money, so it is not set up.
