import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import type { ToastItem } from '../types'

interface ToastStackProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.kind === 'success'
            ? CheckCircle2
            : toast.kind === 'error'
              ? AlertCircle
              : Info

        const toneColor =
          toast.kind === 'success'
            ? 'var(--sage)'
            : toast.kind === 'error'
              ? 'var(--rose)'
              : 'var(--accent)'

        return (
          <div
            key={toast.id}
            className="pointer-events-auto animate-fade-up flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[0.82rem] backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-glass)',
              boxShadow: 'var(--shadow-pop)',
              color: 'var(--ink-primary)',
            }}
          >
            <Icon className="w-4 h-4 shrink-0" style={{ color: toneColor }} />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="p-0.5 rounded-md transition-colors hover:opacity-100 opacity-60 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
