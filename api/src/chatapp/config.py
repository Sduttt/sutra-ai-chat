from pydantic_settings import BaseSettings, SettingsConfigDict
import os


class Settings(BaseSettings):
    # Default model ID (optional; falls back to first available model)
    model_name: str | None = None

    # Provider API keys (optional; models are enabled only when configured)
    sarvam_api_key: str | None = None
    openai_api_key: str | None = None
    groq_api_key: str | None = None
    google_api_key: str | None = None
    anthropic_api_key: str | None = None

    # Local Ollama config
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str | None = None

    # Auth
    jwt_secret_key: str
    jwt_algorithm: str
    jwt_expire_minutes: int

    # Embeddings (RAG)
    embedding_provider: str = "ollama"       # "ollama" or "openai"
    embedding_model: str = "nomic-embed-text"
    embedding_dims: int = 768                # 1536 for text-embedding-3-small

    # LangSmith tracing (optional when disabled)
    langchain_api_key: str | None = None
    langchain_tracing_v2: bool = False
    langchain_project: str | None = None

    # CORS (comma-separated allowed frontend origins, e.g. https://your-site.netlify.app)
    cors_origins: str = "http://localhost:3000,http://localhost:5173"

    # Database (pooled for app queries; unpooled/direct for DDL & LangGraph checkpointer)
    database_url: str
    database_url_unpooled: str | None = None

    model_config = SettingsConfigDict(env_file=("../.env.local", ".env"), extra="ignore")


settings = Settings()

if settings.langchain_tracing_v2 and settings.langchain_api_key:
    os.environ["LANGCHAIN_TRACING_V2"] = "true"
    os.environ["LANGCHAIN_API_KEY"] = settings.langchain_api_key
    if settings.langchain_project:
        os.environ["LANGCHAIN_PROJECT"] = settings.langchain_project
else:
    os.environ["LANGCHAIN_TRACING_V2"] = "false"
