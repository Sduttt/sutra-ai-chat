from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select
from chatapp.auth import hash_password, verify_password, create_access_token, get_current_user
from chatapp.db import get_session
from chatapp.models import User
from chatapp.schemas import LoginRequest, RegisterRequest, ToenResponse, UserResponse


router = APIRouter(prefix="/auth", tags=["Auth"])

@router.post("/register", response_model=UserResponse,status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, session: Session=Depends(get_session)):
    email = payload.email.lower().strip()
    existing = session.scalar(select(User).where(User.email == email))

    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered!"
        )
    user = User(email = email, hashed_password = hash_password(payload.password))

    session.add(user)
    session.commit()
    session.refresh(user)

    return user

@router.post("/login", response_model=ToenResponse)
def login(payload: LoginRequest, session: Session=Depends(get_session)):
    email=payload.email.lower().strip()
    user= session.scalar(select(User).where(User.email==email))

    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    access_token= create_access_token(user_id=user.id, email=user.email)
    return ToenResponse(access_toen=access_token)

@router.get("/me", response_model=UserResponse)
def get_user(current_user: User = Depends(get_current_user)):
    return current_user