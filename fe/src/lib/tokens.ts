import type { ChatMessage, Thread, UsageInfo } from '../types'

/** Mirrors backend SummarizationMiddleware(trigger=("tokens", 4000), keep=("messages", 6)) */
export const SUMMARIZATION_TOKEN_TRIGGER = 4000
export const SUMMARIZATION_KEEP_MESSAGES = 6

/** Mirrors backend MODEL_CONTEXT_WINDOWS in api/src/chatapp/routers/chats.py */
export const DEFAULT_CONTEXT_WINDOW = 128_000
export const DEFAULT_MODEL_NAME = 'sarvam-105b'

/**
 * Lightweight client-side token estimator (~4 chars/token heuristic for English/code).
 * Clearly labelled as "est." when backend usage metadata is not yet present.
 */
export function estimateTokens(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return Math.max(1, Math.ceil(trimmed.length / 4))
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(n))
}

export function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 10_000) return `${Math.round(n / 1000)}k`
  if (n >= 1_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return String(Math.round(n))
}

export function normalizeUsage(raw: unknown): UsageInfo | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>

  const toInt = (val: unknown): number => {
    if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val)
    if (typeof val === 'string') {
      const parsed = Number(val)
      return Number.isFinite(parsed) ? Math.round(parsed) : 0
    }
    return 0
  }

  const inputToken = toInt(r.input_token ?? r.input_tokens)
  const outputToken = toInt(r.output_token ?? r.output_tokens)
  const totalTokens = toInt(r.total_tokens) || inputToken + outputToken
  const contextWindow =
    typeof r.context_window === 'number' && r.context_window > 0
      ? r.context_window
      : DEFAULT_CONTEXT_WINDOW
  const pctRaw = r.context_used_pct
  const contextUsedPct =
    typeof pctRaw === 'number' && Number.isFinite(pctRaw)
      ? pctRaw
      : Number(((totalTokens / contextWindow) * 100).toFixed(2))

  return {
    input_token: inputToken,
    output_token: outputToken,
    total_tokens: totalTokens,
    context_window: contextWindow,
    context_used_pct: contextUsedPct,
  }
}

export interface CitationSource {
  url: string
  hostname: string
  label: string
}

/**
 * Extracts unique http/https URLs from assistant markdown so web_search citations
 * appear as clean interactive source chips underneath the response.
 */
export function extractCitations(markdown: string): CitationSource[] {
  const regex = /https?:\/\/[^\s)>\]]+/g
  const matches = markdown.match(regex)
  if (!matches) return []

  const seen = new Set<string>()
  const sources: CitationSource[] = []

  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;:!?'"`]+$/, '')
    try {
      const parsed = new URL(cleaned)
      if (!seen.has(parsed.href)) {
        seen.add(parsed.href)
        const hostname = parsed.hostname.replace(/^www\./, '')
        const pathBit =
          parsed.pathname && parsed.pathname !== '/'
            ? parsed.pathname.slice(0, 24).replace(/\/$/, '')
            : ''
        sources.push({
          url: parsed.href,
          hostname,
          label: pathBit ? `${hostname}${pathBit}${parsed.pathname.length > 24 ? '…' : ''}` : hostname,
        })
      }
    } catch {
      // skip malformed URLs
    }
    if (sources.length >= 6) break
  }

  return sources
}

export function buildMarkdownExport(thread: Thread, title: string, messages: ChatMessage[]): string {
  const header = [
    `# ${title}`,
    '',
    `- **Thread ID:** \`${thread.thread_id}\``,
    `- **Created:** ${new Date(thread.created_at).toLocaleString()}`,
    `- **Messages:** ${messages.length}`,
    '',
    '---',
    '',
  ].join('\n')

  const body = messages
    .map((m) => {
      const role = m.role === 'user' ? '### You' : `### Sutra${m.model ? ` (${m.model})` : ''}`
      const sourcesBlock =
        m.sources && m.sources.length > 0
          ? `\n\n**Sources:**\n${m.sources.map((s) => `- [${s.title}](${s.url})`).join('\n')}`
          : ''
      const meta = m.usage
        ? `\n\n<sub>${formatNumber(m.usage.total_tokens)} tokens (${m.usage.context_used_pct ?? 0}% context)</sub>`
        : ''
      return `${role}\n\n${m.content}${sourcesBlock}${meta}`
    })
    .join('\n\n---\n\n')

  return `${header}${body}\n`
}

export function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function deriveTitleFromQuery(query: string): string {
  const clean = query.replace(/\s+/g, ' ').trim()
  if (!clean) return 'New Chat'
  return clean.length > 44 ? `${clean.slice(0, 44).trimEnd()}…` : clean
}
