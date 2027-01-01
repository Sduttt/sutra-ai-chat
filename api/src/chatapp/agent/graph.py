from langchain.agents import create_agent
from langchain.agents.middleware import SummarizationMiddleware

from chatapp.agent.llm import get_llm
from chatapp.agent.registry import ModelSpec, resolve_available_model
from chatapp.agent.tools import web_search, fetch_webpage, search_documents

SYSTEM_PROMPT = (
    "You are a helpful AI assistant. For recent events, live facts, or anything you are unsure about:\n"
    "1. Call web_search first.\n"
    "2. If the search snippets already fully answer the question, answer immediately.\n"
    "3. If snippets lack key details, call fetch_webpage on the single most authoritative URL from web_search.\n"
    "4. Only if that page lacks the answer or fails to load, call fetch_webpage on your second preferred URL (max 2 pages total).\n"
    "5. Always cite exact source titles and URLs as clickable markdown links ([Title](URL)). Never invent URLs.\n"
    "6. When the user asks about an uploaded file, document, PDF, or notes, call search_documents first and cite the filename and page number in your answer (e.g., report.pdf, p. 3). If search_documents fails to find the answer, say so.\n"
    "7. If you cannot find the answer after these steps, say 'I don't know' and do not make up an answer."
)


def build_agent(checkpointer, spec: ModelSpec):
    llm = get_llm(spec)
    tools = [web_search, fetch_webpage, search_documents] if spec.supports_tools else []
    return create_agent(
        model=llm,
        tools=tools,
        middleware=[
            SummarizationMiddleware(
                model=llm,
                trigger=("tokens", 4000),
                keep=("messages", 6),
            )
        ],
        system_prompt=SYSTEM_PROMPT,
        checkpointer=checkpointer,
    )


def get_agent_for_model(app, model_id: str | None) -> tuple[object, ModelSpec]:
    spec = resolve_available_model(model_id)
    agents: dict[str, object] = app.state.agents
    if spec.id not in agents:
        agents[spec.id] = build_agent(app.state.checkpointer, spec)
    return agents[spec.id], spec
