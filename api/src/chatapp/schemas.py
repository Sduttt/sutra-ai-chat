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
    token_type: str = "bearer"

class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str


# Model Schemas

class ModelInfo(BaseModel):
    id: str
    label: str
    provider: str
    context_window: int
    supports_tools: bool = True
    available: bool
    reason: str | None = None


class ModelsResponse(BaseModel):
    default_model: str | None = None
    models: list[ModelInfo]


# Thread Schemas

class ThreadCreateRequest(BaseModel):
    title: str = Field(default="New Chat", max_length=100)

class ThreadResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    thread_id: str
    title: str
    created_at: datetime


# Chat Schemas

class ChatRequest(BaseModel):
    thread_id: str
    query: str = Field(min_length=1)
    model: str | None = None


class UsageInfo(BaseModel):
    input_token: int
    output_token: int
    total_tokens: int
    context_window: int | None = None
    context_used_pct: float | None = None


class SourceInfo(BaseModel):
    title: str
    url: str


class ChatResponse(BaseModel):
    thread_id: str
    reply: str
    model: str | None = None
    usage: UsageInfo | None = None
    sources: list[SourceInfo] = []

class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    document_id: str
    filename: str
    chunk_count: int
    created_at: datetime