import { AppTileSquircle, type IconProps } from './AppTileSquircle'

export function PlannerIcon({ size, className }: IconProps) {
  return (
    <AppTileSquircle size={size} className={className} label="Planner logo">
      <rect
        x="13"
        y="16"
        width="38"
        height="34"
        rx="7"
        stroke="#ffffff"
        strokeWidth="3.3"
      />
      <path
        d="M22 12V18.5M42 12V18.5M13 24.5H51"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <rect x="19" y="30" width="15" height="4.5" rx="2.25" fill="#a7f3d0" />
      <circle cx="41.5" cy="32.2" r="2.3" fill="#ffffff" />
      <circle cx="21.5" cy="41" r="2.3" fill="#ffffff" />
      <rect x="29" y="38.8" width="16" height="4.5" rx="2.25" fill="#a7f3d0" />
    </AppTileSquircle>
  )
}
