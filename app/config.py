from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    openai_api_key: str

    chat_model: str = "gpt-4.1-mini"
    embed_model: str = "text-embedding-3-small"

    chunk_size: int = 500
    chunk_overlap: int = 100
    top_k: int = 4
    max_history_tokens: int = 2000

    upload_dir: Path = BASE_DIR / "uploads"
    chroma_dir: Path = BASE_DIR / "chroma_db"
    sqlite_path: Path = BASE_DIR / "chatbot.db"

    max_upload_mb: int = 20
    cors_origins: list[str] = ["http://localhost:5173"]

    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env")


settings = Settings()
