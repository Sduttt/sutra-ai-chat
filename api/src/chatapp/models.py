import uuid
from datetime import datetime, timezone
from sqlalchemy import ForeignKey,String
from sqlalchemy.orm import Mapped, mapped_column
from chatapp.db import Base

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
