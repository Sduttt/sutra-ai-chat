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

#TODO: Threads pending