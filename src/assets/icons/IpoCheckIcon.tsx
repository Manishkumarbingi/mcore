import { AppTileSquircle, type IconProps } from './AppTileSquircle'

export function IpoCheckIcon({ size, className }: IconProps) {
  return (
    <AppTileSquircle size={size} className={className} label="IPO Check logo">
      {/* PAN ID Card Silhouette */}
      <path
        d="M46 28V21C46 17.6863 43.3137 15 40 15H18C14.6863 15 12 17.6863 12 21V39C12 42.3137 14.6863 45 18 45H29"
        stroke="#ffffff"
        strokeWidth="3.3"
        strokeLinecap="round"
      />
      <rect
        x="17.5"
        y="22"
        width="8.5"
        height="8.5"
        rx="2"
        stroke="#a7f3d0"
        strokeWidth="2.8"
      />
      <path
        d="M31 23.5H40M31 29.5H37M17.5 36.5H27"
        stroke="#a7f3d0"
        strokeWidth="2.9"
        strokeLinecap="round"
      />
      {/* Allotment Check Badge */}
      <circle
        cx="42.5"
        cy="41.5"
        r="10.5"
        fill="#065f46"
        stroke="#ffffff"
        strokeWidth="3.2"
      />
      <path
        d="M38 41.5L41.2 44.7L47.5 38.4"
        stroke="#a7f3d0"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </AppTileSquircle>
  )
}
