from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session

from chatapp.config import settings


def _to_sqlalchemy_url(raw_url: str) -> str:
    if raw_url.startswith("postgres://"):
        return raw_url.replace("postgres://", "postgresql+psycopg://", 1)
    if raw_url.startswith("postgresql://"):
        return raw_url.replace("postgresql://", "postgresql+psycopg://", 1)
    return raw_url


# Use direct (unpooled) URL for DDL migrations & session-stateful workloads (LangGraph checkpointer).
# Fall back to DATABASE_URL when running against a standard standalone Postgres instance.
direct_database_url = (settings.database_url_unpooled or settings.database_url).strip()

# Use pooled URL for regular FastAPI request sessions.
engine = create_engine(
    _to_sqlalchemy_url(settings.database_url),
    pool_pre_ping=True,
    pool_recycle=300,  # Refresh connections cleanly after Neon scale-to-zero suspends
)


class Base(DeclarativeBase):
    pass


def init_db() -> None:
    """Create all SQLAlchemy tables on the direct (unpooled) connection."""
    import chatapp.models  # noqa: F401

    migration_engine = create_engine(
        _to_sqlalchemy_url(direct_database_url),
        pool_pre_ping=True,
    )
    try:
        Base.metadata.create_all(migration_engine)
    finally:
        migration_engine.dispose()


def get_session():
    """FastAPI dependency that yields a DB session per request."""
    with Session(engine) as session:
        yield session
