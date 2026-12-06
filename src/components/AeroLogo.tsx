import { cn } from '@/lib/utils'

interface AeroLogoProps {
  /** Hide the wordmark on narrow mobile viewports so corner headers never crowd. */
  compactOnMobile?: boolean
  className?: string
}

export default function AeroLogo({ compactOnMobile = false, className }: AeroLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2 select-none', className)}>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="h-6 w-6 shrink-0"
      >
        <defs>
          <linearGradient id="aero-arc" x1="3" y1="26" x2="29" y2="6" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5bd6ff" />
            <stop offset="100%" stopColor="#ffb020" />
          </linearGradient>
        </defs>
        {/* Orbital flight path */}
        <path
          d="M5 22.5C8.5 14.5 16.5 9.5 26.5 8.5"
          stroke="url(#aero-arc)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="6.5" cy="22" r="2" fill="#5bd6ff" />
        {/* Swept delta aircraft */}
        <path
          d="M27.5 8.2L17.2 11.4L20.3 14.3L19.1 20.2L22.1 16.1L26.2 17.5L27.5 8.2Z"
          fill="#ffb020"
        />
      </svg>
      <span
        className={cn(
          'font-display text-sm font-bold tracking-[0.12em] text-foreground sm:text-base',
          compactOnMobile && 'hidden sm:inline',
        )}
      >
        AERO<span className="text-amber">VIEW</span>
      </span>
    </span>
  )
}
