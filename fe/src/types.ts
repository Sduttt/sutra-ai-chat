export type ThemeMode = 'ink' | 'paper'
export type ChatTransport = 'stream' | 'standard'

export interface User {
  id: string
  email: string
}

export interface Thread {
  thread_id: string
  title: string
  created_at: string
}

export interface UsageInfo {
  input_token: number
  output_token: number
  total_tokens: number
  context_window: number | null
  context_used_pct: number | null
}

export interface ModelInfo {
  id: string
  label: string
  provider: string
  context_window: number
  supports_tools: boolean
  available: boolean
  reason?: string | null
}

export interface ModelsResponse {
  default_model: string | null
  models: ModelInfo[]
}

export interface SourceItem {
  title: string
  url: string
}

export interface DocumentItem {
  document_id: string
  filename: string
  thread_id?: string | null
  chunk_count: number
  created_at: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  model?: string
  usage?: UsageInfo | null
  sources?: SourceItem[]
  estimatedTokens: number
  latencyMs?: number
  requestId?: string
  transport?: ChatTransport
  status?: 'streaming' | 'done' | 'error'
  error?: string
  stopped?: boolean
}

export interface RequestTelemetry {
  id: string
  method: string
  path: string
  status: number | string
  durationMs: number | null
  requestId: string | null
  timestamp: string
}

export interface HealthState {
  status: 'checking' | 'online' | 'offline'
  latencyMs: number | null
  lastChecked: string | null
}

export interface ToastItem {
  id: string
  kind: 'info' | 'success' | 'error'
  message: string
}
