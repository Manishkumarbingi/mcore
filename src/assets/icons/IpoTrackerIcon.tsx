import { AppTileSquircle, type IconProps } from './AppTileSquircle'

export function IpoTrackerIcon({ size, className }: IconProps) {
  return (
    <AppTileSquircle size={size} className={className} label="IPO Tracker logo">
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
    </AppTileSquircle>
  )
}
