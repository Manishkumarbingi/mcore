import { useId, type ReactNode } from 'react'

export interface IconProps {
  size?: number
  className?: string
}

interface AppTileSquircleProps extends IconProps {
  label: string
  children: ReactNode
}

/**
 * Shared emerald squircle tile used across all MCore launcher app icons.
 * Eliminates duplicated gradient & border boilerplate across icons.
 */
export function AppTileSquircle({
  size = 60,
  className = '',
  label,
  children,
}: AppTileSquircleProps) {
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
      aria-label={label}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="58%" stopColor="#047857" />
          <stop offset="100%" stopColor="#064e3b" />
        </linearGradient>
        <linearGradient id={`${uid}-sheen`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="15.25"
        stroke={`url(#${uid}-sheen)`}
        strokeWidth="1.5"
      />
      {children}
    </svg>
  )
}
