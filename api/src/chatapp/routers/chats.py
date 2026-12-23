import json
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import select
from langchain_core.messages import AIMessageChunk

from chatapp.auth import get_current_user
from chatapp.db import get_session
from chatapp.models import User, Thread
from chatapp.schemas import ChatRequest, ChatResponse, UsageInfo
from chatapp.config import settings

MODEL_CONTEXT_WINDOWS = {
    "sarvam-105b": 128_000,
    "sarvam-105b-conversations": 32_000,
}

router= APIRouter(prefix="/chat", tags=["chat"])

def _verify_thread_ownership(thread_id: str, user_id: str, session: Session) -> Thread:
    thread= session.scalar(select(Thread).where(Thread.thread_id == thread_id, Thread.user_id == user_id))

    if not thread:
        raise HTTPException (
            status_code= status.HTTP_404_NOT_FOUND,
            detail="Thread not found or access denied!"
        )
    return thread

def _build_usage(usage_meta:dict | None) -> UsageInfo | None:
    if not usage_meta:
        return None

    total = usage_meta.get("total_tokens", 0)
    window = MODEL_CONTEXT_WINDOWS.get(settings.model_name)
    pct = round((total / window) * 100, 2) if window else None

    return UsageInfo(
        input_token= usage_meta.get("input_tokens", 0),
        output_token= usage_meta.get("output", 0),
        total_tokens=total,
        context_window=window,
        context_used_pct=pct
    )

@router.post("", response_model=ChatResponse)
async def chat(
    payload: ChatRequest,
    request: Request,
    current_user: User= Depends(get_current_user),
    session: Session = Depends(get_session)
):
    _verify_thread_ownership(payload.thread_id, current_user.id, session)

    agent= request.app.state.agent

    config = {"configurable" : {"thread_id" : payload.thread_id}}

    result = await agent.ainvoke(
        {"messages": [{"role": "user", "content": payload.query}]},
        config= config
    )

    last_msg = result["messaghes"][-1]

    reply = last_msg.content

    usage = _build_usage((last_msg, "usage_metadata", None))

    return ChatResponse(thread_id=payload.thread_id, reply=reply, usage=usage)


@router.post("/stream")
async def chat_stream(
    payload: ChatRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: Session =  Depends(get_session)
):
    _verify_thread_ownership(thread_id=payload.thread_id, user_id=current_user.id, session=session)

    agent= request.app.state.agent

    config = {"configurable" : {"thread_id" : payload.thread_id}}

    async def event_generator():
        last_usage=None
        async for token, _metadata in agent.astream(
            {
                "messages": [{"role": "user", "content": payload.query}]
            },
            config= config,
            stream_mode="messages"
        ):
            if isinstance(token, AIMessageChunk):
                if token.usage_metadata:
                    last_usage = token.usage_metadata
                if token.content:
                    yield f"data: {json.dumps({'token': token.content})}\n\n"

        usage= _build_usage(last_usage)
        if usage:
            yield f"data: {json.dumps({'usage': usage.model_dump()})}\n\n"
        yield "data: [DONE] \n\n"
    return StreamingResponse(event_generator(), media_type="text/event-stream")


