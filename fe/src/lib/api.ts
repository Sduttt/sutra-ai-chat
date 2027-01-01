import type {
  DocumentItem,
  ModelsResponse,
  RequestTelemetry,
  SourceItem,
  Thread,
  UsageInfo,
  User,
} from '../types'
import { getStoredApiUrl, normalizeApiUrl, setStoredApiUrl } from './storage'
import { normalizeUsage } from './tokens'

const ENV_API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || ''

function initApiBase(): string {
  // Support ?api=https://xxx.trycloudflare.com for instant one-click setup
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.get('api')
    if (fromQuery) {
      const normalized = normalizeApiUrl(fromQuery)
      if (normalized) {
        setStoredApiUrl(normalized)
        params.delete('api')
        const qs = params.toString()
        const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`
        window.history.replaceState({}, '', nextUrl)
        return normalized
      }
    }
  }
  const stored = getStoredApiUrl()
  if (stored) return stored
  if (ENV_API_BASE) return normalizeApiUrl(ENV_API_BASE)
  // In Vite dev, use the /api proxy; in static prod with no URL set, return empty so UI prompts cleanly
  return import.meta.env.DEV ? '/api' : ''
}

let activeApiBase = initApiBase()

export function getApiBase(): string {
  return activeApiBase
}

export function getDefaultEnvApiBase(): string {
  return ENV_API_BASE ? normalizeApiUrl(ENV_API_BASE) : import.meta.env.DEV ? '/api' : ''
}

export function setRuntimeApiBase(url: string | null): string {
  if (url && url.trim()) {
    const normalized = normalizeApiUrl(url)
    setStoredApiUrl(normalized)
    activeApiBase = normalized
  } else {
    setStoredApiUrl(null)
    activeApiBase = getDefaultEnvApiBase()
  }
  return activeApiBase
}

export function hasConfiguredApiBase(): boolean {
  return Boolean(activeApiBase)
}

export class ApiError extends Error {
  status: number
  detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

type TelemetryHandler = (entry: RequestTelemetry) => void
type UnauthorizedHandler = () => void

let onTelemetry: TelemetryHandler | null = null
let onUnauthorized: UnauthorizedHandler | null = null

export function configureApiCallbacks(handlers: {
  onTelemetry?: TelemetryHandler
  onUnauthorized?: UnauthorizedHandler
}) {
  onTelemetry = handlers.onTelemetry ?? null
  onUnauthorized = handlers.onUnauthorized ?? null
}

function recordTelemetry(method: string, path: string, res: Response, fallbackMs: number) {
  if (!onTelemetry) return
  const rawTime = res.headers.get('X-Process-Time-Ms')
  const parsedTime = rawTime ? Number(rawTime) : NaN
  onTelemetry({
    id: crypto.randomUUID(),
    method,
    path,
    status: res.status,
    durationMs: Number.isFinite(parsedTime) ? parsedTime : Math.round(fallbackMs * 10) / 10,
    requestId: res.headers.get('X-Request-ID'),
    timestamp: new Date().toISOString(),
  })
}

async function parseErrorDetail(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: unknown }
    if (typeof data.detail === 'string') return data.detail
    if (Array.isArray(data.detail)) {
      const messages = data.detail
        .map((item) =>
          item && typeof item === 'object' && 'msg' in item
            ? String((item as { msg: unknown }).msg)
            : ''
        )
        .filter(Boolean)
      if (messages.length) return messages.join('; ')
    }
  } catch {
    try {
      const text = await res.text()
      if (text) return text.slice(0, 180)
    } catch {
      // ignore
    }
  }
  return `Request failed (${res.status})`
}

interface RequestOptions {
  method?: string
  body?: unknown
  token?: string | null
  signal?: AbortSignal
  skipAuthRedirect?: boolean
}

async function apiFetch<T>(path: string, opts: RequestOptions = {}): Promise<{
  data: T
  latencyMs: number | null
  requestId: string | null
}> {
  const method = opts.method ?? 'GET'
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (opts.token) {
    headers['Authorization'] = `Bearer ${opts.token}`
  }

  const started = performance.now()
  let res: Response
  try {
    if (!activeApiBase) {
      throw new ApiError(0, 'Backend URL is not configured yet. Click the API status pill to connect.')
    }
    res = await fetch(`${activeApiBase}${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    onTelemetry?.({
      id: crypto.randomUUID(),
      method,
      path,
      status: 'ERR',
      durationMs: Math.round((performance.now() - started) * 10) / 10,
      requestId: null,
      timestamp: new Date().toISOString(),
    })
    throw new ApiError(0, 'Cannot reach FastAPI backend. Make sure it is running on port 8000.')
  }

  const fallbackMs = performance.now() - started
  recordTelemetry(method, path, res, fallbackMs)

  const headerTime = res.headers.get('X-Process-Time-Ms')
  const latencyMs = headerTime && Number.isFinite(Number(headerTime))
    ? Number(headerTime)
    : Math.round(fallbackMs * 10) / 10
  const requestId = res.headers.get('X-Request-ID')

  if (!res.ok) {
    const detail = await parseErrorDetail(res)
    if (res.status === 401 && !opts.skipAuthRedirect) {
      onUnauthorized?.()
    }
    throw new ApiError(res.status, detail)
  }

  if (res.status === 204) {
    return { data: undefined as T, latencyMs, requestId }
  }

  const data = (await res.json()) as T
  return { data, latencyMs, requestId }
}

export async function checkHealth(overrideBase?: string): Promise<{ ok: boolean; latencyMs: number | null; error?: string }> {
  const base = overrideBase !== undefined ? normalizeApiUrl(overrideBase) : activeApiBase
  if (!base) {
    return { ok: false, latencyMs: null, error: 'No backend URL configured.' }
  }
  try {
    const started = performance.now()
    const res = await fetch(`${base}/health`, { method: 'GET' })
    const fallbackMs = performance.now() - started
    const headerTime = res.headers.get('X-Process-Time-Ms')
    const latencyMs = headerTime && Number.isFinite(Number(headerTime))
      ? Number(headerTime)
      : Math.round(fallbackMs * 10) / 10
    if (!res.ok) {
      return { ok: false, latencyMs, error: `Server returned HTTP ${res.status}` }
    }
    return { ok: true, latencyMs }
  } catch {
    return {
      ok: false,
      latencyMs: null,
      error: 'Could not reach server. Check the URL, that uvicorn + tunnel are running, and that CORS_ORIGINS allows this site.',
    }
  }
}

export async function registerUser(email: string, password: string): Promise<User> {
  const { data } = await apiFetch<User>('/auth/register', {
    method: 'POST',
    body: { email, password },
    skipAuthRedirect: true,
  })
  return data
}

export async function loginUser(email: string, password: string): Promise<string> {
  // Backend currently defines ToenResponse { access_toen: str, token_type: "bearer" }
  // Support both access_toen and access_token for resilience.
  const { data } = await apiFetch<{ access_toen?: string; access_token?: string }>(
    '/auth/login',
    {
      method: 'POST',
      body: { email, password },
      skipAuthRedirect: true,
    }
  )
  const token = data.access_toen ?? data.access_token
  if (!token) {
    throw new ApiError(500, 'Login succeeded but no token was returned by the server.')
  }
  return token
}

export async function fetchCurrentUser(token: string): Promise<User> {
  const { data } = await apiFetch<User>('/auth/me', { token })
  return data
}

export async function fetchThreads(token: string): Promise<Thread[]> {
  const { data } = await apiFetch<Thread[]>('/threads', { token })
  return data
}

export async function fetchModels(token: string): Promise<ModelsResponse> {
  const { data } = await apiFetch<ModelsResponse>('/models', { token })
  return data
}

export async function createThread(token: string, title = 'New Chat'): Promise<Thread> {
  const { data } = await apiFetch<Thread>('/threads', {
    method: 'POST',
    body: { title: title.slice(0, 100) || 'New Chat' },
    token,
  })
  return data
}

export async function deleteThread(token: string, threadId: string): Promise<void> {
  await apiFetch<void>(`/threads/${encodeURIComponent(threadId)}`, {
    method: 'DELETE',
    token,
  })
}

function normalizeDocument(raw: unknown): DocumentItem {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    document_id: String(r.document_id ?? r.id ?? ''),
    filename: String(r.filename ?? 'document'),
    thread_id: typeof r.thread_id === 'string' ? r.thread_id : null,
    chunk_count: typeof r.chunk_count === 'number' ? r.chunk_count : Number(r.chunk_count ?? 0) || 0,
    created_at: typeof r.created_at === 'string' ? r.created_at : new Date().toISOString(),
  }
}

export async function uploadDocument(
  token: string,
  file: File,
  threadId?: string | null
): Promise<DocumentItem> {
  if (!activeApiBase) {
    throw new ApiError(0, 'Backend URL is not configured yet. Click the API status pill to connect.')
  }

  const formData = new FormData()
  formData.append('file', file)
  if (threadId) {
    formData.append('thread_id', threadId)
  }

  const started = performance.now()
  let res: Response
  try {
    // Do NOT set Content-Type manually so the browser adds the multipart boundary
    res = await fetch(`${activeApiBase}/documents`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    onTelemetry?.({
      id: crypto.randomUUID(),
      method: 'POST',
      path: '/documents',
      status: 'ERR',
      durationMs: Math.round((performance.now() - started) * 10) / 10,
      requestId: null,
      timestamp: new Date().toISOString(),
    })
    throw new ApiError(0, 'Cannot reach FastAPI backend to upload document.')
  }

  recordTelemetry('POST', '/documents', res, performance.now() - started)

  if (!res.ok) {
    const detail = await parseErrorDetail(res)
    if (res.status === 401) {
      onUnauthorized?.()
    }
    throw new ApiError(res.status, detail)
  }

  const data = await res.json()
  return normalizeDocument(data)
}

export async function fetchDocuments(
  token: string,
  threadId?: string | null
): Promise<DocumentItem[]> {
  const qs = threadId ? `?thread_id=${encodeURIComponent(threadId)}` : ''
  try {
    const { data } = await apiFetch<unknown[]>(`/documents${qs}`, { token })
    return Array.isArray(data) ? data.map(normalizeDocument) : []
  } catch (err) {
    // Gracefully return empty if GET /documents is not mounted yet on the backend
    if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
      return []
    }
    throw err
  }
}

export async function sendChatStandard(
  token: string,
  threadId: string,
  query: string,
  model?: string | null,
  signal?: AbortSignal
): Promise<{
  reply: string
  model?: string
  sources: SourceItem[]
  usage: UsageInfo | null
  latencyMs: number | null
  requestId: string | null
}> {
  const body: { thread_id: string; query: string; model?: string } = {
    thread_id: threadId,
    query,
  }
  if (model) body.model = model

  const { data, latencyMs, requestId } = await apiFetch<{
    thread_id: string
    reply: string
    model?: string
    sources?: SourceItem[]
    usage?: unknown
  }>('/chat', {
    method: 'POST',
    body,
    token,
    signal,
  })

  return {
    reply: data.reply,
    model: data.model,
    sources: Array.isArray(data.sources) ? data.sources : [],
    usage: normalizeUsage(data.usage),
    latencyMs,
    requestId,
  }
}

export interface StreamHandlers {
  onMeta?: (meta: { requestId: string | null; latencyMs: number | null }) => void
  onToken: (token: string) => void
  onSources?: (sources: SourceItem[]) => void
  onUsage?: (usage: UsageInfo, model?: string) => void
}

export async function sendChatStream(
  token: string,
  threadId: string,
  query: string,
  handlers: StreamHandlers,
  model?: string | null,
  signal?: AbortSignal
): Promise<{ latencyMs: number; requestId: string | null }> {
  const started = performance.now()
  const body: { thread_id: string; query: string; model?: string } = {
    thread_id: threadId,
    query,
  }
  if (model) body.model = model

  let res: Response
  try {
    if (!activeApiBase) {
      throw new ApiError(0, 'Backend URL is not configured yet.')
    }
    res = await fetch(`${activeApiBase}/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    onTelemetry?.({
      id: crypto.randomUUID(),
      method: 'POST',
      path: '/chat/stream',
      status: 'ERR',
      durationMs: Math.round((performance.now() - started) * 10) / 10,
      requestId: null,
      timestamp: new Date().toISOString(),
    })
    throw new ApiError(0, 'Cannot reach FastAPI backend stream endpoint.')
  }

  const fallbackMs = performance.now() - started
  recordTelemetry('POST', '/chat/stream', res, fallbackMs)

  const headerTime = res.headers.get('X-Process-Time-Ms')
  const headerLatency = headerTime && Number.isFinite(Number(headerTime))
    ? Number(headerTime)
    : null
  const requestId = res.headers.get('X-Request-ID')

  if (!res.ok) {
    const detail = await parseErrorDetail(res)
    if (res.status === 401) {
      onUnauthorized?.()
    }
    throw new ApiError(res.status, detail)
  }

  handlers.onMeta?.({ requestId, latencyMs: headerLatency })

  if (!res.body) {
    throw new ApiError(500, 'Streaming response body was empty.')
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  const processEventBlock = (block: string): boolean => {
    const lines = block.split(/\r?\n/)
    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line.startsWith('data:')) continue
      const payload = line.slice(5).trim()
      if (!payload) continue
      if (payload === '[DONE]') return true

      try {
        const parsed = JSON.parse(payload) as {
          token?: unknown
          sources?: unknown
          usage?: unknown
          model?: unknown
          error?: unknown
        }
        if (typeof parsed.token === 'string' && parsed.token.length > 0) {
          handlers.onToken(parsed.token)
        }
        if (Array.isArray(parsed.sources)) {
          const validSources = parsed.sources.filter(
            (item): item is SourceItem =>
              Boolean(
                item &&
                  typeof item === 'object' &&
                  typeof (item as { url?: unknown }).url === 'string' &&
                  typeof (item as { title?: unknown }).title === 'string'
              )
          )
          if (validSources.length > 0) {
            handlers.onSources?.(validSources)
          }
        }
        if (parsed.usage) {
          const normalized = normalizeUsage(parsed.usage)
          const modelName = typeof parsed.model === 'string' ? parsed.model : undefined
          if (normalized) handlers.onUsage?.(normalized, modelName)
        }
        if (typeof parsed.error === 'string' && parsed.error) {
          throw new ApiError(500, parsed.error)
        }
      } catch (err) {
        if (err instanceof ApiError) throw err
        // Ignore malformed non-JSON heartbeat lines
      }
    }
    return false
  }

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() ?? ''

      for (const block of blocks) {
        const isDone = processEventBlock(block)
        if (isDone) {
          return {
            latencyMs: Math.round((performance.now() - started) * 10) / 10,
            requestId,
          }
        }
      }
    }

    if (buffer.trim()) {
      processEventBlock(buffer)
    }
  } finally {
    reader.releaseLock()
  }

  return {
    latencyMs: Math.round((performance.now() - started) * 10) / 10,
    requestId,
  }
}

export function getApiBaseLabel(): string {
  if (!activeApiBase) return 'Not configured'
  return activeApiBase === '/api' ? 'localhost:8000 (proxied)' : activeApiBase
}
