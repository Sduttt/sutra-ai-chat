from fastapi import Request
import uuid
import time

async def log_req_midddleware (request: Request, call_next):
    request_id = str(uuid.uuid4())[:8]
    start=time.perf_counter()

    response = await call_next(request)

    duration_ms= round((time.perf_counter() - start) * 1000, 2)

    response.headers["X-Request-ID"] = request_id
    response.headers["X-Process-Time-Ms"] = str(duration_ms)
    print(f"[{request_id}]  {request.method}  {request.url.path} -> {response.status_code} ({duration_ms}ms)")

    return response