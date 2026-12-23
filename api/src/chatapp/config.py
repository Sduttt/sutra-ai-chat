from pydantic_settings import BaseSettings, SettingsConfigDict
import os

class Settings (BaseSettings):
    sarvam_api_key: str
    model_name: str
    jwt_secret_key: str
    jwt_algorithm: str
    jwt_expire_minutes: int
    langchain_api_key: str
    langchain_tracing_v2: bool = True
    langchain_project: str
    database_url:str
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings=Settings()


os.environ["LANGCHAIN_TRACING_V2"] = "true" if settings.langchain_tracing_v2 else "false"
os.environ["LANGCHAIN_API_KEY"] = settings.langchain_api_key
os.environ["LANGCHAIN_PROJECT"] = settings.langchain_project