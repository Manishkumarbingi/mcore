import { AppTileSquircle, type IconProps } from './AppTileSquircle'

export function RecipeBookIcon({ size, className }: IconProps) {
  return (
    <AppTileSquircle size={size} className={className} label="Recipe Book logo">
      <circle cx="32" cy="18.5" r="3" stroke="#a7f3d0" strokeWidth="3" />
      <path
        d="M15 41C15 30.5066 22.6112 22 32 22C41.3888 22 49 30.5066 49 41"
        stroke="#ffffff"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M23 32C24.8 28.5 28 26.5 31.5 26.5"
        stroke="#a7f3d0"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M12.5 41.5H51.5M18 47H46"
        stroke="#ffffff"
        strokeWidth="3.3"
        strokeLinecap="round"
      />
    </AppTileSquircle>
  )
}
