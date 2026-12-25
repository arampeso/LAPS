from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # backend/.env is for local development only and never part of the repository.
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Both values are public and also part of the frontend. Row level security in the
    # database decides who can read what. Override them to use another Supabase project.
    supabase_url: str = "https://tccrqppmonwwhpsqnwcd.supabase.co"
    supabase_publishable_key: str = "sb_publishable_DKuNunpsmE22F6g_UoxHnA_4bN86iOX"

    # Only for posts that go online by themselves, because nobody is logged in then. It bypasses
    # row level security, so it is never used for the request of a user.
    supabase_secret_key: SecretStr = SecretStr("")

    # Encrypts the API keys and the access tokens of connected accounts.
    settings_encryption_key: SecretStr = SecretStr("")

    # Makes the files searchable by meaning. One central key, independent of the chat provider
    # of a company. Without it, files are only searched by words.
    embedding_api_key: SecretStr = SecretStr("")
    embedding_base_url: str = "https://api.mistral.ai/v1"
    embedding_model: str = "mistral-embed"

    # Used for companies without an own API key. Any provider with an OpenAI-compatible API,
    # for example Ollama. SecretStr keeps the key out of logs.
    llm_base_url: str = ""
    llm_model: str = ""
    llm_api_key: SecretStr = SecretStr("")


settings = Settings()
