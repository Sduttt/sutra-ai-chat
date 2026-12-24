import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Cpu,
  Download,
  Layers,
  LogOut,
  MessageSquare,
  MessageSquarePlus,
  Moon,
  Search,
  Server,
  Sun,
  Zap,
} from 'lucide-react'
import type { ChatTransport, ModelInfo, ThemeMode, Thread } from '../types'
import { formatCompact } from '../lib/tokens'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  threads: Thread[]
  models: ModelInfo[]
  selectedModelId: string | null
  titleOverrides: Record<string, string>
  theme: ThemeMode
  transport: ChatTransport
  onSelectThread: (id: string) => void
  onSelectModel: (id: string) => void
  onNewThread: () => void
  onToggleTheme: () => void
  onToggleInspector: () => void
  onToggleTransport: () => void
  onExportMarkdown: () => void
  onOpenServerConfig: () => void
  onSignOut: () => void
}

interface PaletteItem {
  id: string
  group: 'Actions' | 'Models' | 'Threads'
  label: string
  hint?: string
  icon: typeof Search
  run: () => void
}

export function CommandPalette({
  open,
  onClose,
  threads,
  models,
  selectedModelId,
  titleOverrides,
  theme,
  transport,
  onSelectThread,
  onSelectModel,
  onNewThread,
  onToggleTheme,
  onToggleInspector,
  onToggleTransport,
  onExportMarkdown,
  onOpenServerConfig,
  onSignOut,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setSelectedIndex(0)
      setTimeout(() => inputRef.current?.focus(), 10)
    }
  }, [open])

  const items = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      {
        id: 'new-thread',
        group: 'Actions',
        label: 'New Thread',
        hint: 'Create',
        icon: MessageSquarePlus,
        run: onNewThread,
      },
      {
        id: 'toggle-inspector',
        group: 'Actions',
        label: 'Toggle Context Inspector',
        hint: 'Panel',
        icon: Layers,
        run: onToggleInspector,
      },
      {
        id: 'toggle-transport',
        group: 'Actions',
        label: `Switch transport to ${transport === 'stream' ? 'JSON (/chat)' : 'SSE Stream (/chat/stream)'}`,
        hint: 'API',
        icon: Zap,
        run: onToggleTransport,
      },
      {
        id: 'toggle-theme',
        group: 'Actions',
        label: `Switch theme to ${theme === 'ink' ? 'Paper (Light)' : 'Ink (Dark)'}`,
        hint: 'Theme',
        icon: theme === 'ink' ? Sun : Moon,
        run: onToggleTheme,
      },
      {
        id: 'export-md',
        group: 'Actions',
        label: 'Export active thread as Markdown',
        hint: 'File',
        icon: Download,
        run: onExportMarkdown,
      },
      {
        id: 'server-url',
        group: 'Actions',
        label: 'Configure Backend Server URL',
        hint: 'API',
        icon: Server,
        run: onOpenServerConfig,
      },
      {
        id: 'sign-out',
        group: 'Actions',
        label: 'Sign out',
        hint: 'Auth',
        icon: LogOut,
        run: onSignOut,
      },
    ]

    const modelItems: PaletteItem[] = models
      .filter((m) => m.available)
      .map((m) => ({
        id: `model-${m.id}`,
        group: 'Models',
        label: m.label,
        hint: `${m.id === selectedModelId ? 'Active · ' : ''}${formatCompact(m.context_window)}`,
        icon: Cpu,
        run: () => onSelectModel(m.id),
      }))

    const threadItems: PaletteItem[] = threads.map((t) => ({
      id: `thread-${t.thread_id}`,
      group: 'Threads',
      label: titleOverrides[t.thread_id] || t.title,
      hint: t.thread_id.slice(0, 8),
      icon: MessageSquare,
      run: () => onSelectThread(t.thread_id),
    }))

    const all = [...actions, ...modelItems, ...threadItems]
    if (!query.trim()) return all
    const q = query.toLowerCase()
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint?.toLowerCase().includes(q) ?? false)
    )
  }, [
    query,
    threads,
    models,
    selectedModelId,
    titleOverrides,
    theme,
    transport,
    onNewThread,
    onToggleInspector,
    onToggleTransport,
    onToggleTheme,
    onExportMarkdown,
    onOpenServerConfig,
    onSignOut,
    onSelectThread,
    onSelectModel,
  ])

  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((i) => Math.min(items.length - 1, i + 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((i) => Math.max(0, i - 1))
      } else if (e.key === 'Enter' && items[selectedIndex]) {
        e.preventDefault()
        items[selectedIndex].run()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, items, selectedIndex, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[3px]"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full max-w-[540px] rounded-2xl overflow-hidden animate-modal-in"
        style={{
          backgroundColor: 'var(--bg-surface)',
          boxShadow: 'var(--shadow-pop)',
        }}
      >
        <div
          className="flex items-center gap-3 px-4 py-3 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a thread or run a command…"
            className="w-full bg-transparent text-[0.9rem] outline-none placeholder:opacity-55"
            style={{ color: 'var(--ink-primary)' }}
          />
          <kbd
            className="text-[0.66rem] font-mono px-1.5 py-0.5 rounded shrink-0"
            style={{
              backgroundColor: 'var(--bg-hover)',
              color: 'var(--ink-muted)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-[340px] overflow-y-auto sutra-scroll p-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-[0.83rem]" style={{ color: 'var(--ink-muted)' }}>
              No commands or threads match “{query}”.
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon
              const active = idx === selectedIndex
              const showGroupHeader =
                idx === 0 || items[idx - 1].group !== item.group

              return (
                <div key={item.id}>
                  {showGroupHeader && (
                    <div
                      className="px-2.5 pt-2 pb-1 text-[0.65rem] font-mono uppercase tracking-[0.12em]"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => {
                      item.run()
                      onClose()
                    }}
                    className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--bg-active)' : 'transparent',
                      color: active ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className="w-4 h-4 shrink-0"
                        style={{ color: active ? 'var(--accent)' : 'var(--ink-muted)' }}
                      />
                      <span className="text-[0.84rem] truncate">{item.label}</span>
                    </div>
                    {item.hint && (
                      <span
                        className="text-[0.68rem] font-mono shrink-0"
                        style={{ color: 'var(--ink-faint)' }}
                      >
                        {item.hint}
                      </span>
                    )}
                  </button>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
