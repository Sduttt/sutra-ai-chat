from chatapp.config import settings

def get_embeddings():
    provider=settings.embeddings_provider

    if provider=="ollama":
        from langchain_ollama import OllamaEmbeddings

        return OllamaEmbeddings(model=settings.embeddings_model, base_url=settings.ollama_base_url)

    if provider == "openai":
        from langchain_openai import OpenAIEmbeddings

        if not settings.openai_api_key:
            raise ValueError("OPENAI_API_KEY is required when EMBEDDING_PROVIDER=openai")
        return OpenAIEmbeddings(
            model=settings.embedding_model,
            api_key=settings.openai_api_key,
        )

    raise ValueError(f"Unsupported embeddings provider: {provider}")

def embed_document(document: list[str]) -> list[list[float]]:
    embeddings = get_embeddings()
    return embeddings.embed_documents(document)

def embed_query(query: str) -> list[float]:
    embeddings = get_embeddings()
    text=f"Search Query: {query}"
    return embeddings.embed_query(text)