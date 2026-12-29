import { AppTileSquircle, type IconProps } from './AppTileSquircle'

export function BillAlertsIcon({ size, className }: IconProps) {
  return (
    <AppTileSquircle size={size} className={className} label="Bill Alerts logo">
      <rect
        x="14"
        y="17"
        width="36"
        height="33"
        rx="7"
        stroke="#ffffff"
        strokeWidth="3.4"
      />
      <path
        d="M23 12.5V19.5M41 12.5V19.5M14 25.5H50"
        stroke="#a7f3d0"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M26.5 31.5H36.5M26.5 36H35.5M29.5 31.5C32.2 31.5 34 32.9 34 35.2C34 37.6 32 39.2 28.5 39.2L35 45"
        stroke="#ffffff"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </AppTileSquircle>
  )
}
