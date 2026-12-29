import { AppTileSquircle, type IconProps } from './AppTileSquircle'

export function MoreAppsIcon({ size, className }: IconProps) {
  return (
    <AppTileSquircle size={size} className={className} label="More apps logo">
      {/* 2x2 Rounded Feature Grid — bottom-right tile accented in mint */}
      <rect
        x="15"
        y="15"
        width="14"
        height="14"
        rx="4"
        stroke="#ffffff"
        strokeWidth="3.2"
      />
      <rect
        x="35"
        y="15"
        width="14"
        height="14"
        rx="4"
        stroke="#ffffff"
        strokeWidth="3.2"
      />
      <rect
        x="15"
        y="35"
        width="14"
        height="14"
        rx="4"
        stroke="#ffffff"
        strokeWidth="3.2"
      />
      <rect
        x="35"
        y="35"
        width="14"
        height="14"
        rx="4"
        stroke="#a7f3d0"
        strokeWidth="3.2"
      />
    </AppTileSquircle>
  )
}
