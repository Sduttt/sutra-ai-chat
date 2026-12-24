# Sutra — Full-Stack Multi-Model AI Chat Studio

A full-stack AI chat monorepo pairing a **FastAPI + LangGraph + PostgreSQL** backend (`api/`) with **Sutra**, an editorial **React + TypeScript + Vite** frontend (`fe/`).

Switch seamlessly between **Sarvam**, **OpenAI**, **Groq**, **Google Gemini**, **Anthropic Claude**, and local **Ollama** models inside the same thread—with shared persistent memory, live web search + webpage scraping, verified clickable citations, SSE token streaming, and real-time context-window telemetry.

---

## Key Features

### Backend (`api/`)
- **Authentication & Security**: User registration, login, **Argon2** password hashing (`pwdlib`), **JWT Bearer** tokens (`pyjwt`), and strict per-user thread ownership checks.
- **Multi-Model Registry (`GET /models`)**: Dynamic catalog that enables models **only when** their API key and Python package are present (or, for Ollama, when the configured model is actually installed on your local Ollama server). Uses a 15-second TTL cache for `/api/tags` checks and lazy per-model agent caching.
- **Shared Persistent Memory**: All model agents share a single **PostgreSQL 16** `AsyncPostgresSaver` LangGraph checkpointer keyed by `thread_id`, so switching models mid-conversation preserves full context.
- **Automatic Summarization**: `SummarizationMiddleware` compacts older thread history at `4,000` tokens while keeping the last `6` messages verbatim.
- **Web Search + Safe Webpage Scraping**:
  - `web_search` via DuckDuckGo (`ddgs`) returns titles, snippets, and URLs.
  - `fetch_webpage` via `httpx` + `trafilatura` reads the top preferred link(s) when snippets aren't enough—**strictly capped at 2 pages per turn** (async-safe mutable `ContextVar`), **allowlisted only to URLs returned by `web_search`**, guarded against **SSRF** (blocks private/loopback/link-local IPs), timed out at `7s`, and truncated to `3,500` chars.
- **Verified Source Citations**: Extracts `{title, url}` directly from `ToolMessage` outputs and emits them via both `POST /chat` (`sources`) and SSE (`data: {"sources": [...]}`), guaranteeing clickable citations even with smaller local models.
- **Streaming & Standard Chat**: Real-time SSE token streaming (`POST /chat/stream`) with structured error events + `[DONE]`, plus standard JSON (`POST /chat`), both reporting per-model `UsageInfo` (`input_token`, `output_token`, `total_tokens`, `context_window`, `context_used_pct`).
- **Observability Middleware**: Adds `X-Request-ID` and `X-Process-Time-Ms` headers to every HTTP response.

### Frontend (`fe/`)
- **Warm Editorial Workspace**: Dual themes—**Obsidian Ink** (dark) and **Paper** (light)—with `Instrument Serif`, `Plus Jakarta Sans`, and `JetBrains Mono`.
- **Auth Studio**: Split-screen Sign In / Create Account experience with password strength meter, live `/health` pulse, and automatic `401` session expiration handling.
- **Thread Loom Sidebar**: Create, search/filter, time-group (`Today`, `Yesterday`, `Previous 7 Days`, `Older`), inline rename (local display label), and inline delete confirmation.
- **Model Picker & Transport Switcher**: Switch between available models (unavailable models shown dimmed with their backend reason), refresh availability on demand, and toggle between **SSE Stream** (`/chat/stream`) and **JSON** (`/chat`).
- **Rich Markdown & Citations**: GFM markdown (`remark-gfm`), syntax-highlighted code blocks (`highlight.js`) with one-click copy, and merged clickable source citation chips below every web-grounded answer.
- **Context & Telemetry Inspector (`⌘B` / `Ctrl+B`)**: Animated radial context-window gauge, stacked Input / Output / Free headroom bar, auto-summarization meter (`4,000` token trigger), per-turn token growth sparkline, live **Middleware Trace** (`X-Request-ID`, `X-Process-Time-Ms`), and **Markdown / JSON export**.
- **Command Palette (`⌘K` / `Ctrl+K`)**: Keyboard-first launcher for threads, models, themes, inspector, transport, export, and sign out.

---

## Project Structure

```text
ChatApp/
├── docker-compose.yml          # Local PostgreSQL 16 (host port 5435)
├── api/                        # FastAPI + LangGraph backend (uv)
│   ├── .env                    # Secrets & model config (gitignored)
│   ├── pyproject.toml
│   └── src/chatapp/
│       ├── config.py           # Pydantic BaseSettings
│       ├── db.py               # SQLAlchemy 2.0 engine & sessions
│       ├── models.py           # User & Thread tables
│       ├── schemas.py          # Pydantic v2 request/response models
│       ├── auth.py             # Argon2 hashing, JWT, get_current_user
│       ├── middleware.py       # Request ID & timing middleware
│       ├── main.py             # FastAPI app, lifespan, CORS, routers
│       ├── agent/
│       │   ├── registry.py     # ModelSpec catalog & availability checks
│       │   ├── llm.py          # Multi-provider LangChain LLM factory
│       │   ├── tools.py        # web_search & fetch_webpage (max 2, SSRF-safe)
│       │   └── graph.py        # Agent factory & per-model cache
│       └── routers/
│           ├── auth.py         # /auth/register, /auth/login, /auth/me
│           ├── models.py       # /models
│           ├── threads.py      # /threads (POST, GET, DELETE)
│           └── chats.py        # /chat, /chat/stream
└── fe/                         # React 19 + TypeScript + Vite + Tailwind v4
    ├── .env.example
    ├── vite.config.ts          # Dev proxy (/api -> http://127.0.0.1:8000)
    └── src/
        ├── App.tsx
        ├── types.ts
        ├── index.css
        ├── lib/                # api.ts, storage.ts, tokens.ts, date.ts
        └── components/         # AuthScreen, Sidebar, ModelPicker, Composer,
                                # MessageBubble, MarkdownMessage, ContextInspector,
                                # ContextGauge, EmptyStage, CommandPalette, Toast, Logo
```

