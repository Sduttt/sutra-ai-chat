import uuid
from datetime import datetime, timezone
from sqlalchemy import ForeignKey,String, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column
from chatapp.db import Base
from chatapp.config import settings
from pgvector.sqlalchemy import Vector

class User(Base):
    __tablename__="users"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda:str(uuid.uuid4()))
    email: Mapped[str] = mapped_column(String, unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[datetime]  = mapped_column(default=lambda: datetime.now(timezone.utc))

class Thread(Base):
    __tablename__="threads"

    thread_id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(100), default="New Chat", nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=lambda:datetime.now(timezone.utc))

class Document(Base):
    __tablename__="documents"

    document_id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    thread_id: Mapped[str] = mapped_column(ForeignKey("threads.thread_id", ondelete="CASCADE"), index=True, nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    chunk_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=lambda:datetime.now(timezone.utc))


class DocumentChunk(Base):
    __tablename__="document_chunks"

    chunk_id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.document_id", ondelete="CASCADE"), index=True, nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    page_number: Mapped[int | None] = mapped_column(Integer, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    embedding: Mapped[list[float]] = mapped_column(Vector(settings.embedding_dims), nullable=False)
    