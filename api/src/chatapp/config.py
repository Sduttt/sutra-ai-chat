from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings (BaseSettings):
    sarvam_api_key: str
    model_name: str
    jwt_secret_key: str
    jwt_algorithm: str
    jwt_expire_minutes: int
    app_db_path:str = "data/app.sqlite"
    checkpoint_db_path: str = "data/checkpoints.sqlite"
    langchain_api_key: str
    langchain_trace_v2: bool = True
    langchain_project: str
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings=Settings()