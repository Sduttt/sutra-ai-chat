import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Cpu, Lock, RefreshCw } from 'lucide-react'
import type { ModelInfo } from '../types'
import { formatCompact } from '../lib/tokens'

function getProviderMeta(provider: string): { label: string; dot: string; bg: string } {
  switch (provider.toLowerCase()) {
    case 'sarvam':
      return { label: 'Sarvam', dot: 'var(--accent)', bg: 'var(--accent-soft)' }
    case 'openai':
      return { label: 'OpenAI', dot: 'var(--sage)', bg: 'var(--sage-soft)' }
    case 'groq':
      return { label: 'Groq', dot: 'var(--teal)', bg: 'var(--teal-soft)' }
    case 'ollama':
      return { label: 'Ollama', dot: 'var(--slate-blue)', bg: 'var(--slate-blue-soft)' }
    case 'google':
      return { label: 'Google', dot: 'var(--amber)', bg: 'var(--amber-soft)' }
    case 'anthropic':
      return { label: 'Anthropic', dot: 'var(--rose)', bg: 'var(--rose-soft)' }
    default:
      return { label: provider, dot: 'var(--ink-muted)', bg: 'var(--bg-hover)' }
  }
}

interface ModelPickerProps {
  models: ModelInfo[]
  selectedModelId: string | null
  loading: boolean
  disabled?: boolean
  onSelect: (modelId: string) => void
  onRefresh?: () => void
}

export function ModelPicker({
  models,
  selectedModelId,
  loading,
  disabled = false,
  onSelect,
  onRefresh,
}: ModelPickerProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const selected = models.find((m) => m.id === selectedModelId) ?? null
  const availableModels = models.filter((m) => m.available)
  const unavailableModels = models.filter((m) => !m.available)
  const selectedMeta = getProviderMeta(selected?.provider ?? '')

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[0.71rem] font-mono transition-all cursor-pointer disabled:opacity-50 max-w-[190px] sm:max-w-[230px]"
        style={{
          backgroundColor: open ? 'var(--bg-elevated)' : 'var(--bg-canvas)',
          border: open ? '1px solid var(--border-accent)' : '1px solid var(--border-subtle)',
          color: 'var(--ink-primary)',
        }}
        title={selected ? `${selected.label} (${formatCompact(selected.context_window)} context)` : 'Select AI model'}
      >
        {selected ? (
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: selectedMeta.dot }}
          />
        ) : (
          <Cpu className="w-3 h-3 shrink-0" style={{ color: 'var(--ink-muted)' }} />
        )}
        <span className="truncate">
          {loading && !selected
            ? 'Loading…'
            : selected
              ? selected.label
              : availableModels.length === 0
                ? 'No models'
                : 'Select model'}
        </span>
        <ChevronDown
          className={`w-3 h-3 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          style={{ color: 'var(--ink-muted)' }}
        />
      </button>

      {open && (
        <div
          className="absolute bottom-full left-0 mb-2 w-[300px] sm:w-[320px] rounded-2xl overflow-hidden z-30 animate-modal-in"
          style={{
            backgroundColor: 'var(--bg-surface)',
            boxShadow: 'var(--shadow-pop)',
          }}
        >
          {/* Header */}
          <div
            className="px-3.5 py-2.5 border-b flex items-center justify-between"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span
              className="text-[0.67rem] font-mono uppercase tracking-[0.12em]"
              style={{ color: 'var(--ink-muted)' }}
            >
              Select Model ({availableModels.length} ready)
            </span>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                className="p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
                style={{ color: 'var(--ink-secondary)' }}
                title="Refresh model availability"
                aria-label="Refresh models"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          <div className="max-h-[300px] overflow-y-auto sutra-scroll p-1.5">
            {availableModels.length === 0 && (
              <div className="px-3 py-5 text-center text-[0.78rem]" style={{ color: 'var(--ink-muted)' }}>
                No models are currently available. Add an API key or run Ollama with a model configured in <code className="font-mono">.env</code>.
              </div>
            )}

            {availableModels.map((model) => {
              const isSelected = model.id === selectedModelId
              const meta = getProviderMeta(model.provider)
              return (
                <button
                  key={model.id}
                  type="button"
                  onClick={() => {
                    onSelect(model.id)
                    setOpen(false)
                  }}
                  className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? 'var(--bg-active)' : 'transparent',
                    color: isSelected ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = 'var(--bg-hover)'
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent'
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.dot }}
                      />
                      <span className="text-[0.81rem] font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                        {model.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 pl-3.5 text-[0.66rem] font-mono">
                      <span
                        className="px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: meta.bg, color: meta.dot }}
                      >
                        {meta.label}
                      </span>
                      <span style={{ color: 'var(--ink-muted)' }}>
                        {formatCompact(model.context_window)} ctx
                      </span>
                      {!model.supports_tools && (
                        <span style={{ color: 'var(--amber)' }}>no tools</span>
                      )}
                    </div>
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  )}
                </button>
              )
            })}

            {unavailableModels.length > 0 && (
              <div className="mt-1.5 pt-1.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div
                  className="px-2.5 py-1 text-[0.63rem] font-mono uppercase tracking-[0.12em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  Unavailable
                </div>
                {unavailableModels.map((model) => {
                  const meta = getProviderMeta(model.provider)
                  return (
                    <div
                      key={model.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl opacity-55"
                      title={model.reason || 'Unavailable'}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Lock className="w-3 h-3 shrink-0" style={{ color: 'var(--ink-faint)' }} />
                          <span className="text-[0.78rem] truncate" style={{ color: 'var(--ink-muted)' }}>
                            {model.label}
                          </span>
                        </div>
                        <div className="pl-5 text-[0.64rem] font-mono truncate mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                          {meta.label} · {model.reason || 'Not configured'}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
