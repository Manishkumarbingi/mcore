import { useId } from 'react'

interface ExpensesLogoProps {
  size?: number
  className?: string
}

/**
 * MCore "Expenses" icon (Logo A — Emerald Note & Pen):
 * Matches IPO Tracker & Bills with the exact emerald squircle gradient and white + mint strokes.
 */
export function ExpensesLogo({ size = 60, className = '' }: ExpensesLogoProps) {
  const uid = useId().replace(/:/g, '')

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Expenses logo"
    >
      <defs>
        <linearGradient id={`${uid}-emeraldBg`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="58%" stopColor="#047857" />
          <stop offset="100%" stopColor="#064e3b" />
        </linearGradient>
        <linearGradient id={`${uid}-topSheen`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Emerald Squircle matching IPO Tracker & Bills */}
      <rect width="64" height="64" rx="16" fill={`url(#${uid}-emeraldBg)`} />
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="15.25"
        stroke={`url(#${uid}-topSheen)`}
        strokeWidth="1.5"
      />

      {/* Clean Notepad Frame */}
      <path
        d="M35 15H21C17.6863 15 15 17.6863 15 21V45C15 48.3137 17.6863 51 21 51H41C44.3137 51 47 48.3137 47 45V31"
        stroke="#ffffff"
        strokeWidth="3.4"
        strokeLinecap="round"
      />

      {/* Mint Note Lines */}
      <path
        d="M22 26H31M22 34H31M22 42H28"
        stroke="#a7f3d0"
        strokeWidth="3.1"
        strokeLinecap="round"
      />

      {/* Crisp Pen Nib */}
      <path
        d="M45.5 14.5L50.5 19.5L38 32L32 33.2L33.2 27.2L45.5 14.5Z"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
