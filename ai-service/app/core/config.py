from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "Cerebral-Voice AI Service"
    app_env: str = "local"
    stream_token_secret: str = "dev_stream_token_secret_change_in_prod_32chars"
    internal_api_secret: str = "dev_internal_api_secret_change_in_prod_32chars"
    laravel_internal_url: str = "http://localhost:8000/api/internal/v1"
    audio_target_sample_rate: int = 16000
    audio_window_ms: int = 1000
    audio_hop_ms: int = 500
    model_version: str = "cva-mvp-0.1-baseline"

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()
