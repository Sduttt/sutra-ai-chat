import { ArrowUpRight, Brain, Code2, Globe, Sparkles } from 'lucide-react'
import type { ModelInfo } from '../types'
import { formatCompact } from '../lib/tokens'

interface EmptyStageProps {
  userEmail: string
  selectedModel: ModelInfo | null
  onPickPrompt: (prompt: string) => void
}

const STARTERS = [
  {
    icon: Globe,
    category: 'Live Web Search',
    title: 'Summarize today’s top AI developments',
    prompt: 'Search the web for the latest major AI developments and cite your source URLs.',
    tone: 'var(--slate-blue)',
    bg: 'var(--slate-blue-soft)',
  },
  {
    icon: Brain,
    category: 'Persistent Memory',
    title: 'Remember context across turns',
    prompt: 'Remember this: I am building a FastAPI + React AI workspace called Sutra. Acknowledge briefly so we can test memory next.',
    tone: 'var(--accent)',
    bg: 'var(--accent-soft)',
  },
  {
    icon: Code2,
    category: 'Architecture',
    title: 'Design a clean SSE streaming hook',
    prompt: 'Write a concise TypeScript helper that parses Server-Sent Events (SSE) with AbortController support and explain edge cases.',
    tone: 'var(--sage)',
    bg: 'var(--sage-soft)',
  },
  {
    icon: Sparkles,
    category: 'Synthesis',
    title: 'Compare context summarization strategies',
    prompt: 'Compare sliding window memory, token-triggered summarization, and retrieval memory for long multi-turn LLM chats in a crisp table.',
    tone: 'var(--amber)',
    bg: 'var(--amber-soft)',
  },
]

export function EmptyStage({ userEmail, selectedModel, onPickPrompt }: EmptyStageProps) {
  const firstName = userEmail.split('@')[0]?.replace(/[._-]/g, ' ') || 'there'
  const greetingName = firstName.charAt(0).toUpperCase() + firstName.slice(1)

  return (
    <div className="relative flex-1 flex flex-col items-center justify-center px-5 py-12 min-h-[60vh]">
      {/* Soft ambient radial warmth */}
      <div
        className="pointer-events-none absolute w-[480px] h-[320px] rounded-full blur-[110px] opacity-35 -top-4"
        style={{
          background: 'radial-gradient(circle, var(--accent-glow) 0%, transparent 72%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[700px] animate-fade-up">
        <div className="text-center mb-10">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[0.71rem] font-mono mb-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
            <span>
              {selectedModel
                ? `${selectedModel.label} · ${formatCompact(selectedModel.context_window)} ctx${selectedModel.supports_tools ? ' · Web Search' : ''}`
                : 'Persistent Memory · Live Context'}
            </span>
          </div>

          <h1
            className="text-[2.45rem] sm:text-[3.2rem] leading-[1.08] font-normal tracking-[-0.02em]"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-primary)' }}
          >
            Good to see you,{' '}
            <span className="italic" style={{ color: 'var(--accent)' }}>
              {greetingName}.
            </span>
          </h1>

          <p
            className="mt-3 text-[0.94rem] max-w-md mx-auto leading-relaxed"
            style={{ color: 'var(--ink-muted)' }}
          >
            Begin a thread below. Every turn tracks live token usage, context headroom, and
            backend latency in real time.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {STARTERS.map(({ icon: Icon, category, title, prompt, tone, bg }) => (
            <button
              key={title}
              type="button"
              onClick={() => onPickPrompt(prompt)}
              className="group text-left p-4 rounded-2xl transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-accent)'
                e.currentTarget.style.backgroundColor = 'var(--bg-elevated)'
                e.currentTarget.style.transform = 'translateY(-1px)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-subtle)'
                e.currentTarget.style.backgroundColor = 'var(--bg-surface)'
                e.currentTarget.style.transform = 'translateY(0)'
              }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="inline-flex items-center gap-1.5 text-[0.68rem] font-mono uppercase tracking-[0.1em] px-2 py-0.5 rounded-md"
                  style={{ color: tone, backgroundColor: bg }}
                >
                  <Icon className="w-3 h-3" />
                  <span>{category}</span>
                </span>
                <ArrowUpRight
                  className="w-4 h-4 opacity-0 -translate-x-1 group-hover:opacity-80 group-hover:translate-x-0 transition-all"
                  style={{ color: 'var(--accent)' }}
                />
              </div>

              <div>
                <div
                  className="text-[0.88rem] font-semibold leading-snug"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {title}
                </div>
                <p
                  className="text-[0.77rem] mt-1 line-clamp-2 leading-relaxed"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {prompt}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
