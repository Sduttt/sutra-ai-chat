import { useState } from 'react'
import { AlertCircle, Check, Clock, Copy, RotateCcw, SquarePen } from 'lucide-react'
import type { ChatMessage } from '../types'
import { formatTimeShort } from '../lib/date'
import { formatNumber } from '../lib/tokens'
import { MarkdownMessage } from './MarkdownMessage'

interface MessageBubbleProps {
  message: ChatMessage
  isLastAssistant: boolean
  isBusy: boolean
  onCopy: (text: string) => void
  onRegenerate?: () => void
  onEditResend?: (text: string) => void
}

export function MessageBubble({
  message,
  isLastAssistant,
  isBusy,
  onCopy,
  onRegenerate,
  onEditResend,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    onCopy(message.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  if (message.role === 'user') {
    return (
      <div className="group flex flex-col items-end animate-fade-up">
        <div
          className="max-w-[82%] sm:max-w-[74%] px-4 py-3 rounded-2xl rounded-br-md text-[0.93rem] leading-[1.62] whitespace-pre-wrap break-words"
          style={{
            backgroundColor: 'var(--bg-user)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        >
          {message.content}
        </div>
        <div className="flex items-center gap-2 mt-1.5 px-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <span className="text-[0.67rem] font-mono" style={{ color: 'var(--ink-faint)' }}>
            {formatTimeShort(message.createdAt)} · ~{formatNumber(message.estimatedTokens)} tok
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="p-1 rounded-md cursor-pointer transition-colors hover:opacity-100 opacity-70"
            style={{ color: 'var(--ink-secondary)' }}
            title="Copy prompt"
          >
            {copied ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          {onEditResend && !isBusy && (
            <button
              type="button"
              onClick={() => onEditResend(message.content)}
              className="p-1 rounded-md cursor-pointer transition-colors hover:opacity-100 opacity-70"
              style={{ color: 'var(--ink-secondary)' }}
              title="Reuse in composer"
            >
              <SquarePen className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    )
  }

  const isStreaming = message.status === 'streaming'
  const isError = message.status === 'error'
  const awaitingFirstToken = isStreaming && !message.content

  return (
    <div className="group flex items-start gap-3.5 animate-fade-up">
      {/* Sutra Glyph Avatar */}
      <div
        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: isStreaming ? '1px solid var(--border-accent)' : '1px solid var(--border-subtle)',
          boxShadow: isStreaming ? '0 0 14px var(--accent-glow)' : 'none',
        }}
      >
        <svg width="16" height="16" viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="M4.5 19.5C7.8 8.5 12.2 8.5 14 14C15.8 19.5 20.2 19.5 23.5 8.5"
            stroke="var(--accent)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="23.5" cy="8.5" r="2.6" fill="var(--accent)" />
        </svg>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pt-0.5">
        <div className="flex items-center gap-2 mb-1.5">
          <span
            className="text-[0.8rem] font-semibold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            Sutra
          </span>
          {message.transport && (
            <span
              className="text-[0.63rem] font-mono uppercase tracking-[0.08em] px-1.5 py-0.5 rounded"
              style={{
                color: message.transport === 'stream' ? 'var(--accent)' : 'var(--ink-muted)',
                backgroundColor: message.transport === 'stream' ? 'var(--accent-soft)' : 'var(--bg-hover)',
              }}
            >
              {message.transport === 'stream' ? 'SSE' : 'JSON'}
            </span>
          )}
          {isStreaming && (
            <span className="text-[0.7rem] font-mono" style={{ color: 'var(--accent)' }}>
              {awaitingFirstToken ? 'Thinking…' : 'Streaming…'}
            </span>
          )}
          {message.stopped && !isStreaming && (
            <span
              className="text-[0.66rem] font-mono px-1.5 py-0.5 rounded"
              style={{ color: 'var(--amber)', backgroundColor: 'var(--amber-soft)' }}
            >
              Stopped
            </span>
          )}
        </div>

        {awaitingFirstToken ? (
          <div className="flex items-center gap-1.5 py-2.5">
            <span
              className="w-2 h-2 rounded-full wave-dot"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <span
              className="w-2 h-2 rounded-full wave-dot"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <span
              className="w-2 h-2 rounded-full wave-dot"
              style={{ backgroundColor: 'var(--accent)' }}
            />
          </div>
        ) : isError && !message.content ? (
          <div
            className="inline-flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl text-[0.84rem]"
            style={{
              backgroundColor: 'var(--rose-soft)',
              border: '1px solid rgba(220, 109, 102, 0.3)',
              color: 'var(--rose)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{message.error || 'Failed to generate a response.'}</span>
          </div>
        ) : (
          <>
            <MarkdownMessage content={message.content} streaming={isStreaming} />
            {isError && message.error && (
              <div
                className="mt-2.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-[0.76rem]"
                style={{
                  backgroundColor: 'var(--rose-soft)',
                  color: 'var(--rose)',
                }}
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{message.error}</span>
              </div>
            )}
          </>
        )}

        {/* Action & Telemetry Footer */}
        {!isStreaming && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2.5">
            <div className="flex items-center gap-1">
              {message.content && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[0.72rem] transition-colors cursor-pointer"
                  style={{
                    color: copied ? 'var(--sage)' : 'var(--ink-muted)',
                    backgroundColor: copied ? 'var(--sage-soft)' : 'transparent',
                  }}
                  title="Copy markdown"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              )}

              {isLastAssistant && onRegenerate && !isBusy && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[0.72rem] transition-colors cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                  title="Regenerate response"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[0.68rem] font-mono" style={{ color: 'var(--ink-faint)' }}>
              {message.latencyMs !== undefined && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {message.latencyMs < 1000
                    ? `${Math.round(message.latencyMs)}ms`
                    : `${(message.latencyMs / 1000).toFixed(2)}s`}
                </span>
              )}
              {message.usage ? (
                <span
                  className="px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    color: 'var(--sage)',
                  }}
                  title={`Input: ${message.usage.input_token} · Output: ${message.usage.output_token}`}
                >
                  {formatNumber(message.usage.total_tokens)} tok
                  {message.usage.context_used_pct !== null
                    ? ` · ${message.usage.context_used_pct}%`
                    : ''}
                </span>
              ) : (
                message.estimatedTokens > 0 && (
                  <span>~{formatNumber(message.estimatedTokens)} est. tok</span>
                )
              )}
              {message.requestId && (
                <span className="hidden sm:inline opacity-70" title="X-Request-ID middleware header">
                  #{message.requestId}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
