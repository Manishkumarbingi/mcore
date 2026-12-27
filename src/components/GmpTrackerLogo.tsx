import { useId } from 'react'

interface GmpTrackerLogoProps {
  size?: number
  className?: string
}

/**
 * Exact brand crest from Manish's IPO Pulse (ipo-gmp-tracker):
 * Emerald gradient squircle with bold white "M", mint upward trend arrow, and pulse dot.
 */
export function GmpTrackerLogo({ size = 60, className = '' }: GmpTrackerLogoProps) {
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
      aria-label="GMP Tracker logo"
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

      {/* Emerald Crest Squircle */}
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

      {/* Exact ManishBrandLogo geometry scaled cleanly from 48x48 to 64x64 (x1.3333) */}
      <g transform="scale(1.3333333)">
        <path
          d="M9 35V15l8 11 8-11v20"
          stroke="#ffffff"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M29 29l9.5-13m0 0H32m6.5 0v6.5"
          stroke="#a7f3d0"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="38.5" cy="34" r="2.4" fill="#6ee7b7" />
      </g>
    </svg>
  )
}
