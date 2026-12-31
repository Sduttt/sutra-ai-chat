from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from psycopg_pool import AsyncConnectionPool

from chatapp.middleware import log_req_midddleware
from chatapp.config import settings
from chatapp.db import direct_database_url, init_db

from chatapp.routers.auth import router as auth_router
from chatapp.routers.chats import router as chats_router
from chatapp.routers.models import router as models_router
from chatapp.routers.threads import router as threads_router
from chatapp.routers.documents import router as documents_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()

    async with AsyncConnectionPool(
        conninfo=direct_database_url,
        max_size=10,
        kwargs={"autocommit": True},
    ) as pool:
        checkpointer = AsyncPostgresSaver(pool)
        await checkpointer.setup()

        app.state.checkpointer = checkpointer
        app.state.agents = {}
        yield


app = FastAPI(title="AI Chat APP", version="1.0.0", lifespan=lifespan)

allowed_origins = [
    origin.strip().rstrip("/")
    for origin in settings.cors_origins.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "X-Process-Time-Ms"],
)

app.middleware("http")(log_req_midddleware)


@app.get("/health")
def health():
    return {"status": "ok"}


app.include_router(auth_router)
app.include_router(models_router)
app.include_router(threads_router)
app.include_router(chats_router)
app.include_router(documents_router)