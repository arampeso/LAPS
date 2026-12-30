"""@file config.py
@brief Servereinstellungen für LAPS.
"""

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    ki_anbindungen_aktiv: bool = False
    # backend/.env is for local development only and never part of the repository.
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Both values are public and also part of the frontend. Row level security in the
    # database decides who can read what. Override them to use another Supabase project.
    supabase_url: str = "https://tccrqppmonwwhpsqnwcd.supabase.co"
    supabase_publishable_key: str = "sb_publishable_DKuNunpsmE22F6g_UoxHnA_4bN86iOX"

    # Only for posts that go online by themselves, because nobody is logged in then. It bypasses
    # row level security, so it is never used for the request of a user.
    supabase_secret_key: SecretStr = SecretStr("")

    # Encrypts the access tokens of connected accounts.
    settings_encryption_key: SecretStr = SecretStr("")

    # The app of the operator at Meta. All companies log in to Instagram through it. The
    # configuration belongs to the app and says what LAPS asks for.
    meta_app_id: str = ""
    meta_app_secret: SecretStr = SecretStr("")
    meta_config_id: str = ""

    # Enable only after the platform_accounts migration.
    platform_accounts_enabled: bool = False
    platform_origin: str = ""
    facebook_client_id: str = ""
    facebook_client_secret: SecretStr = SecretStr("")
    linkedin_client_id: str = ""
    linkedin_client_secret: SecretStr = SecretStr("")
    google_client_id: str = ""
    google_client_secret: SecretStr = SecretStr("")
    tiktok_client_id: str = ""
    tiktok_client_secret: SecretStr = SecretStr("")
    threads_client_id: str = ""
    threads_client_secret: SecretStr = SecretStr("")

    # Makes the files searchable by meaning. Without a key, files are only searched by words.
    embedding_api_key: SecretStr = SecretStr("")
    embedding_base_url: str = "https://api.mistral.ai/v1"
    embedding_model: str = "mistral-embed"

    # The model of all agents. Only this address of Mistral promises to process requests in the
    # EU. Any other OpenAI-compatible API works as well. SecretStr keeps the key out of logs.
    llm_base_url: str = "https://api.eu.mistral.ai/v1"
    # A fixed version, because preview models may be trained with the data of customers.
    llm_model: str = "mistral-small-2603"
    llm_api_key: SecretStr = SecretStr("")


settings = Settings()
