from pydantic import BaseModel, EmailStr, Field, ConfigDict
from datetime import datetime

# Auth Schemas

class RegisterRequest(BaseModel):
    # TODO: Add name and age
    email: EmailStr
    password: str = Field(min_length=8)

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class ToenResponse(BaseModel):
    access_toen: str
    token_type:str = "bearer"

class UserResponse(BaseModel): 
    model_config= ConfigDict(from_attributes=True)

    id: str
    email: str



class ThreadCreateRequest(BaseModel):
    title: str = Field(default="New Chat", max_length=100)

class ThreadResponse(BaseModel):
    model_config= ConfigDict(from_attributes=True)

    thread_id: str
    title: str
    created_at: datetime

class ChatRequest(BaseModel):
    thread_id: str
    query: str = Field(min_length=1)


class UsageInfo(BaseModel):
    input_token: int
    output_token: str
    total_tokens: int
    context_window: int|None = None
    context_used_pct: float|None = None


class ChatResponse(BaseModel):
    thread_id: str
    reply: str
    usage: UsageInfo|None = None