---

## Prerequisites

- **Docker** (for local PostgreSQL 16) — or any external PostgreSQL URL
- **Python 3.14+** and **[uv](https://docs.astral.sh/uv/)**
- **Node.js 20+** and **npm**
- *(Optional)* **[Ollama](https://ollama.com/)** for running local models
- At least one cloud API key (e.g., Sarvam, OpenAI, Groq) **or** a running Ollama model

---

## Setup Instructions

### 1. Start PostgreSQL

From the repository root:

```bash
docker compose up -d
```

This starts `postgres:16-alpine` (`ai_chat_postgres`) on **`localhost:5435`**.

---

### 2. Configure & Run the Backend (`api/`)

```bash
cd api
uv sync
```

Create `api/.env`:

```env
# Default model ID (optional; falls back to the first available model)
MODEL_NAME=sarvam-105b

# Cloud API keys (leave blank to disable that provider)
SARVAM_API_KEY=your_sarvam_api_key
OPENAI_API_KEY=
GROQ_API_KEY=
GOOGLE_API_KEY=
ANTHROPIC_API_KEY=

# Local Ollama (optional — supports comma-separated model names)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:3b

# Auth
JWT_SECRET_KEY=replace_with_a_long_random_secret
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=1440

# Database (matches docker-compose.yml)
DATABASE_URL=postgresql://postgres:postgres@localhost:5435/ai_chat

# LangSmith tracing (optional)
LANGCHAIN_TRACING_V2=false
LANGCHAIN_API_KEY=
LANGCHAIN_PROJECT=
```

*(Optional)* To enable **Google Gemini** or **Anthropic Claude** models in addition to the already-installed Sarvam, OpenAI, Groq, and Ollama integrations:

```bash
uv add langchain-google-genai langchain-anthropic
```

**Included Groq models** (free tier via [console.groq.com](https://console.groq.com/), native tool calling, `131k` context):
- `llama-3.3-70b-versatile` — stronger reasoning and multi-step tool use
- `llama-3.1-8b-instant` — ultra-fast responses

*(Optional — Local Ollama on 8GB RAM laptops)*: `qwen2.5:3b` (~1.9 GB download) offers the best balance of low memory usage and reliable tool calling for `web_search` / `fetch_webpage`:

```bash
ollama pull qwen2.5:3b
```

Start the FastAPI server:

```bash
uv run uvicorn chatapp.main:app --reload
```

- API runs at **`http://127.0.0.1:8000`**
- Interactive Swagger docs at **`http://127.0.0.1:8000/docs`**
- On startup, SQLAlchemy creates `users` / `threads` tables and `AsyncPostgresSaver.setup()` creates LangGraph checkpoint tables automatically.

---

### 3. Run the Frontend (`fe/`)

In a new terminal:

```bash
cd fe
npm install
npm run dev
```

- Open **`http://localhost:5173`**.
- In development, Vite proxies `/api/*` → `http://127.0.0.1:8000`, so CORS works automatically and custom middleware headers (`X-Request-ID`, `X-Process-Time-Ms`) are readable in the Context Inspector.
- For production builds, set `VITE_API_URL` (see `fe/.env.example`) and run:

```bash
npm run build
npm run preview
```

---

## API Overview

| Method | Path | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/health` | No | Health check (`{"status": "ok"}`) |
| `POST` | `/auth/register` | No | Register a user (password ≥ 8 chars) |
| `POST` | `/auth/login` | No | Login and receive JWT bearer token |
| `GET` | `/auth/me` | Yes | Current authenticated user |
| `GET` | `/models` | Yes | List models, availability, context windows, and default |
| `POST` | `/threads` | Yes | Create a new chat thread |
| `GET` | `/threads` | Yes | List current user's threads |
| `DELETE` | `/threads/{thread_id}` | Yes | Delete a thread |
| `POST` | `/chat` | Yes | Non-streaming chat (`{ thread_id, query, model? }`) |
| `POST` | `/chat/stream` | Yes | SSE streaming chat (tokens, sources, usage, errors, `[DONE]`) |

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Enter` | Send message |
| `Shift + Enter` | New line |
| `Esc` | Stop streaming / close modals |
| `⌘K` / `Ctrl + K` | Open Command Palette (threads, models, actions) |
| `⌘B` / `Ctrl + B` | Toggle Context & Telemetry Inspector |

---

## Notes & Troubleshooting

- **Postgres connection refused on port `5435`**: Run `docker compose up -d` from the root folder.
- **Model unavailable in picker**: Hover or read the subtle reason under **Unavailable** in the model dropdown (missing API key, missing Python package, or model not pulled in Ollama), then click the **Refresh** button.
- **Transcript persistence**: LangGraph agent memory checkpoints persist in **PostgreSQL** on the server. Displayed transcripts and renamed thread labels are cached per user in browser `localStorage` because the backend does not yet expose `GET /threads/{thread_id}/messages` or `PATCH /threads/{thread_id}`.
- **Login token field**: The current backend schema (`ToenResponse`) returns `access_toen`; the frontend accepts both `access_toen` and `access_token`.
- **Web scraping limits**: Some JS-only or paywalled websites block automated scraping (HTTP `403` / empty text); `fetch_webpage` automatically tells the agent to try its second preferred link (max 2 fetches per turn).
