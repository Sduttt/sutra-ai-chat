from chatapp.agent.registry import ModelSpec, resolve_available_model
from chatapp.config import settings


def get_llm(spec: ModelSpec | None = None):
    target = spec if spec is not None else resolve_available_model(None)

    if target.provider == "sarvam":
        from langchain_sarvam import ChatSarvam

        return ChatSarvam(
            model=target.model_name,
            api_key=settings.sarvam_api_key,
            temperature=0.2,
        )

    if target.provider == "openai":
        from langchain_openai import ChatOpenAI

        return ChatOpenAI(
            model=target.model_name,
            api_key=settings.openai_api_key,
            temperature=0.2,
        )

    if target.provider == "groq":
        from langchain_groq import ChatGroq

        return ChatGroq(
            model=target.model_name,
            api_key=settings.groq_api_key,
            temperature=0.2,
        )

    if target.provider == "ollama":
        from langchain_ollama import ChatOllama

        return ChatOllama(
            model=target.model_name,
            base_url=(settings.ollama_base_url or "http://localhost:11434").strip().rstrip("/"),
            temperature=0.2,
        )

    if target.provider == "google":
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(
            model=target.model_name,
            google_api_key=settings.google_api_key,
            temperature=0.2,
        )

    if target.provider == "anthropic":
        from langchain_anthropic import ChatAnthropic

        return ChatAnthropic(
            model=target.model_name,
            api_key=settings.anthropic_api_key,
            temperature=0.2,
        )

    raise ValueError(f"Unsupported model provider: '{target.provider}'")
