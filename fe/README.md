# Sutra — Frontend (`fe/`)

An editorial, precision-crafted React + TypeScript AI chat workspace built for the FastAPI + LangGraph backend in `../api`.

## Highlights

- **Dual Theme System**: **Obsidian Ink** (warm dark atelier) and **Paper** (alabaster light mode), switchable in one click or via `⌘K`.
- **Distinctive Editorial Design**: `Instrument Serif` display typography, `Plus Jakarta Sans` UI copy, `JetBrains Mono` telemetry readouts, warm terracotta accent, and tactile paper grain.
- **Full Auth Flow**: Split-screen Sign In & Create Account studio with live backend `/health` pulse, password strength meter, Argon2/JWT integration, and automatic `401` session expiration handling.
- **Thread Loom Sidebar**: Create, search/filter, time-group (`Today`, `Yesterday`, `Previous 7 Days`, `Older`), inline rename (local display label), and inline delete confirmation (no browser popups).
- **Streaming & Standard Chat**: Real-time SSE token streaming (`POST /chat/stream`) with `AbortController` stop control, plus a toggle to test the standard JSON endpoint (`POST /chat`).
- **Multi-Model Picker**: Choose between available **Sarvam**, **OpenAI**, **Groq**, **Google Gemini**, **Anthropic Claude**, and local **Ollama** models inside the composer or via `⌘K`, with dynamic context-window sizing and per-message model badges. Unavailable models appear dimmed with the backend's reason (missing API key, package, or Ollama model).
- **Rich Markdown & Citations**: GitHub-Flavored Markdown (`remark-gfm`), syntax-highlighted code blocks (`highlight.js`) with one-click copy, and verified `web_search` / `fetch_webpage` citation source chips extracted from backend `ToolMessage` events.
- **Live Context Window & Telemetry Inspector (`⌘B`)**:
  - Animated SVG radial context gauge (`total_tokens / context_window`, live vs estimated badge)
  - Stacked input / output / headroom token breakdown bar & cumulative session totals
  - Auto-Summarization watch aligned with backend `SummarizationMiddleware(trigger=("tokens", 4000), keep=("messages", 6))`
  - Per-turn token growth sparkline
  - Live **Middleware Trace** reading `X-Request-ID` & `X-Process-Time-Ms` headers from FastAPI middleware
  - Export transcripts as **Markdown** or **JSON**
- **Command Palette (`⌘K` / `Ctrl+K`)**: Jump between threads or trigger any studio action from the keyboard.

## Local Development

1. Ensure PostgreSQL and the FastAPI backend (`../api`) are running on `http://127.0.0.1:8000`.
2. Install dependencies (already done if `node_modules/` exists):
   ```bash
   npm install
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```
   Opens at `http://localhost:5173`. Requests to `/api/*` are proxied to `http://127.0.0.1:8000` so CORS works cleanly and custom middleware headers (`X-Request-ID`, `X-Process-Time-Ms`) are readable in the browser.

## Production Build

```bash
npm run build
npm run preview
```

Set `VITE_API_URL` in `.env` (see `.env.example`) when deploying the frontend separately from the backend.

## Backend Compatibility Notes

The frontend adapts cleanly to the live FastAPI contract in `../api`:
- Supports `access_toen` (current `ToenResponse` field) as well as `access_token`.
- Sends `{ thread_id, query }` for both `POST /chat` and `POST /chat/stream`.
- Coerces `UsageInfo.output_token` safely whether serialized as string or number.
- Trims trailing whitespace on `data: [DONE] ` SSE events.
- Caches displayed transcripts & local thread title labels per user in `localStorage`, since the backend does not yet expose `GET /threads/{thread_id}/messages` or `PATCH /threads/{thread_id}`. PostgreSQL LangGraph checkpoints remain the source of truth for agent memory.
