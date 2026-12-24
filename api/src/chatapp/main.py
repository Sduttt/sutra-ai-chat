from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from psycopg_pool import AsyncConnectionPool

from chatapp.middleware import log_req_midddleware
from chatapp.config import settings
from chatapp.db import init_db

from chatapp.routers.auth import router as auth_router
from chatapp.routers.chats import router as chats_router
from chatapp.routers.models import router as models_router
from chatapp.routers.threads import router as threads_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()

    async with AsyncConnectionPool(
        conninfo=settings.database_url,
        max_size=10,
        kwargs={"autocommit": True},
    ) as pool:
        checkpointer = AsyncPostgresSaver(pool)
        await checkpointer.setup()

        app.state.checkpointer = checkpointer
        app.state.agents = {}
        yield


app = FastAPI(title="AI Chat APP", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.middleware("http")(log_req_midddleware)


@app.get("/health")
def health():
    return {"status": "ok"}


app.include_router(auth_router)
app.include_router(models_router)
app.include_router(threads_router)
app.include_router(chats_router)
