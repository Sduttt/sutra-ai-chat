import { useEffect, useRef, useState } from 'react'
import {
  Check,
  LogOut,
  MessageSquarePlus,
  Moon,
  Pencil,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import type { HealthState, ThemeMode, Thread, User } from '../types'
import { groupThreadsByDate } from '../lib/date'
import { Logo } from './Logo'

interface SidebarProps {
  user: User
  threads: Thread[]
  titleOverrides: Record<string, string>
  messageCounts: Record<string, number>
  activeThreadId: string | null
  loadingThreads: boolean
  health: HealthState
  theme: ThemeMode
  mobileOpen: boolean
  onCloseMobile: () => void
  onSelectThread: (threadId: string) => void
  onNewThread: () => void
  onRenameThread: (threadId: string, title: string) => void
  onDeleteThread: (threadId: string) => void
  onToggleTheme: () => void
  onSignOut: () => void
  onOpenServerConfig: () => void
}

export function Sidebar({
  user,
  threads,
  titleOverrides,
  messageCounts,
  activeThreadId,
  loadingThreads,
  health,
  theme,
  mobileOpen,
  onCloseMobile,
  onSelectThread,
  onNewThread,
  onRenameThread,
  onDeleteThread,
  onToggleTheme,
  onSignOut,
  onOpenServerConfig,
}: SidebarProps) {
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingValue, setEditingValue] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const editInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus()
      editInputRef.current.select()
    }
  }, [editingId])

  const getDisplayTitle = (t: Thread) => titleOverrides[t.thread_id] || t.title

  const filtered = threads.filter((t) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      getDisplayTitle(t).toLowerCase().includes(q) ||
      t.thread_id.toLowerCase().includes(q)
    )
  })

  const groups = groupThreadsByDate(filtered)

  const commitRename = () => {
    if (editingId) {
      const cleaned = editingValue.trim()
      if (cleaned) onRenameThread(editingId, cleaned)
    }
    setEditingId(null)
    setEditingValue('')
  }

  const userInitial = (user.email?.[0] ?? 'U').toUpperCase()

  const content = (
    <aside
      className="flex flex-col h-full w-[274px] shrink-0 border-r select-none"
      style={{
        backgroundColor: 'var(--bg-rail)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between">
        <Logo size={28} subtitle="Workspace" />
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg cursor-pointer"
          style={{ color: 'var(--ink-muted)' }}
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Action */}
      <div className="px-3 pb-2.5">
        <button
          type="button"
          onClick={() => {
            onNewThread()
            onCloseMobile()
          }}
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[0.84rem] font-medium transition-all cursor-pointer group"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-ink)',
            boxShadow: '0 8px 20px -12px var(--accent-glow)',
          }}
        >
          <span className="flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4" />
            <span>New Thread</span>
          </span>
          <kbd
            className="text-[0.66rem] font-mono px-1.5 py-0.5 rounded opacity-80"
            style={{ backgroundColor: 'rgba(0,0,0,0.16)' }}
          >
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-3">
        <div
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition-colors"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter threads…"
            className="w-full bg-transparent text-[0.8rem] outline-none placeholder:opacity-60"
            style={{ color: 'var(--ink-primary)' }}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
              aria-label="Clear filter"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Thread List */}
      <div className="flex-1 overflow-y-auto sutra-scroll px-2.5 pb-3">
        {loadingThreads && threads.length === 0 ? (
          <div className="space-y-2 px-1 pt-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-9 rounded-lg animate-pulse"
                style={{ backgroundColor: 'var(--bg-hover)' }}
              />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-[0.8rem]" style={{ color: 'var(--ink-muted)' }}>
              {search ? 'No matching threads.' : 'No threads woven yet.'}
            </p>
            {!search && (
              <p className="text-[0.72rem] mt-1" style={{ color: 'var(--ink-faint)' }}>
                Start a conversation to save memory in Postgres.
              </p>
            )}
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.label} className="mb-4">
              <div
                className="px-2.5 pb-1.5 text-[0.66rem] font-mono uppercase tracking-[0.12em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((thread) => {
                  const isActive = thread.thread_id === activeThreadId
                  const isEditing = editingId === thread.thread_id
                  const isConfirming = confirmDeleteId === thread.thread_id
                  const count = messageCounts[thread.thread_id] ?? 0
                  const displayTitle = getDisplayTitle(thread)

                  return (
                    <div
                      key={thread.thread_id}
                      onClick={() => {
                        if (!isEditing && !isConfirming) {
                          onSelectThread(thread.thread_id)
                          onCloseMobile()
                        }
                      }}
                      className="group relative flex items-center gap-2 px-2.5 py-2 rounded-xl transition-all cursor-pointer"
                      style={{
                        backgroundColor: isActive ? 'var(--bg-active)' : 'transparent',
                        color: isActive ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                        border: isActive
                          ? '1px solid var(--border-accent)'
                          : '1px solid transparent',
                      }}
                    >
                      {isActive && (
                        <span
                          className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-full"
                          style={{ backgroundColor: 'var(--accent)' }}
                        />
                      )}

                      {isEditing ? (
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <input
                            ref={editInputRef}
                            value={editingValue}
                            onChange={(e) => setEditingValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename()
                              if (e.key === 'Escape') {
                                setEditingId(null)
                                setEditingValue('')
                              }
                            }}
                            onBlur={commitRename}
                            className="w-full px-1.5 py-0.5 text-[0.81rem] rounded-md outline-none"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              border: '1px solid var(--border-accent)',
                              color: 'var(--ink-primary)',
                            }}
                          />
                        </div>
                      ) : isConfirming ? (
                        <div className="flex items-center justify-between gap-2 flex-1 min-w-0">
                          <span className="text-[0.76rem] font-medium truncate" style={{ color: 'var(--rose)' }}>
                            Delete thread?
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                onDeleteThread(thread.thread_id)
                                setConfirmDeleteId(null)
                              }}
                              className="p-1 rounded-md cursor-pointer"
                              style={{ backgroundColor: 'var(--rose-soft)', color: 'var(--rose)' }}
                              title="Confirm delete"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setConfirmDeleteId(null)
                              }}
                              className="p-1 rounded-md cursor-pointer"
                              style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--ink-muted)' }}
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex-1 min-w-0">
                            <div className="text-[0.82rem] truncate leading-snug font-medium">
                              {displayTitle}
                            </div>
                            {count > 0 && (
                              <div
                                className="text-[0.67rem] font-mono mt-0.5"
                                style={{ color: 'var(--ink-faint)' }}
                              >
                                {count} msg{count === 1 ? '' : 's'}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setEditingId(thread.thread_id)
                                setEditingValue(displayTitle)
                              }}
                              className="p-1 rounded-md hover:opacity-100 opacity-75 transition-opacity cursor-pointer"
                              style={{ color: 'var(--ink-secondary)' }}
                              title="Rename thread (local label)"
                              aria-label="Rename thread"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setConfirmDeleteId(thread.thread_id)
                              }}
                              className="p-1 rounded-md hover:opacity-100 opacity-75 transition-opacity cursor-pointer"
                              style={{ color: 'var(--rose)' }}
                              title="Delete thread"
                              aria-label="Delete thread"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Bottom Profile & Controls */}
      <div
        className="p-3 border-t space-y-2.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {/* API Status Row */}
        <button
          type="button"
          onClick={onOpenServerConfig}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[0.71rem] font-mono transition-colors cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border:
              health.status === 'offline'
                ? '1px solid rgba(220, 109, 102, 0.35)'
                : '1px solid var(--border-subtle)',
            color: 'var(--ink-secondary)',
          }}
          title="Configure backend server URL (⌘K also available)"
        >
          <span className="flex items-center gap-1.5">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                backgroundColor:
                  health.status === 'online'
                    ? 'var(--sage)'
                    : health.status === 'offline'
                      ? 'var(--rose)'
                      : 'var(--amber)',
              }}
            />
            <span>
              {health.status === 'online'
                ? 'FastAPI Live'
                : health.status === 'offline'
                  ? 'Set API URL'
                  : 'Connecting…'}
            </span>
          </span>
          <span style={{ color: 'var(--ink-faint)' }}>
            {health.latencyMs !== null ? `${health.latencyMs}ms` : '⋯'}
          </span>
        </button>

        {/* User Row */}
        <div className="flex items-center gap-2.5 px-1">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-[0.78rem] font-semibold shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--border-accent)',
            }}
          >
            {userInitial}
          </div>
          <div className="flex-1 min-w-0">
            <div
              className="text-[0.8rem] font-medium truncate"
              style={{ color: 'var(--ink-primary)' }}
              title={user.email}
            >
              {user.email}
            </div>
            <div className="text-[0.66rem] font-mono truncate" style={{ color: 'var(--ink-faint)' }}>
              {user.id.slice(0, 8)}…
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-1.5 rounded-lg transition-colors cursor-pointer"
            style={{ color: 'var(--ink-secondary)' }}
            title={`Switch to ${theme === 'ink' ? 'Paper' : 'Ink'} theme`}
            aria-label="Toggle theme"
          >
            {theme === 'ink' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="p-1.5 rounded-lg transition-colors cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  )

  return (
    <>
      {/* Desktop persistent rail */}
      <div className="hidden lg:block h-full">{content}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full animate-fade-up">{content}</div>
        </div>
      )}
    </>
  )
}
