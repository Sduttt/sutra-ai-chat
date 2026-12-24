import { useState, type FormEvent } from 'react'
import {
  Activity,
  ArrowRight,
  Database,
  Eye,
  EyeOff,
  Gauge,
  Globe,
  Moon,
  Sun,
  Zap,
} from 'lucide-react'
import type { HealthState, ThemeMode } from '../types'
import { Logo } from './Logo'
import { loginUser, registerUser, ApiError } from '../lib/api'

interface AuthScreenProps {
  health: HealthState
  theme: ThemeMode
  onToggleTheme: () => void
  onOpenServerConfig: () => void
  onAuthenticated: (token: string, email: string) => void
  notice?: string | null
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: 'var(--border-subtle)' }
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++
  if (score <= 1) return { score: 1, label: 'Too short / weak', color: 'var(--rose)' }
  if (score === 2) return { score: 2, label: 'Fair', color: 'var(--amber)' }
  if (score === 3) return { score: 3, label: 'Strong', color: 'var(--sage)' }
  return { score: 4, label: 'Very strong', color: 'var(--sage)' }
}

export function AuthScreen({
  health,
  theme,
  onToggleTheme,
  onOpenServerConfig,
  onAuthenticated,
  notice,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const strength = getPasswordStrength(password)

  const switchMode = (next: 'login' | 'register') => {
    setMode(next)
    setError(null)
    setSuccessMsg(null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.')
      return
    }
    if (mode === 'register' && password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if (!password) {
      setError('Please enter your password.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'register') {
        await registerUser(trimmedEmail, password)
        setSuccessMsg('Account created — signing you in…')
        const token = await loginUser(trimmedEmail, password)
        onAuthenticated(token, trimmedEmail)
      } else {
        const token = await loginUser(trimmedEmail, password)
        onAuthenticated(token, trimmedEmail)
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail)
      } else {
        setError('Something went wrong. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const features = [
    { icon: Database, label: 'PostgreSQL Memory', desc: 'Persistent LangGraph checkpoints per thread' },
    { icon: Zap, label: 'Live SSE Streaming', desc: 'Low-latency token delivery with abort control' },
    { icon: Globe, label: 'Web Search Agent', desc: 'DuckDuckGo grounding with source citations' },
    { icon: Gauge, label: 'Context Telemetry', desc: 'Real-time token gauge & summarization watch' },
  ]

  return (
    <div
      className="sutra-grain min-h-screen w-full flex flex-col lg:flex-row relative overflow-y-auto"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
    >
      {/* Top-right subtle theme toggle */}
      <button
        type="button"
        onClick={onToggleTheme}
        className="fixed top-5 right-5 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[0.75rem] font-medium transition-all cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          color: 'var(--ink-secondary)',
        }}
        title={`Switch to ${theme === 'ink' ? 'Paper (Light)' : 'Ink (Dark)'} theme`}
      >
        {theme === 'ink' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        <span>{theme === 'ink' ? 'Paper' : 'Ink'}</span>
      </button>

      {/* Left Atelier Editorial Column */}
      <div
        className="relative lg:w-[54%] flex flex-col justify-between p-8 sm:p-12 lg:p-16 overflow-hidden border-b lg:border-b-0 lg:border-r"
        style={{
          backgroundColor: 'var(--bg-rail)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Warm ambient radial glow */}
        <div
          className="pointer-events-none absolute -top-32 -left-24 w-[540px] h-[540px] rounded-full blur-[120px] opacity-40"
          style={{
            background: 'radial-gradient(circle, var(--accent-glow) 0%, transparent 70%)',
          }}
        />
        <div
          className="pointer-events-none absolute bottom-0 right-0 w-[420px] h-[420px] rounded-full blur-[120px] opacity-25"
          style={{
            background: 'radial-gradient(circle, var(--slate-blue-soft) 0%, transparent 72%)',
          }}
        />

        {/* Woven Thread Background Artwork */}
        <svg
          className="pointer-events-none absolute right-[-4%] top-[18%] w-[520px] h-[420px] opacity-55 hidden sm:block auth-float"
          viewBox="0 0 520 420"
          fill="none"
          aria-hidden="true"
        >
          <path
            className="auth-thread-path"
            d="M-10 310 C 90 120, 175 100, 260 210 C 345 320, 425 270, 530 85"
            stroke="var(--accent)"
            strokeWidth="1.6"
            strokeOpacity="0.65"
          />
          <path
            className="auth-thread-path"
            style={{ animationDelay: '0.25s' }}
            d="M-10 250 C 110 290, 195 110, 290 175 C 385 240, 445 140, 530 165"
            stroke="var(--ink-primary)"
            strokeWidth="1"
            strokeOpacity="0.16"
          />
          <path
            className="auth-thread-path"
            style={{ animationDelay: '0.45s' }}
            d="M10 365 C 125 260, 210 320, 305 235 C 395 155, 455 215, 535 120"
            stroke="var(--slate-blue)"
            strokeWidth="1"
            strokeOpacity="0.28"
          />
          <circle cx="260" cy="210" r="4.5" fill="var(--accent)" />
          <circle cx="260" cy="210" r="14" stroke="var(--accent)" strokeOpacity="0.22" strokeWidth="1" />
          <circle cx="138" cy="182" r="2.5" fill="var(--ink-primary)" fillOpacity="0.45" />
          <circle cx="388" cy="240" r="2.5" fill="var(--sage)" fillOpacity="0.7" />
        </svg>

        {/* Brand */}
        <div className="relative z-10 flex items-center justify-between">
          <Logo size={34} subtitle="Studio" />
          <button
            type="button"
            onClick={onOpenServerConfig}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[0.72rem] font-mono transition-all cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border:
                health.status === 'offline'
                  ? '1px solid rgba(220, 109, 102, 0.4)'
                  : '1px solid var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
            title="Click to configure or change the backend server URL"
          >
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
                ? `API Online${health.latencyMs !== null ? ` · ${health.latencyMs}ms` : ''}`
                : health.status === 'offline'
                  ? 'Set API URL'
                  : 'Checking API…'}
            </span>
          </button>
        </div>

        {/* Hero Copy */}
        <div className="relative z-10 my-12 lg:my-0 max-w-xl animate-fade-up">
          <div
            className="inline-flex items-center gap-1.5 text-[0.72rem] font-mono uppercase tracking-[0.14em] mb-5 px-2.5 py-1 rounded-md"
            style={{
              color: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              border: '1px solid var(--border-accent)',
            }}
          >
            <Activity className="w-3 h-3" />
            <span>sarvam-105b · 128k context</span>
          </div>

          <h1
            className="text-[2.8rem] sm:text-[3.7rem] lg:text-[4.2rem] leading-[1.03] tracking-[-0.02em] font-normal"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-primary)' }}
          >
            Conversations woven with{' '}
            <span className="italic" style={{ color: 'var(--accent)' }}>
              memory
            </span>{' '}
            and precision.
          </h1>

          <p
            className="mt-5 text-[0.98rem] leading-[1.68] max-w-md"
            style={{ color: 'var(--ink-secondary)' }}
          >
            A quiet, editorial workspace for deep threads, live web-grounded answers, and
            transparent context-window telemetry — powered by FastAPI &amp; LangGraph.
          </p>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-lg">
            {features.map(({ icon: Icon, label, desc }) => (
              <div
                key={label}
                className="flex items-start gap-3 p-3.5 rounded-xl backdrop-blur-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div
                  className="p-1.5 rounded-lg shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-[0.82rem] font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    {label}
                  </div>
                  <div className="text-[0.74rem] leading-snug mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    {desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Note */}
        <div
          className="relative z-10 flex items-center justify-between text-[0.73rem] font-mono"
          style={{ color: 'var(--ink-faint)' }}
        >
          <span>Argon2 · JWT Bearer · Postgres 16</span>
          <span>Sutra v1.0</span>
        </div>
      </div>

      {/* Right Form Column */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 lg:p-16">
        <div className="w-full max-w-[390px] animate-fade-up" style={{ animationDelay: '0.08s' }}>
          {/* Mode Switcher */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl mb-8"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {(['login', 'register'] as const).map((tab) => {
              const active = mode === tab
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => switchMode(tab)}
                  className="py-2 rounded-lg text-[0.84rem] font-medium transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                    color: active ? 'var(--ink-primary)' : 'var(--ink-muted)',
                    boxShadow: active ? '0 1px 3px rgba(0,0,0,0.22), 0 0 0 1px var(--border-subtle)' : 'none',
                  }}
                >
                  {tab === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              )
            })}
          </div>

          <div className="mb-6">
            <h2
              className="text-[2rem] leading-tight font-normal"
              style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-primary)' }}
            >
              {mode === 'login' ? 'Welcome back' : 'Open your studio'}
            </h2>
            <p className="text-[0.86rem] mt-1.5" style={{ color: 'var(--ink-muted)' }}>
              {mode === 'login'
                ? 'Sign in to resume your threads and context telemetry.'
                : 'Create an account secured with Argon2 and JWT.'}
            </p>
          </div>

          {notice && !error && (
            <div
              className="mb-4 px-3.5 py-2.5 rounded-xl text-[0.81rem]"
              style={{
                backgroundColor: 'var(--amber-soft)',
                border: '1px solid rgba(226, 180, 94, 0.3)',
                color: 'var(--amber)',
              }}
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              className="mb-4 px-3.5 py-2.5 rounded-xl text-[0.81rem]"
              style={{
                backgroundColor: 'var(--rose-soft)',
                border: '1px solid rgba(220, 109, 102, 0.32)',
                color: 'var(--rose)',
              }}
              role="alert"
            >
              {error}
            </div>
          )}

          {successMsg && (
            <div
              className="mb-4 px-3.5 py-2.5 rounded-xl text-[0.81rem]"
              style={{
                backgroundColor: 'var(--sage-soft)',
                border: '1px solid rgba(99, 176, 139, 0.3)',
                color: 'var(--sage)',
              }}
            >
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="auth-email"
                className="block text-[0.76rem] font-medium mb-1.5 tracking-wide uppercase"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={submitting}
                className="w-full px-3.5 py-2.5 rounded-xl text-[0.9rem] outline-none transition-all"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[0.76rem] font-medium mb-1.5 tracking-wide uppercase"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 8 characters'}
                  disabled={submitting}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl text-[0.9rem] outline-none transition-all"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--ink-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
                  style={{ color: 'var(--ink-secondary)' }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {mode === 'register' && password.length > 0 && (
                <div className="mt-2">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className="h-1 rounded-full transition-colors duration-200"
                        style={{
                          backgroundColor:
                            strength.score >= step ? strength.color : 'var(--border-subtle)',
                        }}
                      />
                    ))}
                  </div>
                  <div className="text-[0.72rem] mt-1 font-mono" style={{ color: strength.color }}>
                    {strength.label}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 px-4 rounded-xl text-[0.88rem] font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
                boxShadow: '0 8px 24px -10px var(--accent-glow)',
              }}
            >
              {submitting ? (
                <>
                  <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
                  <span>{mode === 'login' ? 'Signing in…' : 'Creating account…'}</span>
                </>
              ) : (
                <>
                  <span>{mode === 'login' ? 'Enter Workspace' : 'Create & Enter Studio'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-[0.78rem]" style={{ color: 'var(--ink-muted)' }}>
            {mode === 'login' ? (
              <>
                New here?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="underline underline-offset-4 cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="underline underline-offset-4 cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  )
}
