from pwdlib import PasswordHash
from chatapp.config import settings
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi import Depends, HTTPException, status
from datetime import datetime, timezone, timedelta
import jwt


password_hash=PasswordHash.recommended()

bearer_scheme= HTTPBearer()

def hash_password(plain_password: str) -> str:
    return password_hash.hash(plain_password)


def verify_password(plain_password: str, hash_password: str) -> bool:
    return password_hash.verify(plain_password, hash_password)


def create_access_tokken(user_id: str, email: str) -> str:
    expire=datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)

    payload= {"sub": user_id, "email": email, "exp": expire}

    return jwt.encode(payload=payload, key= settings.jwt_expire_minutes, algorithm=settings.jwt_algorithm )


def get_current_user(credentils: HTTPAuthorizationCredentials = Depends(bearer_scheme),) -> dict:
    token= credentils.credentials

    try:
        payload=jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm] )

        return {"id": payload["sub"], "email": payload["email"]}

    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_404_UNAUTHORIZED, detail="Invalid or Expired token!"
        )