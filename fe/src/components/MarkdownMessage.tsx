import { useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import hljs from 'highlight.js/lib/common'
import { Check, Copy, ExternalLink, Globe } from 'lucide-react'
import { extractCitations } from '../lib/tokens'
import type { SourceItem } from '../types'

interface CodeBlockProps {
  language: string
  code: string
}

function CodeBlock({ language, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)

  const highlightedHtml = useMemo(() => {
    try {
      if (language && hljs.getLanguage(language)) {
        return hljs.highlight(code, { language }).value
      }
      return hljs.highlightAuto(code).value
    } catch {
      return code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
    }
  }, [language, code])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore
    }
  }

  return (
    <div className="sutra-code-block rounded-xl overflow-hidden my-3.5 text-[0.82rem]">
      <div
        className="flex items-center justify-between px-3.5 py-2 border-b text-[0.71rem] font-mono"
        style={{
          borderColor: 'rgba(244,241,234,0.08)',
          backgroundColor: 'rgba(255,255,255,0.025)',
          color: '#9c968b',
        }}
      >
        <span className="uppercase tracking-wider">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md transition-colors hover:text-[#f4f1ea] hover:bg-white/10 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3" style={{ color: '#82c29d' }} />
              <span style={{ color: '#82c29d' }}>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto sutra-scroll m-0 leading-[1.6]">
        <code
          className="font-mono"
          dangerouslySetInnerHTML={{ __html: highlightedHtml }}
        />
      </pre>
    </div>
  )
}

interface MarkdownMessageProps {
  content: string
  streaming?: boolean
  sources?: SourceItem[]
}

export function MarkdownMessage({
  content,
  streaming = false,
  sources = [],
}: MarkdownMessageProps) {
  const citations = useMemo(() => {
    const merged: Array<{ url: string; label: string; title: string }> = []
    const seen = new Set<string>()

    // Prefer verified web_search sources emitted by the backend ToolMessage
    for (const s of sources) {
      try {
        const parsed = new URL(s.url)
        if (seen.has(parsed.href)) continue
        seen.add(parsed.href)
        const host = parsed.hostname.replace(/^www\./, '')
        merged.push({
          url: parsed.href,
          label: s.title ? `${s.title.slice(0, 44)}${s.title.length > 44 ? '…' : ''} · ${host}` : host,
          title: s.title || parsed.href,
        })
      } catch {
        // skip invalid URLs
      }
      if (merged.length >= 6) break
    }

    // Also include any inline URLs cited directly inside markdown text
    if (!streaming && merged.length < 6) {
      for (const c of extractCitations(content)) {
        if (seen.has(c.url)) continue
        seen.add(c.url)
        merged.push({ url: c.url, label: c.label, title: c.url })
        if (merged.length >= 6) break
      }
    }

    return merged
  }, [content, streaming, sources])

  return (
    <div>
      <div className={`sutra-prose ${streaming ? 'streaming-cursor' : ''}`}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            a({ href, children, ...props }) {
              return (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  {...props}
                >
                  {children}
                </a>
              )
            },
            pre({ children }) {
              return <>{children}</>
            },
            code({ className, children, ...props }) {
              const match = /language-([\w-]+)/.exec(className || '')
              const rawText = String(children).replace(/\n$/, '')
              const isBlock = Boolean(match) || rawText.includes('\n')
              if (isBlock) {
                return <CodeBlock language={match?.[1] ?? ''} code={rawText} />
              }
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              )
            },
          }}
        >
          {content}
        </ReactMarkdown>
      </div>

      {citations.length > 0 && (
        <div
          className="mt-4 pt-3 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="flex items-center gap-1.5 text-[0.68rem] font-mono uppercase tracking-[0.12em] mb-2"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Globe className="w-3 h-3" style={{ color: 'var(--slate-blue)' }} />
            <span>Sources cited ({citations.length})</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {citations.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[0.73rem] font-mono transition-all max-w-[320px]"
                style={{
                  backgroundColor: 'var(--slate-blue-soft)',
                  border: '1px solid rgba(120, 167, 216, 0.22)',
                  color: 'var(--slate-blue)',
                }}
                title={`${src.title}\n${src.url}`}
              >
                <span className="truncate">{src.label}</span>
                <ExternalLink className="w-3 h-3 shrink-0 opacity-65 group-hover:opacity-100" />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
