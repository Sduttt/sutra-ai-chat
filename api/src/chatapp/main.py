from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from chatapp.middleware import log_req_midddleware

app = FastAPI(title="AI Chat APP", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.middleware("http")(log_req_midddleware)


@app.get("/health")
def health():
    return {"status": "ok"}

