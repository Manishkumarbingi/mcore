import { AppTileSquircle, type IconProps } from './AppTileSquircle'

export function ExpensesIcon({ size, className }: IconProps) {
  return (
    <AppTileSquircle size={size} className={className} label="Expenses logo">
      <path
        d="M35 15H21C17.6863 15 15 17.6863 15 21V45C15 48.3137 17.6863 51 21 51H41C44.3137 51 47 48.3137 47 45V31"
        stroke="#ffffff"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M22 26H31M22 34H31M22 42H28"
        stroke="#a7f3d0"
        strokeWidth="3.1"
        strokeLinecap="round"
      />
      <path
        d="M45.5 14.5L50.5 19.5L38 32L32 33.2L33.2 27.2L45.5 14.5Z"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </AppTileSquircle>
  )
}
