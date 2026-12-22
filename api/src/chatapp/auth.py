from pwdlib import PasswordHash
from chatapp.config import settings
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi import Depends, HTTPException, status
from datetime import datetime, timezone, timedelta
import jwt
from sqlalchemy import select
from sqlalchemy.orm import Session
from chatapp.models import User
from chatapp.db import get_session

password_hash=PasswordHash.recommended()

bearer_scheme= HTTPBearer()

def hash_password(plain_password: str) -> str:
    return password_hash.hash(plain_password)


def verify_password(plain_password: str, hash_password: str) -> bool:
    return password_hash.verify(plain_password, hash_password)


def create_access_token(user_id: str, email: str) -> str:
    expire=datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)

    payload= {"sub": user_id, "email": email, "exp": expire}

    return jwt.encode(payload=payload, key= settings.jwt_secret_key, algorithm=settings.jwt_algorithm )


def get_current_user(credentils: HTTPAuthorizationCredentials = Depends(bearer_scheme), session: Session = Depends(get_session)) -> User:
    token= credentils.credentials

    try:
        payload=jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm] )

        user_id: str | None = payload.get("sub")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token"
            )

        # return {"id": payload["sub"], "email": payload["email"]}

    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token Expired!"
        )

    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token",
        )

    user = session.scalar(select(User).where(User.id == user_id))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    return user