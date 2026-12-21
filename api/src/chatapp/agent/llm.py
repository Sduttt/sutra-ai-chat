from langchain_sarvam import ChatSarvam
from chatapp.config import settings

def get_llm() -> ChatSarvam:
    return ChatSarvam(
        model=settings.model_name,
        api_key=settings.sarvam_api_key,
        temperature=0.2
    )