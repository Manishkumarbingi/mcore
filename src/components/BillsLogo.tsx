import { useId } from 'react'

interface BillsLogoProps {
  size?: number
  className?: string
}

/**
 * MCore "Bills" icon (Option 1 — Emerald Rupee Calendar):
 * Matches IPO Tracker's exact emerald squircle gradient, sheen, and white + mint stroke language.
 */
export function BillsLogo({ size = 60, className = '' }: BillsLogoProps) {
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
      aria-label="Bill Alerts logo"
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

      {/* Emerald Squircle matching IPO Tracker */}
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

      {/* Calendar Frame */}
      <rect
        x="14"
        y="17"
        width="36"
        height="33"
        rx="7"
        stroke="#ffffff"
        strokeWidth="3.4"
      />

      {/* Mint Calendar Pins & Header Divider */}
      <path
        d="M23 12.5V19.5M41 12.5V19.5M14 25.5H50"
        stroke="#a7f3d0"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Crisp Centered Indian Rupee (₹) */}
      <path
        d="M26.5 31.5H36.5M26.5 36H35.5M29.5 31.5C32.2 31.5 34 32.9 34 35.2C34 37.6 32 39.2 28.5 39.2L35 45"
        stroke="#ffffff"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
