from dataclasses import dataclass
import importlib.util
import time
import httpx

from chatapp.config import settings

_OLLAMA_CACHE_TTL_SECONDS = 15.0
_ollama_cache: tuple[float, str, set[str]] | None = None


@dataclass(frozen=True)
class ModelSpec:
    id: str
    label: str
    provider: str
    model_name: str
    context_window: int
    supports_tools: bool = True


def _has_value(val: str | None) -> bool:
    return bool(val and val.strip())


def _has_package(module_name: str) -> bool:
    return importlib.util.find_spec(module_name) is not None


def _get_ollama_installed_models() -> set[str]:
    """Fetch installed Ollama model names from /api/tags with a short TTL cache."""
    global _ollama_cache

    base_url = (settings.ollama_base_url or "http://localhost:11434").strip().rstrip("/")
    now = time.monotonic()

    if _ollama_cache is not None:
        cached_at, cached_url, cached_models = _ollama_cache
        if cached_url == base_url and (now - cached_at) < _OLLAMA_CACHE_TTL_SECONDS:
            return cached_models

    try:
        resp = httpx.get(f"{base_url}/api/tags", timeout=1.5)
        if resp.status_code == 200:
            installed = {
                str(m.get("name", "")).strip()
                for m in resp.json().get("models", [])
                if m.get("name")
            }
            _ollama_cache = (now, base_url, installed)
            return installed
    except Exception:
        pass

    _ollama_cache = (now, base_url, set())
    return set()


def _is_ollama_model_installed(model_name: str, installed: set[str]) -> bool:
    return model_name in installed or f"{model_name}:latest" in installed


def _parse_ollama_env_models() -> list[str]:
    raw = settings.ollama_model
    if not raw or not raw.strip():
        return []
    return [part.strip() for part in raw.split(",") if part.strip()]


def get_specs() -> list[ModelSpec]:
    specs: list[ModelSpec] = [
        ModelSpec("sarvam-105b", "Sarvam 105B", "sarvam", "sarvam-105b", 128_000),
        ModelSpec(
            "sarvam-105b-conversations",
            "Sarvam 105B Conversations",
            "sarvam",
            "sarvam-105b-conversations",
            32_000,
        ),
        ModelSpec("gpt-4o-mini", "OpenAI GPT-4o mini", "openai", "gpt-4o-mini", 128_000),
        ModelSpec("gpt-4o", "OpenAI GPT-4o", "openai", "gpt-4o", 128_000),
        ModelSpec(
            "llama-3.3-70b-versatile",
            "Groq · Llama 3.3 70B",
            "groq",
            "llama-3.3-70b-versatile",
            131_072,
        ),
        ModelSpec(
            "llama-3.1-8b-instant",
            "Groq · Llama 3.1 8B Instant",
            "groq",
            "llama-3.1-8b-instant",
            131_072,
        ),
        ModelSpec(
            "gemini-2.5-flash",
            "Gemini 2.5 Flash",
            "google",
            "gemini-2.5-flash",
            1_000_000,
        ),
        ModelSpec(
            "claude-3-5-sonnet-latest",
            "Claude 3.5 Sonnet",
            "anthropic",
            "claude-3-5-sonnet-latest",
            200_000,
        ),
    ]

    for ollama_name in _parse_ollama_env_models():
        specs.append(
            ModelSpec(
                id=f"ollama:{ollama_name}",
                label=f"Ollama · {ollama_name}",
                provider="ollama",
                model_name=ollama_name,
                context_window=32_000,
                supports_tools=True,
            )
        )

    return specs


def _check_availability(spec: ModelSpec, ollama_installed: set[str] | None = None) -> tuple[bool, str | None]:
    if spec.provider == "sarvam":
        if not _has_package("langchain_sarvam"):
            return False, "langchain-sarvam not installed"
        if not _has_value(settings.sarvam_api_key):
            return False, "SARVAM_API_KEY not configured"
        return True, None

    if spec.provider == "openai":
        if not _has_package("langchain_openai"):
            return False, "langchain-openai not installed"
        if not _has_value(settings.openai_api_key):
            return False, "OPENAI_API_KEY not configured"
        return True, None

    if spec.provider == "groq":
        if not _has_package("langchain_groq"):
            return False, "langchain-groq not installed"
        if not _has_value(settings.groq_api_key):
            return False, "GROQ_API_KEY not configured"
        return True, None

    if spec.provider == "google":
        if not _has_package("langchain_google_genai"):
            return False, "langchain-google-genai not installed"
        if not _has_value(settings.google_api_key):
            return False, "GOOGLE_API_KEY not configured"
        return True, None

    if spec.provider == "anthropic":
        if not _has_package("langchain_anthropic"):
            return False, "langchain-anthropic not installed"
        if not _has_value(settings.anthropic_api_key):
            return False, "ANTHROPIC_API_KEY not configured"
        return True, None

    if spec.provider == "ollama":
        if not _has_package("langchain_ollama"):
            return False, "langchain-ollama not installed"
        installed = ollama_installed if ollama_installed is not None else _get_ollama_installed_models()
        if not _is_ollama_model_installed(spec.model_name, installed):
            return False, f"Model '{spec.model_name}' not found on Ollama"
        return True, None

    return False, f"Unsupported provider: {spec.provider}"


def get_catalog() -> list[dict]:
    specs = get_specs()
    has_ollama = any(s.provider == "ollama" for s in specs)
    ollama_installed = _get_ollama_installed_models() if has_ollama else set()

    result = []
    for spec in specs:
        available, reason = _check_availability(spec, ollama_installed=ollama_installed)
        result.append(
            {
                "id": spec.id,
                "label": spec.label,
                "provider": spec.provider,
                "context_window": spec.context_window,
                "supports_tools": spec.supports_tools,
                "available": available,
                "reason": reason,
            }
        )
    return result


def get_default_model_id(catalog: list[dict] | None = None) -> str | None:
    items = catalog if catalog is not None else get_catalog()
    available_ids = {item["id"] for item in items if item["available"]}
    if not available_ids:
        return None

    configured = (settings.model_name or "").strip()
    if configured:
        if configured in available_ids:
            return configured
        if f"ollama:{configured}" in available_ids:
            return f"ollama:{configured}"

    for item in items:
        if item["available"]:
            return item["id"]
    return None


def resolve_available_model(model_id: str | None) -> ModelSpec:
    specs = get_specs()
    specs_by_id = {s.id: s for s in specs}

    if model_id and model_id.strip():
        candidate_id = model_id.strip()
        # Convenience: allow passing raw ollama model name if configured in OLLAMA_MODEL
        if candidate_id not in specs_by_id and f"ollama:{candidate_id}" in specs_by_id:
            candidate_id = f"ollama:{candidate_id}"

        spec = specs_by_id.get(candidate_id)
        if not spec:
            raise ValueError(f"Unknown model: '{model_id}'")

        available, reason = _check_availability(spec)
        if not available:
            raise ValueError(f"Model '{spec.id}' is unavailable: {reason}")
        return spec

    default_id = get_default_model_id()
    if not default_id or default_id not in specs_by_id:
        raise ValueError(
            "No AI models are currently available. Configure an API key or a running Ollama model in .env."
        )
    return specs_by_id[default_id]
