import { formatCompact } from '../lib/tokens'

export function getContextTone(pct: number): string {
  if (pct >= 85) return 'var(--rose)'
  if (pct >= 60) return 'var(--amber)'
  return 'var(--sage)'
}

interface RadialGaugeProps {
  pct: number
  usedTokens: number
  contextWindow: number
  isEstimated: boolean
  size?: number
}

export function ContextRadialGauge({
  pct,
  usedTokens,
  contextWindow,
  isEstimated,
  size = 152,
}: RadialGaugeProps) {
  const clamped = Math.max(0, Math.min(100, pct))
  const strokeWidth = 10
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (clamped / 100) * circumference
  const tone = getContextTone(clamped)

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth={strokeWidth}
          strokeOpacity="0.6"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition: 'stroke-dashoffset 550ms cubic-bezier(0.22, 1, 0.36, 1), stroke 300ms ease',
            filter: `drop-shadow(0 0 6px ${tone}55)`,
          }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span
          className="text-[1.45rem] font-mono font-semibold leading-none tracking-tight"
          style={{ color: 'var(--ink-primary)' }}
        >
          {clamped < 1 && clamped > 0 ? clamped.toFixed(2) : clamped.toFixed(1)}%
        </span>
        <span className="text-[0.68rem] font-mono mt-1.5" style={{ color: 'var(--ink-secondary)' }}>
          {formatCompact(usedTokens)} / {formatCompact(contextWindow)}
        </span>
        <span
          className="text-[0.6rem] uppercase tracking-[0.12em] mt-1 px-1.5 py-0.5 rounded"
          style={{
            color: isEstimated ? 'var(--ink-muted)' : 'var(--sage)',
            backgroundColor: isEstimated ? 'var(--bg-hover)' : 'var(--sage-soft)',
          }}
        >
          {isEstimated ? 'Est.' : 'Live'}
        </span>
      </div>
    </div>
  )
}

interface MiniRingProps {
  pct: number
  size?: number
}

export function ContextMiniRing({ pct, size = 18 }: MiniRingProps) {
  const clamped = Math.max(0, Math.min(100, pct))
  const sw = 2.4
  const r = (size - sw) / 2
  const c = 2 * Math.PI * r
  const offset = c - (clamped / 100) * c
  const tone = getContextTone(clamped)

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 shrink-0">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth={sw}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={tone}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        style={{ transition: 'stroke-dashoffset 450ms ease, stroke 300ms ease' }}
      />
    </svg>
  )
}
