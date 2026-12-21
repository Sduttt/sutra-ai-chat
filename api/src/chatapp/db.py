from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session
from chatapp.config import settings

sa_url=settings.database_url.replace("postgresql://", "postgresql+psycopg://", 1)


engine=create_engine(
    sa_url,
    pool_pre_ping=True
)

class Base(DeclarativeBase):
    pass

def init_db() -> None:
    """Create all SQLAlchemy tables if they don't already exist."""
    import chatapp.models  # noqa: F401
    Base.metadata.create_all(engine)

def get_session():
    """FastAPI dependency that yields a DB session per request."""
    with Session(engine) as session:
        yield session