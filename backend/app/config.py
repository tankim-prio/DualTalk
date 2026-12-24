"""Runtime settings, read from environment variables (see .env.example)."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="DUALTALK_", extra="ignore")

    # Secret used to sign short-lived room tokens. Must be set outside development.
    token_secret: str = Field(default="dev-only-change-me", min_length=16)
    # As long as the room, so a phone can reconnect during a long call.
    token_ttl_seconds: int = 2 * 60 * 60
    room_ttl_seconds: int = 2 * 60 * 60
    max_rooms: int = 1000
    max_signal_bytes: int = 64 * 1024
    signal_rate_per_second: float = 20.0
    signal_burst: int = 60
    # Room creation and joining, per address.
    join_rate_per_second: float = 0.2
    join_burst: int = 20
    # Header holding the caller's address when a trusted proxy sets it; empty when there is no proxy.
    client_ip_header: str = ""
    stun_urls: list[str] = ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"]
    # Optional relay for networks that block direct connections (Coturn use-auth-secret).
    turn_urls: list[str] = []
    turn_secret: str = ""
    cors_origins: list[str] = []
    environment: str = "development"


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if settings.environment != "development" and settings.token_secret == "dev-only-change-me":
        raise RuntimeError("DUALTALK_TOKEN_SECRET must be set outside development")
    return settings
