from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Both values are public and also part of the frontend. Row level security in the
    # database decides who can read what. Override them to use another Supabase project.
    supabase_url: str = "https://tccrqppmonwwhpsqnwcd.supabase.co"
    supabase_publishable_key: str = "sb_publishable_DKuNunpsmE22F6g_UoxHnA_4bN86iOX"


settings = Settings()
