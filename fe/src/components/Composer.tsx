import { useEffect, useRef, type ChangeEvent, type KeyboardEvent } from 'react'
import { ArrowUp, FileText, Paperclip, Square, Zap, FileJson } from 'lucide-react'
import type { ChatTransport, ModelInfo } from '../types'
import { estimateTokens, formatNumber } from '../lib/tokens'
import { getContextTone } from './ContextGauge'
import { ModelPicker } from './ModelPicker'

interface ComposerProps {
  value: string
  onChange: (val: string) => void
  onSend: () => void
  onStop: () => void
  isStreaming: boolean
  disabled: boolean
  transport: ChatTransport
  onChangeTransport: (t: ChatTransport) => void
  models: ModelInfo[]
  selectedModelId: string | null
  loadingModels: boolean
  onSelectModel: (id: string) => void
  onRefreshModels: () => void
  documentCount: number
  uploadingDocName: string | null
  onUploadFile: (file: File) => void
  contextPct: number
  onOpenInspector: () => void
}

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  disabled,
  transport,
  onChangeTransport,
  models,
  selectedModelId,
  loadingModels,
  onSelectModel,
  onRefreshModels,
  documentCount,
  uploadingDocName,
  onUploadFile,
  contextPct,
  onOpenInspector,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const draftTokens = estimateTokens(value)
  const canSend = value.trim().length > 0 && !isStreaming && !disabled

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) onUploadFile(file)
  }

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 190)}px`
  }, [value])

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (canSend) onSend()
    } else if (e.key === 'Escape' && isStreaming) {
      e.preventDefault()
      onStop()
    }
  }

  const tone = getContextTone(contextPct)

  return (
    <div className="px-4 sm:px-6 pb-4 pt-2 shrink-0">
      <div className="max-w-[800px] mx-auto">
        <div
          className="relative rounded-2xl transition-all"
          style={{
            backgroundColor: 'var(--bg-surface)',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          {/* Hidden file input for RAG document upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Upload progress / attached docs strip */}
          {uploadingDocName && (
            <div className="px-3.5 pt-2.5">
              <div
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-[0.73rem] font-mono"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  border: '1px solid var(--border-accent)',
                  color: 'var(--accent)',
                }}
              >
                <span className="w-3 h-3 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0" />
                <span className="truncate max-w-[260px]">Indexing {uploadingDocName}…</span>
              </div>
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="Ask anything, search the web, or continue this thread…"
            className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[0.93rem] leading-relaxed outline-none placeholder:opacity-55 sutra-scroll"
            style={{
              color: 'var(--ink-primary)',
              maxHeight: '190px',
            }}
          />

          {/* Toolbar */}
          <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Attach Document (RAG) */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={Boolean(uploadingDocName) || disabled}
                className="h-[28px] w-[28px] inline-flex items-center justify-center rounded-lg transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                  color: uploadingDocName ? 'var(--accent)' : 'var(--ink-secondary)',
                }}
                title="Upload PDF, TXT, or Markdown for document Q&A (max 10 MB)"
                aria-label="Upload document"
              >
                <Paperclip className="w-3.5 h-3.5" />
              </button>

              <ModelPicker
                models={models}
                selectedModelId={selectedModelId}
                loading={loadingModels}
                disabled={isStreaming}
                onSelect={onSelectModel}
                onRefresh={onRefreshModels}
              />

              {/* Stream / Standard Transport Toggle */}
              <div
                className="inline-flex items-center p-0.5 rounded-lg"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onChangeTransport('stream')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[0.7rem] font-mono transition-all cursor-pointer"
                  style={{
                    backgroundColor: transport === 'stream' ? 'var(--accent-soft)' : 'transparent',
                    color: transport === 'stream' ? 'var(--accent)' : 'var(--ink-muted)',
                  }}
                  title="Use POST /chat/stream (real-time SSE)"
                >
                  <Zap className="w-3 h-3" />
                  <span>Stream</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTransport('standard')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[0.7rem] font-mono transition-all cursor-pointer"
                  style={{
                    backgroundColor: transport === 'standard' ? 'var(--bg-elevated)' : 'transparent',
                    color: transport === 'standard' ? 'var(--ink-primary)' : 'var(--ink-muted)',
                  }}
                  title="Use POST /chat (standard JSON)"
                >
                  <FileJson className="w-3 h-3" />
                  <span>JSON</span>
                </button>
              </div>

              {documentCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenInspector}
                  className="inline-flex items-center gap-1 text-[0.69rem] font-mono px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                  style={{
                    color: 'var(--sage)',
                    backgroundColor: 'var(--sage-soft)',
                    border: '1px solid rgba(99, 176, 139, 0.25)',
                  }}
                  title="View uploaded documents in Context Inspector"
                >
                  <FileText className="w-3 h-3" />
                  <span>
                    {documentCount} doc{documentCount === 1 ? '' : 's'}
                  </span>
                </button>
              )}

              {draftTokens > 0 && (
                <span
                  className="text-[0.69rem] font-mono px-2 py-0.5 rounded-md"
                  style={{ color: 'var(--ink-muted)', backgroundColor: 'var(--bg-hover)' }}
                >
                  ~{formatNumber(draftTokens)} tok
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenInspector}
                className="hidden sm:inline-flex items-center gap-1.5 text-[0.69rem] font-mono px-2 py-1 rounded-lg transition-colors cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
                title="Open Context Window Inspector"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: tone }}
                />
                <span>
                  {contextPct < 1 && contextPct > 0 ? contextPct.toFixed(2) : contextPct.toFixed(1)}%
                  {' '}ctx
                </span>
              </button>

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStop}
                  className="h-8 px-3 rounded-xl inline-flex items-center gap-1.5 text-[0.76rem] font-semibold transition-all cursor-pointer"
                  style={{
                    backgroundColor: 'var(--rose-soft)',
                    border: '1px solid rgba(220, 109, 102, 0.35)',
                    color: 'var(--rose)',
                  }}
                  title="Stop generation (Esc)"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSend}
                  disabled={!canSend}
                  className="h-8 w-8 rounded-xl inline-flex items-center justify-center transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: canSend ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: canSend ? 'var(--accent-ink)' : 'var(--ink-muted)',
                  }}
                  title="Send message (Enter)"
                  aria-label="Send message"
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.4]" />
                </button>
              )}
            </div>
          </div>

          {/* Ultra-thin live context fill bar hugging bottom edge */}
          <div
            className="h-[2px] w-full rounded-b-2xl overflow-hidden"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          >
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${Math.min(100, Math.max(contextPct > 0 ? 1.5 : 0, contextPct))}%`,
                backgroundColor: tone,
              }}
            />
          </div>
        </div>

        <div
          className="mt-2 flex items-center justify-between px-1 text-[0.68rem] font-mono"
          style={{ color: 'var(--ink-faint)' }}
        >
          <span>Enter to send · Shift+Enter newline · ⌘K palette</span>
          <span className="hidden sm:inline">Memory persisted in PostgreSQL</span>
        </div>
      </div>
    </div>
  )
}
