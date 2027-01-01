import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  Clock,
  Download,
  Menu,
  MessageSquarePlus,
  PanelRight,
  Search,
} from 'lucide-react'
import type {
  ChatMessage,
  ChatTransport,
  DocumentItem,
  HealthState,
  ModelInfo,
  RequestTelemetry,
  ThemeMode,
  Thread,
  ToastItem,
  User,
} from './types'
import {
  ApiError,
  checkHealth,
  configureApiCallbacks,
  createThread,
  deleteThread,
  fetchCurrentUser,
  fetchDocuments,
  fetchModels,
  fetchThreads,
  hasConfiguredApiBase,
  sendChatStandard,
  sendChatStream,
  uploadDocument,
} from './lib/api'
import {
  getStoredInspectorOpen,
  getStoredModelId,
  getStoredTheme,
  getStoredToken,
  getStoredTransport,
  loadUserMessages,
  loadUserTitleOverrides,
  saveUserMessages,
  saveUserTitleOverrides,
  setStoredInspectorOpen,
  setStoredModelId,
  setStoredTheme,
  setStoredToken,
  setStoredTransport,
} from './lib/storage'
import {
  DEFAULT_CONTEXT_WINDOW,
  buildMarkdownExport,
  deriveTitleFromQuery,
  downloadFile,
  estimateTokens,
} from './lib/tokens'
import { AuthScreen } from './components/AuthScreen'
import { CommandPalette } from './components/CommandPalette'
import { Composer } from './components/Composer'
import { ContextMiniRing } from './components/ContextGauge'
import { ContextInspector } from './components/ContextInspector'
import { EmptyStage } from './components/EmptyStage'
import { Logo } from './components/Logo'
import { MessageBubble } from './components/MessageBubble'
import { Sidebar } from './components/Sidebar'
import { ServerConfigModal } from './components/ServerConfigModal'
import { ToastStack } from './components/Toast'

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme())
  const [transport, setTransport] = useState<ChatTransport>(() => getStoredTransport())
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(() => getStoredInspectorOpen())
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [serverModalOpen, setServerModalOpen] = useState<boolean>(() => !hasConfiguredApiBase())
  const [serverModalReason, setServerModalReason] = useState<string | null>(() =>
    hasConfiguredApiBase()
      ? null
      : 'Paste your FastAPI or Cloudflare Tunnel URL to connect this frontend.'
  )
  const autoPromptedOfflineRef = useRef(false)
  const [apiVersion, setApiVersion] = useState(0)

  const [token, setToken] = useState<string | null>(() => getStoredToken())
  const [user, setUser] = useState<User | null>(null)
  const [bootstrapping, setBootstrapping] = useState<boolean>(() => Boolean(getStoredToken()))
  const [authNotice, setAuthNotice] = useState<string | null>(null)

  const [threads, setThreads] = useState<Thread[]>([])
  const [loadingThreads, setLoadingThreads] = useState(false)
  const [models, setModels] = useState<ModelInfo[]>([])
  const [loadingModels, setLoadingModels] = useState(false)
  const [selectedModelId, setSelectedModelId] = useState<string | null>(() => getStoredModelId())
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)
  const [messagesByThread, setMessagesByThread] = useState<Record<string, ChatMessage[]>>({})
  const [titleOverrides, setTitleOverrides] = useState<Record<string, string>>({})
  const [documentsByThread, setDocumentsByThread] = useState<Record<string, DocumentItem[]>>({})
  const [loadingDocuments, setLoadingDocuments] = useState(false)
  const [uploadingDocName, setUploadingDocName] = useState<string | null>(null)

  const [draft, setDraft] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [telemetry, setTelemetry] = useState<RequestTelemetry[]>([])
  const [health, setHealth] = useState<HealthState>({
    status: 'checking',
    latencyMs: null,
    lastChecked: null,
  })
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [showJumpToBottom, setShowJumpToBottom] = useState(false)

  const abortRef = useRef<AbortController | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)

  // Toasts
  const pushToast = useCallback((kind: ToastItem['kind'], message: string) => {
    const id = crypto.randomUUID()
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3400)
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Theme sync
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    setStoredTheme(theme)
  }, [theme])

  useEffect(() => {
    setStoredTransport(transport)
  }, [transport])

  useEffect(() => {
    setStoredInspectorOpen(inspectorOpen)
  }, [inspectorOpen])

  useEffect(() => {
    setStoredModelId(selectedModelId)
  }, [selectedModelId])

  // Persist user-scoped message transcripts & local title overrides
  useEffect(() => {
    if (user?.id) {
      saveUserMessages(user.id, messagesByThread)
    }
  }, [user?.id, messagesByThread])

  useEffect(() => {
    if (user?.id) {
      saveUserTitleOverrides(user.id, titleOverrides)
    }
  }, [user?.id, titleOverrides])

  // Sign out helper
  const handleSignOut = useCallback(
    (notice?: string) => {
      abortRef.current?.abort()
      abortRef.current = null
      setIsStreaming(false)
      setStoredToken(null)
      setToken(null)
      setUser(null)
      setThreads([])
      setModels([])
      setActiveThreadId(null)
      setMessagesByThread({})
      setTitleOverrides({})
      setDocumentsByThread({})
      setUploadingDocName(null)
      setDraft('')
      setMobileSidebarOpen(false)
      setPaletteOpen(false)
      setAuthNotice(notice ?? null)
    },
    []
  )

  // Wire global API callbacks (telemetry + 401 redirect)
  useEffect(() => {
    configureApiCallbacks({
      onTelemetry: (entry) => {
        setTelemetry((prev) => [entry, ...prev].slice(0, 24))
      },
      onUnauthorized: () => {
        handleSignOut('Your session expired. Please sign in again.')
      },
    })
  }, [handleSignOut])

  // Periodic health check
  useEffect(() => {
    let active = true
    const run = async () => {
      if (!hasConfiguredApiBase()) {
        setHealth({ status: 'offline', latencyMs: null, lastChecked: new Date().toISOString() })
        return
      }
      const res = await checkHealth()
      if (!active) return
      setHealth({
        status: res.ok ? 'online' : 'offline',
        latencyMs: res.latencyMs,
        lastChecked: new Date().toISOString(),
      })
      if (!res.ok && !autoPromptedOfflineRef.current) {
        autoPromptedOfflineRef.current = true
        setServerModalReason(
          'Could not reach the saved backend URL. Paste your latest Cloudflare tunnel URL to reconnect.'
        )
        setServerModalOpen(true)
      }
    }
    run()
    const timer = window.setInterval(run, 30_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [apiVersion])

  const applyModelsResponse = useCallback(
    (resp: { default_model: string | null; models: ModelInfo[] }) => {
      setModels(resp.models)
      setSelectedModelId((prev) => {
        if (prev && resp.models.some((m) => m.id === prev && m.available)) return prev
        if (resp.default_model && resp.models.some((m) => m.id === resp.default_model && m.available)) {
          return resp.default_model
        }
        return resp.models.find((m) => m.available)?.id ?? null
      })
    },
    []
  )

  const handleRefreshModels = useCallback(async () => {
    if (!token) return
    setLoadingModels(true)
    try {
      const resp = await fetchModels(token)
      applyModelsResponse(resp)
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to refresh models.')
    } finally {
      setLoadingModels(false)
    }
  }, [token, applyModelsResponse, pushToast])

  // Load user session, models, and threads when token changes
  useEffect(() => {
    if (!token) {
      setBootstrapping(false)
      return
    }

    let cancelled = false
    const hydrate = async () => {
      setBootstrapping(true)
      setLoadingThreads(true)
      setLoadingModels(true)
      try {
        const [me, list, modelsResp] = await Promise.all([
          fetchCurrentUser(token),
          fetchThreads(token),
          fetchModels(token).catch(() => null),
        ])
        if (cancelled) return
        setUser(me)
        setThreads(list)
        if (modelsResp) {
          applyModelsResponse(modelsResp)
        }
        setMessagesByThread(loadUserMessages(me.id))
        setTitleOverrides(loadUserTitleOverrides(me.id))
        setActiveThreadId((prev) => {
          if (prev && list.some((t) => t.thread_id === prev)) return prev
          return list[0]?.thread_id ?? null
        })
      } catch (err) {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) {
          handleSignOut('Your session expired. Please sign in again.')
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to load workspace.')
        }
      } finally {
        if (!cancelled) {
          setBootstrapping(false)
          setLoadingThreads(false)
          setLoadingModels(false)
        }
      }
    }

    hydrate()
    return () => {
      cancelled = true
    }
  }, [token, apiVersion, handleSignOut, pushToast, applyModelsResponse])

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!user) return
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      } else if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setInspectorOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [user])

  // Scroll helpers
  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior })
    stickToBottomRef.current = true
    setShowJumpToBottom(false)
  }, [])

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const nearBottom = distanceFromBottom < 120
    stickToBottomRef.current = nearBottom
    setShowJumpToBottom(!nearBottom && el.scrollHeight > el.clientHeight + 200)
  }, [])

  const activeThread = useMemo(
    () => threads.find((t) => t.thread_id === activeThreadId) ?? null,
    [threads, activeThreadId]
  )

  const activeMessages = useMemo(
    () => (activeThreadId ? messagesByThread[activeThreadId] ?? [] : []),
    [activeThreadId, messagesByThread]
  )

  const activeDocuments = useMemo(
    () => (activeThreadId ? documentsByThread[activeThreadId] ?? [] : []),
    [activeThreadId, documentsByThread]
  )

  // Fetch thread documents when active thread changes
  useEffect(() => {
    if (!token || !activeThreadId) return
    let cancelled = false
    const loadDocs = async () => {
      setLoadingDocuments(true)
      try {
        const docs = await fetchDocuments(token, activeThreadId)
        if (cancelled) return
        setDocumentsByThread((prev) => {
          // If backend returned docs, replace; otherwise keep any locally uploaded ones
          if (docs.length > 0) return { ...prev, [activeThreadId]: docs }
          return prev[activeThreadId] ? prev : { ...prev, [activeThreadId]: [] }
        })
      } catch {
        // Non-fatal: keep existing local list if GET /documents fails or isn't implemented yet
      } finally {
        if (!cancelled) setLoadingDocuments(false)
      }
    }
    loadDocs()
    return () => {
      cancelled = true
    }
  }, [token, activeThreadId, apiVersion])

  const activeTitle = activeThread
    ? titleOverrides[activeThread.thread_id] || activeThread.title
    : 'New Thread'

  useEffect(() => {
    if (stickToBottomRef.current) {
      scrollToBottom('auto')
    }
  }, [activeMessages, scrollToBottom])

  useEffect(() => {
    stickToBottomRef.current = true
    setShowJumpToBottom(false)
    setTimeout(() => scrollToBottom('auto'), 20)
  }, [activeThreadId, scrollToBottom])

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) ?? null,
    [models, selectedModelId]
  )

  // Context pct calculation for header mini-ring & composer edge bar
  const contextSummary = useMemo(() => {
    const activeWindow = selectedModel?.context_window ?? DEFAULT_CONTEXT_WINDOW
    const withUsage = activeMessages.filter((m) => m.role === 'assistant' && m.usage)
    if (withUsage.length > 0) {
      const latest = withUsage[withUsage.length - 1].usage!
      const windowSize = latest.context_window ?? activeWindow
      const pct =
        latest.context_used_pct ??
        Number(((latest.total_tokens / windowSize) * 100).toFixed(2))
      return { pct, tokens: latest.total_tokens, isEst: false }
    }
    const est = activeMessages.reduce((s, m) => s + m.estimatedTokens, 0)
    const pct = Number(((est / activeWindow) * 100).toFixed(2))
    return { pct, tokens: est, isEst: true }
  }, [activeMessages, selectedModel])

  const latestLatencyMs = useMemo(() => {
    const found = [...activeMessages].reverse().find((m) => m.latencyMs !== undefined)
    return found?.latencyMs ?? telemetry[0]?.durationMs ?? null
  }, [activeMessages, telemetry])

  const messageCounts = useMemo(() => {
    const map: Record<string, number> = {}
    for (const [tid, list] of Object.entries(messagesByThread)) {
      map[tid] = list.length
    }
    return map
  }, [messagesByThread])

  // Actions
  const handleAuthenticated = useCallback(
    (newToken: string, email: string) => {
      setAuthNotice(null)
      setStoredToken(newToken)
      setToken(newToken)
      pushToast('success', `Signed in as ${email}`)
    },
    [pushToast]
  )

  const handleNewThread = useCallback(async (): Promise<Thread | null> => {
    if (!token) return null
    try {
      const created = await createThread(token, 'New Chat')
      setThreads((prev) => [created, ...prev])
      setActiveThreadId(created.thread_id)
      setMessagesByThread((prev) => ({
        ...prev,
        [created.thread_id]: prev[created.thread_id] ?? [],
      }))
      pushToast('info', 'New thread ready.')
      return created
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to create thread.')
      return null
    }
  }, [token, pushToast])

  const handleRenameThread = useCallback((threadId: string, title: string) => {
    const cleaned = title.slice(0, 100).trim()
    if (!cleaned) return
    setTitleOverrides((prev) => ({ ...prev, [threadId]: cleaned }))
  }, [])

  const handleDeleteThread = useCallback(
    async (threadId: string) => {
      if (!token) return
      try {
        await deleteThread(token, threadId)
        setThreads((prev) => {
          const remaining = prev.filter((t) => t.thread_id !== threadId)
          if (activeThreadId === threadId) {
            setActiveThreadId(remaining[0]?.thread_id ?? null)
          }
          return remaining
        })
        setMessagesByThread((prev) => {
          const next = { ...prev }
          delete next[threadId]
          return next
        })
        setTitleOverrides((prev) => {
          const next = { ...prev }
          delete next[threadId]
          return next
        })
        setDocumentsByThread((prev) => {
          const next = { ...prev }
          delete next[threadId]
          return next
        })
        pushToast('success', 'Thread deleted.')
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to delete thread.')
      }
    },
    [token, activeThreadId, pushToast]
  )

  const handleStopStreaming = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
  }, [])

  const sendQuery = useCallback(
    async (rawQuery: string) => {
      const query = rawQuery.trim()
      if (!query || !token || isStreaming) return

      let targetThreadId = activeThreadId
      let targetThread = threads.find((t) => t.thread_id === targetThreadId) ?? null

      // Auto-create a thread seamlessly if none exists yet
      if (!targetThreadId || !targetThread) {
        const autoTitle = deriveTitleFromQuery(query)
        try {
          const created = await createThread(token, autoTitle)
          setThreads((prev) => [created, ...prev])
          setActiveThreadId(created.thread_id)
          targetThreadId = created.thread_id
          targetThread = created
        } catch (err) {
          pushToast('error', err instanceof Error ? err.message : 'Could not create thread.')
          return
        }
      } else if (
        (targetThread.title === 'New Chat' && !titleOverrides[targetThreadId]) &&
        (messagesByThread[targetThreadId]?.length ?? 0) === 0
      ) {
        setTitleOverrides((prev) => ({
          ...prev,
          [targetThreadId!]: deriveTitleFromQuery(query),
        }))
      }

      const now = new Date().toISOString()
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: query,
        createdAt: now,
        estimatedTokens: estimateTokens(query),
        status: 'done',
      }
      const assistantMsgId = crypto.randomUUID()
      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: now,
        model: selectedModelId ?? undefined,
        estimatedTokens: 0,
        transport,
        status: 'streaming',
      }

      setDraft('')
      stickToBottomRef.current = true
      setMessagesByThread((prev) => ({
        ...prev,
        [targetThreadId!]: [...(prev[targetThreadId!] ?? []), userMsg, assistantPlaceholder],
      }))
      setIsStreaming(true)

      const controller = new AbortController()
      abortRef.current = controller

      const updateAssistant = (updater: (msg: ChatMessage) => ChatMessage) => {
        setMessagesByThread((prev) => {
          const list = prev[targetThreadId!] ?? []
          return {
            ...prev,
            [targetThreadId!]: list.map((m) => (m.id === assistantMsgId ? updater(m) : m)),
          }
        })
      }

      try {
        if (transport === 'stream') {
          const meta = await sendChatStream(
            token,
            targetThreadId,
            query,
            {
              onMeta: ({ requestId, latencyMs }) => {
                updateAssistant((m) => ({
                  ...m,
                  requestId: requestId ?? m.requestId,
                  latencyMs: latencyMs ?? m.latencyMs,
                }))
              },
              onToken: (tok) => {
                updateAssistant((m) => {
                  const nextContent = m.content + tok
                  return {
                    ...m,
                    content: nextContent,
                    estimatedTokens: estimateTokens(nextContent),
                  }
                })
              },
              onSources: (sources) => {
                updateAssistant((m) => ({ ...m, sources }))
              },
              onUsage: (usage, modelName) => {
                updateAssistant((m) => ({
                  ...m,
                  usage,
                  model: modelName ?? m.model,
                }))
              },
            },
            selectedModelId,
            controller.signal
          )

          updateAssistant((m) => ({
            ...m,
            status: 'done',
            latencyMs: meta.latencyMs,
            requestId: meta.requestId ?? m.requestId,
          }))
        } else {
          const res = await sendChatStandard(
            token,
            targetThreadId,
            query,
            selectedModelId,
            controller.signal
          )
          updateAssistant((m) => ({
            ...m,
            content: res.reply,
            model: res.model ?? m.model,
            sources: res.sources.length > 0 ? res.sources : m.sources,
            estimatedTokens: estimateTokens(res.reply),
            usage: res.usage,
            latencyMs: res.latencyMs ?? undefined,
            requestId: res.requestId ?? undefined,
            status: 'done',
          }))
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          updateAssistant((m) => ({
            ...m,
            status: 'done',
            stopped: true,
          }))
        } else {
          const message =
            err instanceof Error ? err.message : 'Unexpected error while calling chat API.'
          updateAssistant((m) => ({
            ...m,
            status: 'error',
            error: message,
          }))
          pushToast('error', message)
        }
      } finally {
        abortRef.current = null
        setIsStreaming(false)
      }
    },
    [token, isStreaming, activeThreadId, threads, titleOverrides, messagesByThread, transport, selectedModelId, pushToast]
  )

  const handleRegenerate = useCallback(() => {
    const lastUser = [...activeMessages].reverse().find((m) => m.role === 'user')
    if (lastUser) {
      sendQuery(lastUser.content)
    }
  }, [activeMessages, sendQuery])

  const handleCopyText = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text)
        pushToast('success', 'Copied to clipboard.')
      } catch {
        pushToast('error', 'Could not access clipboard.')
      }
    },
    [pushToast]
  )

  const handleExportMarkdown = useCallback(() => {
    if (!activeThread || activeMessages.length === 0) {
      pushToast('info', 'No messages to export yet.')
      return
    }
    const md = buildMarkdownExport(activeThread, activeTitle, activeMessages)
    const slug = activeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36) || 'thread'
    downloadFile(`${slug}.md`, md, 'text/markdown;charset=utf-8')
    pushToast('success', 'Exported Markdown transcript.')
  }, [activeThread, activeTitle, activeMessages, pushToast])

  const handleExportJson = useCallback(() => {
    if (!activeThread || activeMessages.length === 0) {
      pushToast('info', 'No messages to export yet.')
      return
    }
    const payload = {
      thread: activeThread,
      displayTitle: activeTitle,
      exportedAt: new Date().toISOString(),
      messages: activeMessages,
    }
    const slug = activeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36) || 'thread'
    downloadFile(`${slug}.json`, JSON.stringify(payload, null, 2), 'application/json')
    pushToast('success', 'Exported JSON transcript.')
  }, [activeThread, activeTitle, activeMessages, pushToast])

  const handleUploadFile = useCallback(
    async (file: File) => {
      if (!token || uploadingDocName) return

      const lowerName = file.name.toLowerCase()
      const allowed = ['.pdf', '.txt', '.md']
      if (!allowed.some((ext) => lowerName.endsWith(ext))) {
        pushToast('error', 'Unsupported file type. Upload a .pdf, .txt, or .md file.')
        return
      }
      if (file.size === 0) {
        pushToast('error', 'File is empty.')
        return
      }
      if (file.size > 10 * 1024 * 1024) {
        pushToast('error', 'File exceeds the 10 MB limit.')
        return
      }

      let targetThreadId = activeThreadId
      if (!targetThreadId) {
        const title = file.name.replace(/\.[^.]+$/, '').slice(0, 44) || 'Document Chat'
        try {
          const created = await createThread(token, title)
          setThreads((prev) => [created, ...prev])
          setActiveThreadId(created.thread_id)
          targetThreadId = created.thread_id
        } catch (err) {
          pushToast('error', err instanceof Error ? err.message : 'Could not create thread.')
          return
        }
      }

      setUploadingDocName(file.name)
      try {
        const doc = await uploadDocument(token, file, targetThreadId)
        setDocumentsByThread((prev) => ({
          ...prev,
          [targetThreadId!]: [doc, ...(prev[targetThreadId!] ?? [])],
        }))
        setInspectorOpen(true)
        pushToast('success', `Indexed ${doc.filename} (${doc.chunk_count} chunks)`)
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Document upload failed.')
      } finally {
        setUploadingDocName(null)
      }
    },
    [token, uploadingDocName, activeThreadId, pushToast]
  )

  const handleClearLocalMessages = useCallback(() => {
    if (!activeThreadId) return
    setMessagesByThread((prev) => ({ ...prev, [activeThreadId]: [] }))
    pushToast('info', 'Cleared local view. Server memory remains intact.')
  }, [activeThreadId, pushToast])

  const handleServerConnected = useCallback(
    (url: string, latencyMs: number | null) => {
      autoPromptedOfflineRef.current = false
      setServerModalReason(null)
      setHealth({
        status: 'online',
        latencyMs,
        lastChecked: new Date().toISOString(),
      })
      setApiVersion((v) => v + 1)
      pushToast('success', `Connected to ${url}`)
    },
    [pushToast]
  )

  const openServerConfig = useCallback(() => {
    setServerModalReason(null)
    setServerModalOpen(true)
  }, [])

  // Splash loading during initial token verification
  if (bootstrapping) {
    return (
      <div
        className="sutra-grain h-full w-full flex flex-col items-center justify-center gap-4"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
      >
        <Logo size={42} subtitle="Restoring session" />
        <div className="flex items-center gap-1.5 mt-1">
          <span className="w-1.5 h-1.5 rounded-full wave-dot" style={{ backgroundColor: 'var(--accent)' }} />
          <span className="w-1.5 h-1.5 rounded-full wave-dot" style={{ backgroundColor: 'var(--accent)' }} />
          <span className="w-1.5 h-1.5 rounded-full wave-dot" style={{ backgroundColor: 'var(--accent)' }} />
        </div>
      </div>
    )
  }

  // Unauthenticated Auth Studio
  if (!user || !token) {
    return (
      <>
        <AuthScreen
          health={health}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'ink' ? 'paper' : 'ink'))}
          onOpenServerConfig={openServerConfig}
          onAuthenticated={handleAuthenticated}
          notice={authNotice}
        />
        <ServerConfigModal
          open={serverModalOpen}
          onClose={() => setServerModalOpen(false)}
          onConnected={handleServerConnected}
          reason={serverModalReason}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    )
  }

  const lastAssistantId = [...activeMessages]
    .reverse()
    .find((m) => m.role === 'assistant')?.id

  return (
    <div
      className="sutra-grain h-full w-full flex overflow-hidden relative"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
    >
      {/* Left Rail — Thread Loom */}
      <Sidebar
        user={user}
        threads={threads}
        titleOverrides={titleOverrides}
        messageCounts={messageCounts}
        activeThreadId={activeThreadId}
        loadingThreads={loadingThreads}
        health={health}
        theme={theme}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectThread={(id) => setActiveThreadId(id)}
        onNewThread={handleNewThread}
        onRenameThread={handleRenameThread}
        onDeleteThread={handleDeleteThread}
        onToggleTheme={() => setTheme((t) => (t === 'ink' ? 'paper' : 'ink'))}
        onSignOut={() => handleSignOut()}
        onOpenServerConfig={openServerConfig}
      />

      {/* Center Stage — Conversation Canvas */}
      <main className="flex-1 min-w-0 flex flex-col h-full relative">
        {/* Top Bar */}
        <header
          className="h-[58px] shrink-0 px-3 sm:px-5 flex items-center justify-between gap-3 border-b backdrop-blur-md z-10"
          style={{
            backgroundColor: 'var(--bg-glass)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-lg cursor-pointer"
              style={{ color: 'var(--ink-secondary)' }}
              aria-label="Open threads"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1
                  className="text-[1.15rem] sm:text-[1.28rem] leading-none truncate font-normal"
                  style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-primary)' }}
                >
                  {activeTitle}
                </h1>
                {activeThread && (
                  <span
                    className="hidden md:inline text-[0.66rem] font-mono px-1.5 py-0.5 rounded shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-hover)',
                      color: 'var(--ink-faint)',
                    }}
                  >
                    {activeThread.thread_id.slice(0, 8)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Live latency badge */}
            {latestLatencyMs !== null && (
              <div
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[0.69rem] font-mono"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
                title="Latest FastAPI middleware response time (X-Process-Time-Ms)"
              >
                <Clock className="w-3 h-3" style={{ color: 'var(--sage)' }} />
                <span>
                  {latestLatencyMs < 1000
                    ? `${Math.round(latestLatencyMs)}ms`
                    : `${(latestLatencyMs / 1000).toFixed(2)}s`}
                </span>
              </div>
            )}

            {/* Quick Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[0.74rem] transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--ink-muted)',
              }}
              title="Open command palette (⌘K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="font-mono text-[0.67rem]">⌘K</span>
            </button>

            {/* Quick Export */}
            <button
              type="button"
              onClick={handleExportMarkdown}
              disabled={activeMessages.length === 0}
              className="hidden sm:inline-flex p-1.5 rounded-xl transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
              title="Export thread as Markdown"
              aria-label="Export Markdown"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* New Thread Icon on Mobile */}
            <button
              type="button"
              onClick={handleNewThread}
              className="sm:hidden p-1.5 rounded-xl cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
              aria-label="New thread"
            >
              <MessageSquarePlus className="w-4 h-4" />
            </button>

            {/* Context Window Mini-Ring Toggle */}
            <button
              type="button"
              onClick={() => setInspectorOpen((v) => !v)}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-[0.72rem] font-mono transition-all cursor-pointer"
              style={{
                backgroundColor: inspectorOpen ? 'var(--accent-soft)' : 'var(--bg-surface)',
                border: inspectorOpen
                  ? '1px solid var(--border-accent)'
                  : '1px solid var(--border-subtle)',
                color: inspectorOpen ? 'var(--accent)' : 'var(--ink-secondary)',
              }}
              title="Toggle Context Window Inspector (⌘B)"
            >
              <ContextMiniRing pct={contextSummary.pct} size={16} />
              <span className="hidden sm:inline">
                {contextSummary.pct < 1 && contextSummary.pct > 0
                  ? contextSummary.pct.toFixed(2)
                  : contextSummary.pct.toFixed(1)}
                %
              </span>
              <PanelRight className="w-3.5 h-3.5 opacity-80" />
            </button>
          </div>
        </header>

        {/* Scrollable Message Canvas */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto sutra-scroll"
        >
          {activeMessages.length === 0 ? (
            <EmptyStage
              userEmail={user.email}
              selectedModel={selectedModel}
              onPickPrompt={(p) => sendQuery(p)}
            />
          ) : (
            <div className="max-w-[800px] mx-auto px-4 sm:px-6 pt-7 pb-8 space-y-7">
              {activeMessages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  isLastAssistant={msg.id === lastAssistantId}
                  isBusy={isStreaming}
                  onCopy={handleCopyText}
                  onRegenerate={handleRegenerate}
                  onEditResend={(text) => setDraft(text)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Floating Jump-to-Latest Pill */}
        {showJumpToBottom && (
          <div className="flex justify-center -mt-12 mb-2 relative z-10 pointer-events-none">
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[0.73rem] font-medium backdrop-blur-md cursor-pointer animate-fade-up"
              style={{
                backgroundColor: 'var(--bg-glass)',
                boxShadow: 'var(--shadow-pop)',
                color: 'var(--ink-primary)',
              }}
            >
              <ArrowDown className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>Latest</span>
            </button>
          </div>
        )}

        {/* Docked Composer */}
        <Composer
          value={draft}
          onChange={setDraft}
          onSend={() => sendQuery(draft)}
          onStop={handleStopStreaming}
          isStreaming={isStreaming}
          disabled={false}
          transport={transport}
          onChangeTransport={setTransport}
          models={models}
          selectedModelId={selectedModelId}
          loadingModels={loadingModels}
          onSelectModel={(id) => {
            setSelectedModelId(id)
            const picked = models.find((m) => m.id === id)
            if (picked) pushToast('info', `Switched to ${picked.label}`)
          }}
          onRefreshModels={handleRefreshModels}
          documentCount={activeDocuments.length}
          uploadingDocName={uploadingDocName}
          onUploadFile={handleUploadFile}
          contextPct={contextSummary.pct}
          onOpenInspector={() => setInspectorOpen(true)}
        />
      </main>

      {/* Right Rail — Context & Telemetry Inspector */}
      <ContextInspector
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        thread={activeThread}
        threadTitle={activeTitle}
        selectedModel={selectedModel}
        documents={activeDocuments}
        loadingDocuments={loadingDocuments}
        uploadingDocName={uploadingDocName}
        onUploadFile={handleUploadFile}
        messages={activeMessages}
        telemetry={telemetry}
        onExportMarkdown={handleExportMarkdown}
        onExportJson={handleExportJson}
        onClearLocalMessages={handleClearLocalMessages}
        onDeleteThread={() => {
          if (activeThread) handleDeleteThread(activeThread.thread_id)
        }}
      />

      {/* Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        threads={threads}
        models={models}
        selectedModelId={selectedModelId}
        titleOverrides={titleOverrides}
        theme={theme}
        transport={transport}
        onSelectThread={(id) => setActiveThreadId(id)}
        onSelectModel={(id) => {
          setSelectedModelId(id)
          const picked = models.find((m) => m.id === id)
          if (picked) pushToast('info', `Switched to ${picked.label}`)
        }}
        onNewThread={handleNewThread}
        onToggleTheme={() => setTheme((t) => (t === 'ink' ? 'paper' : 'ink'))}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        onToggleTransport={() =>
          setTransport((t) => (t === 'stream' ? 'standard' : 'stream'))
        }
        onExportMarkdown={handleExportMarkdown}
        onOpenServerConfig={openServerConfig}
        onSignOut={() => handleSignOut()}
      />

      {/* Dynamic Backend Server URL Modal */}
      <ServerConfigModal
        open={serverModalOpen}
        onClose={() => setServerModalOpen(false)}
        onConnected={handleServerConnected}
        reason={serverModalReason}
      />

      {/* Subtle Toast Stack */}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
