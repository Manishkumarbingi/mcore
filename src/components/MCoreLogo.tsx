import { useId } from 'react'

interface MCoreLogoProps {
  /** Pixel dimension of the square emblem */
  size?: number
  /** Show the deep forest-green rounded tile behind the gold coin */
  withTile?: boolean
  className?: string
}

const M_PATH =
  'M168 334V178H204L256 254L308 178H344V334H310V233L267 295H245L202 233V334H168Z'

export function MCoreLogo({
  size = 128,
  withTile = true,
  className = '',
}: MCoreLogoProps) {
  const uid = useId().replace(/:/g, '')

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="MCore gold coin emblem"
    >
      <defs>
        <radialGradient id={`${uid}-forestBg`} cx="35%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#133F2E" />
          <stop offset="60%" stopColor="#0B281D" />
          <stop offset="100%" stopColor="#061912" />
        </radialGradient>

        <linearGradient id={`${uid}-coinRim`} x1="18%" y1="12%" x2="84%" y2="88%">
          <stop offset="0%" stopColor="#FCF2C4" />
          <stop offset="30%" stopColor="#E1BC4C" />
          <stop offset="68%" stopColor="#B58922" />
          <stop offset="100%" stopColor="#7E5B0E" />
        </linearGradient>

        <linearGradient id={`${uid}-coinFace`} x1="22%" y1="16%" x2="80%" y2="85%">
          <stop offset="0%" stopColor="#F5DF91" />
          <stop offset="42%" stopColor="#D4AF37" />
          <stop offset="82%" stopColor="#B38720" />
          <stop offset="100%" stopColor="#966E14" />
        </linearGradient>

        <linearGradient id={`${uid}-innerGroove`} x1="20%" y1="15%" x2="82%" y2="85%">
          <stop offset="0%" stopColor="#6F500C" />
          <stop offset="50%" stopColor="#9C7419" />
          <stop offset="100%" stopColor="#F7E5A2" />
        </linearGradient>

        <linearGradient id={`${uid}-carvedFill`} x1="25%" y1="20%" x2="75%" y2="85%">
          <stop offset="0%" stopColor="#5B4008" />
          <stop offset="55%" stopColor="#7B5910" />
          <stop offset="100%" stopColor="#966F18" />
        </linearGradient>

        <filter id={`${uid}-coinShadow`} x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow
            dx="0"
            dy="12"
            stdDeviation="14"
            floodColor="#020B08"
            floodOpacity="0.58"
          />
        </filter>

        <clipPath id={`${uid}-mClip`}>
          <path d={M_PATH} />
        </clipPath>
      </defs>

      {withTile && (
        <>
          <rect width="512" height="512" rx="116" fill={`url(#${uid}-forestBg)`} />
          <rect
            x="15"
            y="15"
            width="482"
            height="482"
            rx="102"
            stroke="#D4AF37"
            strokeOpacity="0.18"
            strokeWidth="2"
          />
        </>
      )}

      <g filter={`url(#${uid}-coinShadow)`}>
        {/* Outer gold rim */}
        <circle cx="256" cy="256" r="182" fill={`url(#${uid}-coinRim)`} />
        {/* Brushed gold coin face */}
        <circle
          cx="256"
          cy="256"
          r="165"
          fill={`url(#${uid}-coinFace)`}
          stroke="#8B6612"
          strokeWidth="1.5"
        />
        {/* Clean debossed inner ring */}
        <circle
          cx="256"
          cy="256"
          r="144"
          stroke={`url(#${uid}-innerGroove)`}
          strokeWidth="3.5"
        />
      </g>

      {/* Bottom-right catchlight bevel along the carved M */}
      <path
        d={M_PATH}
        transform="translate(2.2, 2.5)"
        fill="#FAE9A9"
        fillOpacity="0.72"
      />

      {/* Recessed minimalist M carved into center */}
      <g clipPath={`url(#${uid}-mClip)`}>
        <rect x="160" y="170" width="192" height="172" fill={`url(#${uid}-carvedFill)`} />
        <path
          d={M_PATH}
          transform="translate(3.5, 4.5)"
          fill="none"
          stroke="#2E1F03"
          strokeOpacity="0.65"
          strokeWidth="7"
        />
      </g>

      <path
        d={M_PATH}
        stroke="#513907"
        strokeOpacity="0.7"
        strokeWidth="1.5"
      />
    </svg>
  )
}
