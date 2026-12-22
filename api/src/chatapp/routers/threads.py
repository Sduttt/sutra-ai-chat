from fastapi import APIRouter, Depends, HTTPException, status

from sqlalchemy.orm import Session
from sqlalchemy import select

from chatapp.schemas import ThreadResponse, ThreadCreateRequest
from chatapp.models import User, Thread
from chatapp.auth import get_current_user, get_session



router= APIRouter(prefix="/threads", tags=["Threads"])

@router.post('', response_model=ThreadResponse, status_code=status.HTTP_201_CREATED)
def create_thread(
    payload: ThreadCreateRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    thread= Thread(
        user_id= current_user.id, 
        title=payload.title
    )

    session.add(thread)
    session.commit()
    session.refresh(thread)

    return thread

@router.get("", response_model=list[ThreadResponse])
def list_threads(
    current_user: User = Depends(get_current_user),
    session: Session =  Depends(get_session)
):
    stmt= (
        select(Thread)
        .where(Thread.user_id==current_user.id)
        .order_by(Thread.created_at.desc())
    )

    return list(session.scalars(stmt).all())

@router.delete("/{thread_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_thread(
    thread_id: str,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    thread= session.scalar(select(Thread).where(Thread.thread_id==thread_id, Thread.user_id==current_user.id))
    if not thread:
        raise HTTPException(
            status_code= status.HTTP_404_NOT_FOUND,
            detail="Thread not found!"
        )
    
    session.delete(thread)
    session.commit()
    