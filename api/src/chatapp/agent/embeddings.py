from chatapp.config import settings


def get_embeddings():
    provider = settings.embedding_provider.strip().lower()

    if provider == "ollama":
        from langchain_ollama import OllamaEmbeddings

        return OllamaEmbeddings(
            model=settings.embedding_model,
            base_url=(settings.ollama_base_url or "http://localhost:11434").strip().rstrip("/"),
        )

    if provider == "openai":
        from langchain_openai import OpenAIEmbeddings

        if not settings.openai_api_key:
            raise ValueError("OPENAI_API_KEY is required when EMBEDDING_PROVIDER=openai")
        return OpenAIEmbeddings(
            model=settings.embedding_model,
            api_key=settings.openai_api_key,
        )

    raise ValueError(f"Unsupported embedding provider: '{provider}'")


def embed_documents(documents: list[str]) -> list[list[float]]:
    embeddings = get_embeddings()
    if settings.embedding_provider.strip().lower() == "ollama" and "nomic" in settings.embedding_model.lower():
        documents = [f"search_document: {d}" for d in documents]
    return embeddings.embed_documents(documents)


def embed_query(query: str) -> list[float]:
    embeddings = get_embeddings()
    text = query
    if settings.embedding_provider.strip().lower() == "ollama" and "nomic" in settings.embedding_model.lower():
        text = f"search_query: {query}"
    return embeddings.embed_query(text)
