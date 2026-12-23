from langchain.agents import create_agent
from langchain.agents.middleware import SummarizationMiddleware

from chatapp.agent.llm import get_llm
from chatapp.agent.tools import web_search

SYSTEM_PROMPT=("you are a helpful AI assistance. Provide the requested informations accurately, if you don't have the answer or your information is backdated, specially for new, latest events, live facts or things you are not sure about, then use web search tool and cite the source URL.")


def build_agent(checkpointer):
    return create_agent(
        model=get_llm(),
        tools=[web_search],
        middleware=[
            SummarizationMiddleware(
                model= get_llm(),
                trigger=("tokens", 4000),
                keep=("messages", 6)
            )
        ],
        system_prompt=SYSTEM_PROMPT,
        checkpointer=checkpointer
    )