import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Copy, Link2, RotateCcw, Server, X, AlertCircle } from 'lucide-react'
import { checkHealth, getApiBase, getDefaultEnvApiBase, setRuntimeApiBase } from '../lib/api'
import { normalizeApiUrl } from '../lib/storage'

interface ServerConfigModalProps {
  open: boolean
  onClose: () => void
  onConnected: (url: string, latencyMs: number | null) => void
  reason?: string | null
}

export function ServerConfigModal({
  open,
  onClose,
  onConnected,
  reason,
}: ServerConfigModalProps) {
  const [url, setUrl] = useState('')
  const [testing, setTesting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)

  const defaultBase = getDefaultEnvApiBase()

  useEffect(() => {
    if (open) {
      setUrl(getApiBase())
      setError(null)
      setSuccess(null)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const normalizedPreview = normalizeApiUrl(url)

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    const target = normalizeApiUrl(url)
    if (!target) {
      setError('Please enter your FastAPI / Cloudflare tunnel URL.')
      return
    }

    setTesting(true)
    const res = await checkHealth(target)
    setTesting(false)

    if (!res.ok) {
      setError(res.error || 'Could not reach backend health check.')
      return
    }

    const saved = setRuntimeApiBase(target)
    setSuccess(`Connected${res.latencyMs !== null ? ` (${res.latencyMs}ms)` : ''}!`)
    onConnected(saved, res.latencyMs)
    setTimeout(() => {
      onClose()
    }, 350)
  }

  const handleReset = () => {
    const fallback = setRuntimeApiBase(null)
    setUrl(fallback)
    setError(null)
    setSuccess(fallback ? `Reset to default: ${fallback}` : 'Cleared saved backend URL.')
  }

  const handleCopyShareLink = async () => {
    if (!normalizedPreview || normalizedPreview.startsWith('/')) return
    const shareUrl = `${window.location.origin}${window.location.pathname}?api=${encodeURIComponent(normalizedPreview)}`
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 1800)
    } catch {
      // ignore
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Connect Backend Server"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[3px]"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full max-w-[460px] rounded-2xl overflow-hidden animate-modal-in"
        style={{
          backgroundColor: 'var(--bg-surface)',
          boxShadow: 'var(--shadow-pop)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="p-2 rounded-xl"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[0.95rem] font-semibold leading-tight">
                Backend Server URL
              </h3>
              <p className="text-[0.73rem] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                Saved in your browser — no Netlify redeploy needed
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConnect} className="p-5 space-y-4">
          {reason && !error && !success && (
            <div
              className="px-3.5 py-2.5 rounded-xl text-[0.79rem] leading-relaxed"
              style={{
                backgroundColor: 'var(--amber-soft)',
                border: '1px solid rgba(226, 180, 94, 0.3)',
                color: 'var(--amber)',
              }}
            >
              {reason}
            </div>
          )}

          <div>
            <label
              htmlFor="backend-url-input"
              className="block text-[0.72rem] font-mono uppercase tracking-[0.12em] mb-1.5"
              style={{ color: 'var(--ink-secondary)' }}
            >
              FastAPI / Tunnel URL
            </label>
            <div
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                border: '1px solid var(--border-strong)',
              }}
            >
              <Link2 className="w-4 h-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <input
                id="backend-url-input"
                type="text"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value)
                  setError(null)
                  setSuccess(null)
                }}
                placeholder="https://xxxx-xxxx.trycloudflare.com"
                autoFocus
                className="w-full bg-transparent text-[0.85rem] font-mono outline-none placeholder:opacity-50"
                style={{ color: 'var(--ink-primary)' }}
              />
            </div>
            <p className="text-[0.7rem] mt-1.5 leading-relaxed" style={{ color: 'var(--ink-faint)' }}>
              Tip: Run <code className="font-mono">cloudflared tunnel --url http://localhost:8000</code> and paste the URL here. You can also open <code className="font-mono">?api=&lt;url&gt;</code> to auto-connect.
            </p>
          </div>

          {error && (
            <div
              className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl text-[0.79rem] leading-snug"
              style={{
                backgroundColor: 'var(--rose-soft)',
                border: '1px solid rgba(220, 109, 102, 0.3)',
                color: 'var(--rose)',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-[0.8rem]"
              style={{
                backgroundColor: 'var(--sage-soft)',
                border: '1px solid rgba(99, 176, 139, 0.3)',
                color: 'var(--sage)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {defaultBase && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[0.76rem] cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-hover)',
                    color: 'var(--ink-secondary)',
                  }}
                  title="Reset to default environment URL"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
              {normalizedPreview && !normalizedPreview.startsWith('/') && (
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[0.76rem] cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-hover)',
                    color: copiedLink ? 'var(--sage)' : 'var(--ink-secondary)',
                  }}
                  title="Copy auto-connect link with ?api= param"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedLink ? 'Copied!' : 'Copy link'}</span>
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={testing}
              className="px-4 py-2 rounded-xl text-[0.82rem] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
                boxShadow: '0 8px 20px -10px var(--accent-glow)',
              }}
            >
              {testing ? (
                <>
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
                  <span>Testing…</span>
                </>
              ) : (
                <span>Test &amp; Connect</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
