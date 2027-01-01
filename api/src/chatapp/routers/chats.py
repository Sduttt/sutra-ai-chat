import json
import re
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import select
from langchain_core.messages import AIMessageChunk, HumanMessage, ToolMessage

from chatapp.agent.graph import get_agent_for_model
from chatapp.auth import get_current_user
from chatapp.db import get_session
from chatapp.models import User, Thread
from chatapp.schemas import ChatRequest, ChatResponse, SourceInfo, UsageInfo
from chatapp.agent.tools import reset_turn_fetch_state


router = APIRouter(prefix="/chat", tags=["chat"])

_TITLE_RE = re.compile(r"^Title:\s*(.+?)\s*$", re.MULTILINE)
_URL_RE = re.compile(r"^URL:\s*(https?://\S+)\s*$", re.MULTILINE)


def _extract_sources(content: object) -> list[dict]:
    """Extract deduplicated {title, url} pairs from web_search ToolMessage output."""
    text = content if isinstance(content, str) else str(content or "")
    if not text:
        return []

    sources: list[dict] = []
    seen: set[str] = set()
    for block in re.split(r"\n\s*\n", text):
        url_match = _URL_RE.search(block)
        if not url_match:
            continue
        url = url_match.group(1).strip()
        if url in seen:
            continue
        seen.add(url)
        title_match = _TITLE_RE.search(block)
        title = title_match.group(1).strip() if title_match else url
        sources.append({"title": title, "url": url})
    return sources


def _collect_turn_sources(messages: list) -> list[dict]:
    """Collect sources only from ToolMessages produced after the latest HumanMessage."""
    last_human_idx = -1
    for i, msg in enumerate(messages):
        if isinstance(msg, HumanMessage):
            last_human_idx = i

    relevant = messages[last_human_idx + 1 :] if last_human_idx >= 0 else messages
    seen: set[str] = set()
    collected: list[dict] = []
    for msg in relevant:
        if isinstance(msg, ToolMessage):
            for src in _extract_sources(msg.content):
                if src["url"] not in seen:
                    seen.add(src["url"])
                    collected.append(src)
    return collected


def _verify_thread_ownership(thread_id: str, user_id: str, session: Session) -> Thread:
    thread = session.scalar(
        select(Thread).where(Thread.thread_id == thread_id, Thread.user_id == user_id)
    )

    if not thread:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Thread not found or access denied!",
        )
    return thread


def _build_usage(usage_meta: dict | None, context_window: int | None) -> UsageInfo | None:
    if not usage_meta:
        return None

    input_tokens = int(usage_meta.get("input_tokens", 0) or 0)
    output_tokens = int(usage_meta.get("output_tokens", usage_meta.get("output", 0)) or 0)
    total = int(usage_meta.get("total_tokens", 0) or (input_tokens + output_tokens))
    pct = round((total / context_window) * 100, 2) if context_window else None

    return UsageInfo(
        input_token=input_tokens,
        output_token=output_tokens,
        total_tokens=total,
        context_window=context_window,
        context_used_pct=pct,
    )


def _resolve_agent(request: Request, model_id: str | None):
    try:
        return get_agent_for_model(request.app, model_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.post("", response_model=ChatResponse)
async def chat(
    payload: ChatRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    _verify_thread_ownership(payload.thread_id, current_user.id, session)

    agent, spec = _resolve_agent(request, payload.model)
    reset_turn_fetch_state(user_id=current_user.id, thread_id=payload.thread_id)
    config = {
        "configurable": {"thread_id": payload.thread_id},
        "recursion_limit": 12,  # Safety net against infinite tool loops
    }

    try:
        result = await agent.ainvoke(
            {"messages": [{"role": "user", "content": payload.query}]},
            config=config,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Model '{spec.id}' failed: {exc}",
        ) from exc

    last_msg = result["messages"][-1]
    reply = last_msg.content
    usage = _build_usage(getattr(last_msg, "usage_metadata", None), spec.context_window)
    sources = _collect_turn_sources(result["messages"])

    return ChatResponse(
        thread_id=payload.thread_id,
        reply=reply,
        model=spec.id,
        usage=usage,
        sources=[SourceInfo(**s) for s in sources],
    )


@router.post("/stream")
async def chat_stream(
    payload: ChatRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    _verify_thread_ownership(
        thread_id=payload.thread_id, user_id=current_user.id, session=session
    )

    agent, spec = _resolve_agent(request, payload.model)
    config = {
        "configurable": {"thread_id": payload.thread_id},
        "recursion_limit": 12,  # Safety net against infinite tool loops
    }

    async def event_generator():
        # Reset inside the generator so it executes in the streaming task's context
        reset_turn_fetch_state(user_id=current_user.id, thread_id=payload.thread_id)
        last_usage = None
        seen_urls: set[str] = set()
        collected_sources: list[dict] = []
        try:
            async for token, _metadata in agent.astream(
                {"messages": [{"role": "user", "content": payload.query}]},
                config=config,
                stream_mode="messages",
            ):
                if isinstance(token, ToolMessage):
                    new_sources = [
                        src
                        for src in _extract_sources(token.content)
                        if src["url"] not in seen_urls
                    ]
                    if new_sources:
                        for src in new_sources:
                            seen_urls.add(src["url"])
                            collected_sources.append(src)
                        yield f"data: {json.dumps({'sources': collected_sources})}\n\n"
                elif isinstance(token, AIMessageChunk):
                    if token.usage_metadata:
                        last_usage = token.usage_metadata
                    if token.content:
                        yield f"data: {json.dumps({'token': token.content})}\n\n"

            usage = _build_usage(last_usage, spec.context_window)
            if usage:
                yield f"data: {json.dumps({'model': spec.id, 'usage': usage.model_dump()})}\n\n"
        except Exception as exc:
            yield f"data: {json.dumps({'error': f'Model {spec.id} failed: {exc}'})}\n\n"
        finally:
            yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
