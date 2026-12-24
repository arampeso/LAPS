from pydantic import SecretStr
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Both values are public and also part of the frontend. Row level security in the
    # database decides who can read what. Override them to use another Supabase project.
    supabase_url: str = "https://tccrqppmonwwhpsqnwcd.supabase.co"
    supabase_publishable_key: str = "sb_publishable_DKuNunpsmE22F6g_UoxHnA_4bN86iOX"

    # Any provider with an OpenAI-compatible API. The key is secret and only ever set
    # as an environment variable. SecretStr keeps it out of logs.
    llm_base_url: str = ""
    llm_model: str = ""
    llm_api_key: SecretStr = SecretStr("")


settings = Settings()
