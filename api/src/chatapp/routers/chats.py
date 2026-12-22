import json
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import select
from langchain_core.messages import AIMessageChunk

from chatapp.auth import get_current_user
from chatapp.db import get_session
from chatapp.models import User, Thread
from chatapp.schemas import ChatRequest, ChatResponse

router= APIRouter(prefix="/chat", tags=["chat"])

def _verify_thread_ownership(thread_id: str, user_id: str, session: Session) -> Thread:
    thread= session.scalar(select(Thread).where(Thread.thread_id == thread_id, Thread.user_id == user_id))

    if not thread:
        raise HTTPException (
            status_code= status.HTTP_404_NOT_FOUND,
            detail="Thread not found or access denied!"
        )
    return thread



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

    reply = result["messages"][-1].content

    return ChatResponse(thread_id=payload.thread_id, reply=reply)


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
        async for token, _metadata in agent.astream(
            {
                "messages": [{"role": "user", "content": payload.query}]
            },
            config= config,
            stream_mode="messages"
        ):
            if isinstance(token, AIMessageChunk) and token.content:
                yield f"data: {json.dumps({'token': token.content})}\n\n"
        yield "data: [DONE] \n\n"
    return StreamingResponse(event_generator(), media_type="text/event-stream")


