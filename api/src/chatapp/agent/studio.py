from chatapp.agent.graph import build_agent
from chatapp.agent.registry import resolve_available_model

# Uses MODEL_NAME from .env (or falls back to the first available model)
spec = resolve_available_model(None)

# IMPORTANT: checkpointer=None — LangGraph Studio attaches its own
graph = build_agent(checkpointer=None, spec=spec)