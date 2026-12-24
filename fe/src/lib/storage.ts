import type { ChatMessage, ChatTransport, ThemeMode } from '../types'

const TOKEN_KEY = 'sutra.auth.token'
const THEME_KEY = 'sutra.ui.theme'
const TRANSPORT_KEY = 'sutra.ui.transport'
const INSPECTOR_KEY = 'sutra.ui.inspectorOpen'
const MODEL_KEY = 'sutra.ui.model'

function messagesKey(userId: string) {
  return `sutra.messages.v1.${userId}`
}

function titlesKey(userId: string) {
  return `sutra.threadTitles.v1.${userId}`
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore storage errors
  }
}

export function getStoredTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_KEY)
    return val === 'paper' ? 'paper' : 'ink'
  } catch {
    return 'ink'
  }
}

export function setStoredTheme(theme: ThemeMode) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // ignore
  }
}

export function getStoredTransport(): ChatTransport {
  try {
    const val = localStorage.getItem(TRANSPORT_KEY)
    return val === 'standard' ? 'standard' : 'stream'
  } catch {
    return 'stream'
  }
}

export function setStoredTransport(transport: ChatTransport) {
  try {
    localStorage.setItem(TRANSPORT_KEY, transport)
  } catch {
    // ignore
  }
}

export function getStoredInspectorOpen(): boolean {
  try {
    const val = localStorage.getItem(INSPECTOR_KEY)
    if (val === null) return true
    return val === 'true'
  } catch {
    return true
  }
}

export function setStoredInspectorOpen(open: boolean) {
  try {
    localStorage.setItem(INSPECTOR_KEY, String(open))
  } catch {
    // ignore
  }
}

export function getStoredModelId(): string | null {
  try {
    return localStorage.getItem(MODEL_KEY)
  } catch {
    return null
  }
}

export function setStoredModelId(modelId: string | null) {
  try {
    if (modelId) localStorage.setItem(MODEL_KEY, modelId)
    else localStorage.removeItem(MODEL_KEY)
  } catch {
    // ignore
  }
}

export function loadUserMessages(userId: string): Record<string, ChatMessage[]> {
  try {
    const raw = localStorage.getItem(messagesKey(userId))
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, ChatMessage[]>
    // Normalize any interrupted streaming messages from previous reloads
    for (const [tid, list] of Object.entries(parsed)) {
      parsed[tid] = list.map((msg) =>
        msg.status === 'streaming'
          ? { ...msg, status: msg.content ? 'done' : 'error', error: msg.content ? undefined : 'Stream interrupted' }
          : msg
      )
    }
    return parsed
  } catch {
    return {}
  }
}

export function saveUserMessages(userId: string, data: Record<string, ChatMessage[]>) {
  try {
    localStorage.setItem(messagesKey(userId), JSON.stringify(data))
  } catch {
    // ignore quota errors
  }
}

export function loadUserTitleOverrides(userId: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(titlesKey(userId))
    return raw ? (JSON.parse(raw) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

export function saveUserTitleOverrides(userId: string, data: Record<string, string>) {
  try {
    localStorage.setItem(titlesKey(userId), JSON.stringify(data))
  } catch {
    // ignore
  }
}
