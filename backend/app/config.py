from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="LAPS_", env_file=".env")

    database_url: str
    # Only disable for local development without HTTPS.
    cookie_secure: bool = True
    session_days: int = 7
    # Built frontend. In development Vite serves it instead.
    frontend_dir: Path | None = None


settings = Settings()  # type: ignore[call-arg]  # database_url comes from the environment
