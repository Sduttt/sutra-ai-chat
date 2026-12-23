interface LogoProps {
  size?: number
  withWordmark?: boolean
  subtitle?: string
}

export function Logo({ size = 28, withWordmark = true, subtitle }: LogoProps) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className="relative flex items-center justify-center rounded-xl shrink-0"
        style={{
          width: size,
          height: size,
          background: 'linear-gradient(145deg, var(--bg-elevated), var(--bg-surface))',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 0 0 1px var(--border-strong)',
        }}
      >
        <svg
          width={size * 0.72}
          height={size * 0.72}
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4.5 19.5C7.8 8.5 12.2 8.5 14 14C15.8 19.5 20.2 19.5 23.5 8.5"
            stroke="var(--accent)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M4.5 12.5C9.2 18.5 18.8 9.5 23.5 15.5"
            stroke="var(--ink-primary)"
            strokeOpacity="0.35"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="4.5" cy="19.5" r="2" fill="var(--ink-primary)" />
          <circle cx="23.5" cy="8.5" r="2.2" fill="var(--accent)" />
        </svg>
      </div>
      {withWordmark && (
        <div className="flex flex-col leading-none">
          <span
            className="text-[1.35rem] tracking-tight"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-primary)' }}
          >
            Sutra
          </span>
          {subtitle && (
            <span
              className="text-[0.65rem] tracking-[0.14em] uppercase mt-0.5"
              style={{ color: 'var(--ink-muted)' }}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
