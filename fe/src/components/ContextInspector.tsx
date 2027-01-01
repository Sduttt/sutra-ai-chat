import { useRef, useState, type ChangeEvent } from 'react'
import {
  Activity,
  Check,
  Copy,
  Download,
  Eraser,
  FileCode2,
  FileText,
  Info,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import type { ChatMessage, DocumentItem, ModelInfo, RequestTelemetry, Thread } from '../types'
import {
  DEFAULT_CONTEXT_WINDOW,
  DEFAULT_MODEL_NAME,
  SUMMARIZATION_KEEP_MESSAGES,
  SUMMARIZATION_TOKEN_TRIGGER,
  formatCompact,
  formatNumber,
} from '../lib/tokens'
import { formatDateTime, formatTimeShort } from '../lib/date'
import { ContextRadialGauge, getContextTone } from './ContextGauge'

interface ContextInspectorProps {
  open: boolean
  onClose: () => void
  thread: Thread | null
  threadTitle: string
  selectedModel: ModelInfo | null
  documents: DocumentItem[]
  loadingDocuments: boolean
  uploadingDocName: string | null
  onUploadFile: (file: File) => void
  messages: ChatMessage[]
  telemetry: RequestTelemetry[]
  onExportMarkdown: () => void
  onExportJson: () => void
  onClearLocalMessages: () => void
  onDeleteThread: () => void
}

export function ContextInspector({
  open,
  onClose,
  thread,
  threadTitle,
  selectedModel,
  documents,
  loadingDocuments,
  uploadingDocName,
  onUploadFile,
  messages,
  telemetry,
  onExportMarkdown,
  onExportJson,
  onClearLocalMessages,
  onDeleteThread,
}: ContextInspectorProps) {
  const [copiedId, setCopiedId] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) onUploadFile(file)
  }

  if (!open) return null

  const assistantTurnsWithUsage = messages.filter(
    (m) => m.role === 'assistant' && m.usage
  )
  const latestUsage =
    assistantTurnsWithUsage.length > 0
      ? assistantTurnsWithUsage[assistantTurnsWithUsage.length - 1].usage!
      : null

  const estimatedTotal = messages.reduce((sum, m) => sum + m.estimatedTokens, 0)
  const cumulativeInput = assistantTurnsWithUsage.reduce(
    (sum, m) => sum + (m.usage?.input_token ?? 0),
    0
  )
  const cumulativeOutput = assistantTurnsWithUsage.reduce(
    (sum, m) => sum + (m.usage?.output_token ?? 0),
    0
  )

  const contextWindow =
    latestUsage?.context_window ??
    selectedModel?.context_window ??
    DEFAULT_CONTEXT_WINDOW
  const displayModelId = selectedModel?.id ?? DEFAULT_MODEL_NAME
  const currentTotal = latestUsage ? latestUsage.total_tokens : estimatedTotal
  const isEstimated = !latestUsage
  const pct =
    latestUsage?.context_used_pct ??
    Number(((currentTotal / contextWindow) * 100).toFixed(2))

  const inputPart = latestUsage
    ? latestUsage.input_token
    : messages
        .filter((m) => m.role === 'user')
        .reduce((sum, m) => sum + m.estimatedTokens, 0)
  const outputPart = latestUsage
    ? latestUsage.output_token
    : messages
        .filter((m) => m.role === 'assistant')
        .reduce((sum, m) => sum + m.estimatedTokens, 0)

  const sumParts = Math.max(1, contextWindow)
  const inputWidthPct = Math.min(100, (inputPart / sumParts) * 100)
  const outputWidthPct = Math.min(100 - inputWidthPct, (outputPart / sumParts) * 100)
  const remainingTokens = Math.max(0, contextWindow - currentTotal)

  // SummarizationMiddleware trigger = 4,000 tokens, keep = 6 messages
  const summaryBasis = latestUsage ? latestUsage.total_tokens : estimatedTotal
  const summaryPct = Math.min(100, (summaryBasis / SUMMARIZATION_TOKEN_TRIGGER) * 100)
  const summaryTriggered = summaryBasis >= SUMMARIZATION_TOKEN_TRIGGER

  // Per-turn sparkline bars
  const sparkTurns = messages
    .filter((m) => m.role === 'assistant' && m.status !== 'streaming')
    .slice(-12)
    .map((m, idx) => ({
      id: m.id,
      index: idx + 1,
      tokens: m.usage?.total_tokens ?? m.estimatedTokens,
      isLive: Boolean(m.usage),
    }))
  const maxSpark = Math.max(100, ...sparkTurns.map((t) => t.tokens))

  const handleCopyId = async () => {
    if (!thread) return
    try {
      await navigator.clipboard.writeText(thread.thread_id)
      setCopiedId(true)
      setTimeout(() => setCopiedId(false), 1600)
    } catch {
      // ignore
    }
  }

  const panelContent = (
    <aside
      className="flex flex-col h-full w-[312px] shrink-0 border-l"
      style={{
        backgroundColor: 'var(--bg-rail)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Header */}
      <div
        className="px-4 h-[58px] shrink-0 flex items-center justify-between border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <span className="text-[0.84rem] font-semibold tracking-tight">Context Inspector</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg transition-colors cursor-pointer"
          style={{ color: 'var(--ink-muted)' }}
          aria-label="Close context inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto sutra-scroll p-4 space-y-4">
        {/* Radial Gauge Card */}
        <section
          className="p-4 rounded-2xl flex flex-col items-center text-center"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div className="w-full flex items-center justify-between mb-3">
            <span
              className="text-[0.67rem] font-mono uppercase tracking-[0.12em]"
              style={{ color: 'var(--ink-muted)' }}
            >
              Context Window
            </span>
            <span
              className="text-[0.67rem] font-mono px-1.5 py-0.5 rounded max-w-[140px] truncate"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
              title={selectedModel?.label ?? displayModelId}
            >
              {displayModelId}
            </span>
          </div>

          <ContextRadialGauge
            pct={pct}
            usedTokens={currentTotal}
            contextWindow={contextWindow}
            isEstimated={isEstimated}
          />

          {/* Stacked Breakdown Bar */}
          <div className="w-full mt-4">
            <div
              className="h-2 w-full rounded-full overflow-hidden flex"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <div
                style={{
                  width: `${Math.max(inputPart > 0 ? 1.5 : 0, inputWidthPct)}%`,
                  backgroundColor: 'var(--accent)',
                  transition: 'width 450ms ease',
                }}
              />
              <div
                style={{
                  width: `${Math.max(outputPart > 0 ? 1.5 : 0, outputWidthPct)}%`,
                  backgroundColor: 'var(--slate-blue)',
                  transition: 'width 450ms ease',
                }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 mt-3 text-left">
              <div>
                <div className="flex items-center gap-1 text-[0.65rem] font-mono" style={{ color: 'var(--ink-muted)' }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
                  <span>Input</span>
                </div>
                <div className="text-[0.8rem] font-mono font-semibold mt-0.5">
                  {formatCompact(inputPart)}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-[0.65rem] font-mono" style={{ color: 'var(--ink-muted)' }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--slate-blue)' }} />
                  <span>Output</span>
                </div>
                <div className="text-[0.8rem] font-mono font-semibold mt-0.5">
                  {formatCompact(outputPart)}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-[0.65rem] font-mono" style={{ color: 'var(--ink-muted)' }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--border-strong)' }} />
                  <span>Free</span>
                </div>
                <div className="text-[0.8rem] font-mono font-semibold mt-0.5">
                  {formatCompact(remainingTokens)}
                </div>
              </div>
            </div>
          </div>

          {assistantTurnsWithUsage.length > 0 && (
            <div
              className="w-full mt-3 pt-3 border-t flex items-center justify-between text-[0.68rem] font-mono"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
            >
              <span>Session Total</span>
              <span style={{ color: 'var(--ink-secondary)' }}>
                {formatNumber(cumulativeInput + cumulativeOutput)} tok
              </span>
            </div>
          )}
        </section>

        {/* Summarization Middleware Threshold */}
        <section
          className="p-3.5 rounded-2xl"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Sparkles
                className="w-3.5 h-3.5"
                style={{ color: summaryTriggered ? 'var(--amber)' : 'var(--sage)' }}
              />
              <span className="text-[0.76rem] font-semibold">Auto-Summarization</span>
            </div>
            <span
              className="text-[0.65rem] font-mono px-1.5 py-0.5 rounded"
              style={{
                backgroundColor: summaryTriggered ? 'var(--amber-soft)' : 'var(--bg-hover)',
                color: summaryTriggered ? 'var(--amber)' : 'var(--ink-muted)',
              }}
            >
              {summaryTriggered ? 'Active' : `${Math.round(summaryPct)}%`}
            </span>
          </div>

          <div
            className="h-1.5 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${summaryPct}%`,
                backgroundColor: summaryTriggered ? 'var(--amber)' : getContextTone(summaryPct * 0.8),
              }}
            />
          </div>

          <p className="text-[0.7rem] mt-2 leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            LangGraph compacts history at{' '}
            <span className="font-mono" style={{ color: 'var(--ink-secondary)' }}>
              {formatNumber(SUMMARIZATION_TOKEN_TRIGGER)}
            </span>{' '}
            tokens while keeping the last{' '}
            <span className="font-mono" style={{ color: 'var(--ink-secondary)' }}>
              {SUMMARIZATION_KEEP_MESSAGES}
            </span>{' '}
            messages verbatim.
          </p>
        </section>

        {/* Knowledge Base (Uploaded Documents) */}
        <section
          className="p-3.5 rounded-2xl space-y-2.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
            onChange={handleFilePick}
            className="hidden"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
              <span className="text-[0.76rem] font-semibold">Documents</span>
              {documents.length > 0 && (
                <span
                  className="text-[0.64rem] font-mono px-1.5 py-0.5 rounded"
                  style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                >
                  {documents.length}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={Boolean(uploadingDocName)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[0.69rem] font-medium cursor-pointer disabled:opacity-50 transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
              title="Upload PDF, TXT, or Markdown"
            >
              <Plus className="w-3 h-3" />
              <span>{uploadingDocName ? 'Indexing…' : 'Upload'}</span>
            </button>
          </div>

          {uploadingDocName && (
            <div
              className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-[0.71rem] font-mono"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <span className="w-3 h-3 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0" />
              <span className="truncate">{uploadingDocName}</span>
            </div>
          )}

          {loadingDocuments && documents.length === 0 ? (
            <div className="h-9 rounded-lg animate-pulse" style={{ backgroundColor: 'var(--bg-hover)' }} />
          ) : documents.length === 0 ? (
            <p className="text-[0.7rem] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              Upload a PDF, TXT, or Markdown file to ask grounded questions using RAG.
            </p>
          ) : (
            <div className="space-y-1.5">
              {documents.map((doc) => (
                <div
                  key={doc.document_id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-[0.76rem] font-medium truncate"
                      style={{ color: 'var(--ink-primary)' }}
                      title={doc.filename}
                    >
                      {doc.filename}
                    </div>
                    <div
                      className="text-[0.65rem] font-mono mt-0.5 flex items-center gap-1.5"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      <span>{doc.chunk_count} chunks</span>
                      <span>·</span>
                      <span>{formatTimeShort(doc.created_at)}</span>
                    </div>
                  </div>
                </div>
              ))}
              <p className="text-[0.66rem] pt-0.5 leading-snug" style={{ color: 'var(--ink-faint)' }}>
                Removed automatically when you delete this thread.
              </p>
            </div>
          )}
        </section>

        {/* Per-Turn Token Sparkline */}
        {sparkTurns.length > 0 && (
          <section
            className="p-3.5 rounded-2xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <span
                className="text-[0.67rem] font-mono uppercase tracking-[0.12em]"
                style={{ color: 'var(--ink-muted)' }}
              >
                Turn Token Growth
              </span>
              <span className="text-[0.67rem] font-mono" style={{ color: 'var(--ink-faint)' }}>
                {sparkTurns.length} turn{sparkTurns.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="h-[58px] flex items-end gap-1.5">
              {sparkTurns.map((bar) => {
                const heightPct = Math.max(10, Math.round((bar.tokens / maxSpark) * 100))
                return (
                  <div
                    key={bar.id}
                    className="flex-1 flex flex-col items-center justify-end h-full group relative"
                    title={`Turn ${bar.index}: ${formatNumber(bar.tokens)} ${bar.isLive ? 'tokens' : 'est. tokens'}`}
                  >
                    <div
                      className="w-full rounded-t-sm transition-all duration-300 group-hover:opacity-100"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: bar.isLive ? 'var(--accent)' : 'var(--ink-faint)',
                        opacity: bar.isLive ? 0.85 : 0.45,
                      }}
                    />
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* Middleware Request Telemetry */}
        <section
          className="p-3.5 rounded-2xl"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" style={{ color: 'var(--slate-blue)' }} />
              <span className="text-[0.76rem] font-semibold">Middleware Trace</span>
            </div>
            <span className="text-[0.65rem] font-mono" style={{ color: 'var(--ink-faint)' }}>
              last {Math.min(6, telemetry.length)}
            </span>
          </div>

          {telemetry.length === 0 ? (
            <p className="text-[0.72rem]" style={{ color: 'var(--ink-muted)' }}>
              No requests recorded yet.
            </p>
          ) : (
            <div className="space-y-1.5">
              {telemetry.slice(0, 6).map((item) => {
                const isOk = typeof item.status === 'number' && item.status >= 200 && item.status < 300
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-[0.68rem] font-mono"
                    style={{ backgroundColor: 'var(--bg-canvas)' }}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="px-1 py-0.5 rounded text-[0.62rem] font-semibold shrink-0"
                        style={{
                          backgroundColor: isOk ? 'var(--sage-soft)' : 'var(--rose-soft)',
                          color: isOk ? 'var(--sage)' : 'var(--rose)',
                        }}
                      >
                        {item.status}
                      </span>
                      <span className="truncate" style={{ color: 'var(--ink-secondary)' }}>
                        {item.method} {item.path}
                      </span>
                    </div>
                    <span className="shrink-0" style={{ color: 'var(--ink-muted)' }}>
                      {item.durationMs !== null ? `${Math.round(item.durationMs)}ms` : '—'}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
          {telemetry[0]?.requestId && (
            <div
              className="mt-2 flex items-center justify-between text-[0.65rem] font-mono"
              style={{ color: 'var(--ink-faint)' }}
            >
              <span>Latest X-Request-ID</span>
              <span>#{telemetry[0].requestId} · {formatTimeShort(telemetry[0].timestamp)}</span>
            </div>
          )}
        </section>

        {/* Thread Metadata & Actions */}
        {thread && (
          <section
            className="p-3.5 rounded-2xl space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div
              className="text-[0.67rem] font-mono uppercase tracking-[0.12em]"
              style={{ color: 'var(--ink-muted)' }}
            >
              Active Thread
            </div>

            <div className="text-[0.82rem] font-medium truncate" title={threadTitle}>
              {threadTitle}
            </div>

            <button
              type="button"
              onClick={handleCopyId}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[0.69rem] font-mono cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--ink-secondary)',
              }}
              title="Copy thread UUID"
            >
              <span className="truncate">{thread.thread_id}</span>
              {copiedId ? (
                <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0 opacity-70" />
              )}
            </button>

            <div className="flex items-center justify-between text-[0.69rem] font-mono" style={{ color: 'var(--ink-muted)' }}>
              <span>Created</span>
              <span>{formatDateTime(thread.created_at)}</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={onExportMarkdown}
                disabled={messages.length === 0}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[0.73rem] font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Markdown</span>
              </button>
              <button
                type="button"
                onClick={onExportJson}
                disabled={messages.length === 0}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[0.73rem] font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>JSON</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onClearLocalMessages}
                disabled={messages.length === 0}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[0.72rem] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                style={{
                  backgroundColor: 'var(--bg-hover)',
                  color: 'var(--ink-muted)',
                }}
                title="Clear locally cached transcript only (Postgres memory stays intact)"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Clear view</span>
              </button>
              <button
                type="button"
                onClick={onDeleteThread}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[0.72rem] cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--rose-soft)',
                  color: 'var(--rose)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </section>
        )}

        {/* Honest Storage Note */}
        <div
          className="flex items-start gap-2 px-3 py-2.5 rounded-xl text-[0.69rem] leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px dashed var(--border-strong)',
            color: 'var(--ink-muted)',
          }}
        >
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--ink-faint)' }} />
          <span>
            Agent memory checkpoints persist in PostgreSQL. Displayed transcripts are cached
            locally in this browser because the backend API does not yet expose a history GET
            endpoint.
          </span>
        </div>
      </div>
    </aside>
  )

  return (
    <>
      <div className="hidden xl:block h-full">{panelContent}</div>
      <div className="fixed inset-0 z-40 xl:hidden flex justify-end">
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          onClick={onClose}
        />
        <div className="relative z-10 h-full animate-fade-up">{panelContent}</div>
      </div>
    </>
  )
}
