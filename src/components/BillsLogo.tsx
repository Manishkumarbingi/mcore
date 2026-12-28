import { useId } from 'react'

interface BillsLogoProps {
  size?: number
  className?: string
}

/**
 * Custom MCore "Bills" squircle icon:
 * Warm sovereign amber-gold gradient with a crisp ivory bill statement & notification bell badge.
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
      aria-label="Bills logo"
    >
      <defs>
        <linearGradient id={`${uid}-amberBg`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d97706" />
          <stop offset="55%" stopColor="#b45309" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <linearGradient id={`${uid}-topSheen`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Squircle Base */}
      <rect width="64" height="64" rx="16" fill={`url(#${uid}-amberBg)`} />
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="15.25"
        stroke={`url(#${uid}-topSheen)`}
        strokeWidth="1.5"
      />

      {/* Crisp Bill Receipt Silhouette */}
      <path
        d="M17 15.5C17 13.8431 18.3431 12.5 20 12.5H37C38.6569 12.5 40 13.8431 40 15.5V48.5L36.2 46L32.4 48.5L28.5 46L24.6 48.5L20.8 46L17 48.5V15.5Z"
        fill="#FFFBEB"
        fillOpacity="0.95"
      />

      {/* Receipt Lines & Rupee Bar */}
      <path
        d="M22.5 21H34.5M22.5 27.5H33M22.5 34H29.5"
        stroke="#92400E"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Notification Bell Badge (Bottom-Right) */}
      <circle cx="43.5" cy="41.5" r="11" fill="#082017" />
      <circle cx="43.5" cy="41.5" r="10" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="1.2" />
      <path
        d="M43.5 34.8C40.7 34.8 39 36.7 39 39.4V42.2L37.4 43.8V44.7H49.6V43.8L48 42.2V39.4C48 36.7 46.3 34.8 43.5 34.8Z"
        fill="#FBBF24"
      />
      <path
        d="M41.8 45.8C42.1 46.8 42.7 47.3 43.5 47.3C44.3 47.3 44.9 46.8 45.2 45.8"
        stroke="#FDE68A"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
