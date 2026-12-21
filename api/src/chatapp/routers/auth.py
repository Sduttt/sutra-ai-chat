from pydantic import BaseModel, EmailStr, Field
from fastapi import APIRouter, Depends, HTTPException, status

from chatapp.auth import hash_password, verify_password, create_access_tokken, get_current_user
from chatapp.db import get_session
from chatapp.models import User
from chatapp.schemas import LoginRequest, RegisterRequest, ToenResponse, UserResponse