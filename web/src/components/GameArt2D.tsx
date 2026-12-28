export function MultiplayerIcon2D({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <path
        d="M42 8C42 8 60 22 60 42C60 56 50 68 38 68C25 68 18 58 18 46C18 36 25 28 28 24C28 31 32 34 32 34C32 22 42 8 42 8Z"
        fill="url(#flameOuter)"
        stroke="#0f172a"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M41 31C41 31 50 39 50 49C50 56 45 62 39 62C33 62 29 57 29 51C29 45 34 40 36 38C36 42 38 44 38 44C38 38 41 31 41 31Z"
        fill="url(#flameInner)"
      />
      <defs>
        <linearGradient id="flameOuter" x1="39" y1="8" x2="39" y2="68" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fbbf24" />
          <stop offset="0.55" stopColor="#f97316" />
          <stop offset="1" stopColor="#dc2626" />
        </linearGradient>
        <linearGradient id="flameInner" x1="39" y1="31" x2="39" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fef08a" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function DualIcon2D({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      {/* Back player */}
      <circle cx="50" cy="27" r="11" fill="#60a5fa" stroke="#0f172a" strokeWidth="3" />
      <path
        d="M35 60C35 50 42 44 51 44C60 44 67 50 67 60V64H35V60Z"
        fill="#3b82f6"
        stroke="#0f172a"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Front player */}
      <circle cx="31" cy="31" r="12" fill="#93c5fd" stroke="#0f172a" strokeWidth="3" />
      <path
        d="M13 65C13 54 21 47 31 47C41 47 49 54 49 65V69H13V65Z"
        fill="#2563eb"
        stroke="#0f172a"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function PocketDiceArt2D({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      {/* Top die */}
      <g transform="rotate(-14 48 44)">
        <rect x="20" y="16" width="52" height="52" rx="12" fill="#ffffff" stroke="#0f172a" strokeWidth="3.5" />
        <rect x="24" y="20" width="44" height="44" rx="9" fill="#f8fafc" />
        <circle cx="34" cy="30" r="4" fill="#0f172a" />
        <circle cx="58" cy="30" r="4" fill="#0f172a" />
        <circle cx="46" cy="42" r="4" fill="#2563eb" />
        <circle cx="34" cy="54" r="4" fill="#0f172a" />
        <circle cx="58" cy="54" r="4" fill="#0f172a" />
      </g>
      {/* Bottom die */}
      <g transform="rotate(12 74 78)">
        <rect x="48" y="50" width="52" height="52" rx="12" fill="#e2e8f0" stroke="#0f172a" strokeWidth="3.5" />
        <rect x="52" y="54" width="44" height="44" rx="9" fill="#ffffff" />
        <circle cx="64" cy="66" r="4.2" fill="#0f172a" />
        <circle cx="84" cy="66" r="4.2" fill="#0f172a" />
        <circle cx="64" cy="86" r="4.2" fill="#0f172a" />
        <circle cx="84" cy="86" r="4.2" fill="#0f172a" />
      </g>
    </svg>
  )
}

export function DualCrashArt2D({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <g transform="rotate(38 60 60)">
        {/* Exhaust flame */}
        <path d="M52 88L60 112L68 88Z" fill="#fbbf24" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
        {/* Fins */}
        <path d="M40 70L24 88L42 84Z" fill="#ef4444" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
        <path d="M80 70L96 88L78 84Z" fill="#ef4444" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
        {/* Rocket body */}
        <path
          d="M60 12C76 26 80 48 78 84H42C40 48 44 26 60 12Z"
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Nose cone */}
        <path d="M60 12C68 19 73 28 75 36H45C47 28 52 19 60 12Z" fill="#ef4444" stroke="#0f172a" strokeWidth="3" />
        {/* Window */}
        <circle cx="60" cy="54" r="10" fill="#38bdf8" stroke="#0f172a" strokeWidth="3" />
        <circle cx="57" cy="51" r="3" fill="#ffffff" />
      </g>
    </svg>
  )
}

export function MinesDuelArt2D({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      {/* Fuse */}
      <path d="M74 36C80 24 90 22 96 26" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
      {/* Spark star */}
      <path
        d="M98 14L101 22L110 23L103 28L105 37L98 32L91 37L93 28L86 23L95 22L98 14Z"
        fill="#fbbf24"
        stroke="#0f172a"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Cap */}
      <rect x="60" y="29" width="20" height="12" rx="3" transform="rotate(22 70 35)" fill="#475569" stroke="#0f172a" strokeWidth="3" />
      {/* Bomb sphere */}
      <circle cx="54" cy="68" r="34" fill="#1e293b" stroke="#0f172a" strokeWidth="4" />
      {/* Gloss */}
      <path d="M35 55C38 46 46 42 54 42" stroke="#64748b" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

export function KenoArt2D({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <polygon
        points="60,12 96,34 96,86 60,108 24,86 24,34"
        fill="#22c55e"
        stroke="#0f172a"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <polygon points="60,12 96,34 60,52 24,34" fill="#86efac" />
      <polygon points="60,52 96,34 96,86 60,108" fill="#16a34a" />
      <polygon points="60,26 80,38 80,82 60,94 40,82 40,38" fill="#4ade80" fillOpacity="0.65" />
    </svg>
  )
}

export function YetiPongArt2D({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      {/* Back row cups */}
      <g>
        <path d="M22 44H46L42 74H26L22 44Z" fill="#dc2626" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="34" cy="44" rx="12" ry="4.5" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.5" />
        <ellipse cx="34" cy="44" rx="8" ry="2.5" fill="#fbbf24" />
      </g>
      <g>
        <path d="M74 44H98L94 74H78L74 44Z" fill="#dc2626" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="86" cy="44" rx="12" ry="4.5" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.5" />
        <ellipse cx="86" cy="44" rx="8" ry="2.5" fill="#fbbf24" />
      </g>
      {/* Center front cup (Death Cup / Yeti Cup) */}
      <g>
        <path d="M44 54H76L71 96H49L44 54Z" fill="#ef4444" stroke="#0f172a" strokeWidth="3.5" strokeLinejoin="round" />
        <ellipse cx="60" cy="54" rx="16" ry="5.5" fill="#ffffff" stroke="#0f172a" strokeWidth="3" />
        <ellipse cx="60" cy="54" rx="11" ry="3.2" fill="#38bdf8" />
        <path d="M51 69H69M52 78H68" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      {/* Flying ping-pong ball + arc */}
      <path d="M24 22C40 12 54 16 60 32" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="5 4" strokeLinecap="round" />
      <circle cx="62" cy="34" r="9.5" fill="#ffffff" stroke="#0f172a" strokeWidth="3" />
      <circle cx="59" cy="31" r="2.5" fill="#e2e8f0" />
    </svg>
  )
}

export function RouletteArt2D({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="44" fill="#1e293b" stroke="#0f172a" strokeWidth="4" />
      <circle cx="60" cy="60" r="34" fill="#2d4363" stroke="#f8fafc" strokeWidth="2.5" strokeDasharray="10 6" />
      <circle cx="60" cy="60" r="22" fill="#0f172a" stroke="#60a5fa" strokeWidth="3" />
      <line x1="60" y1="38" x2="60" y2="82" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" />
      <line x1="38" y1="60" x2="82" y2="60" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" />
      <circle cx="60" cy="60" r="7" fill="#fbbf24" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="84" cy="40" r="4" fill="#ffffff" />
    </svg>
  )
}

export function CoinFlipArt2D({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      {/* Motion arcs */}
      <path d="M22 44C24 24 40 14 58 14" stroke="#fde68a" strokeWidth="3" strokeDasharray="5 5" strokeLinecap="round" />
      <path d="M98 76C96 96 80 106 62 106" stroke="#fde68a" strokeWidth="3" strokeDasharray="5 5" strokeLinecap="round" />
      {/* Coin edge */}
      <ellipse cx="64" cy="62" rx="34" ry="34" fill="#b45309" stroke="#0f172a" strokeWidth="3.5" />
      {/* Coin face */}
      <circle cx="58" cy="58" r="34" fill="url(#coinGold)" stroke="#0f172a" strokeWidth="3.5" />
      <circle cx="58" cy="58" r="25" fill="none" stroke="#fef3c7" strokeWidth="2.5" strokeDasharray="6 4" />
      {/* Sui droplet emblem */}
      <path
        d="M58 40C58 40 46 53 46 61C46 67.6 51.4 73 58 73C64.6 73 70 67.6 70 61C70 53 58 40 58 40Z"
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient id="coinGold" x1="24" y1="24" x2="92" y2="92" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fde047" />
          <stop offset="0.55" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function PlinkoArt2D({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      {/* Peg pyramid */}
      <circle cx="60" cy="24" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="46" cy="42" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="74" cy="42" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="32" cy="60" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="60" cy="60" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="88" cy="60" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="24" cy="78" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="48" cy="78" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="72" cy="78" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="96" cy="78" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
      {/* Dropping ball */}
      <circle cx="53" cy="33" r="8" fill="#38bdf8" stroke="#0f172a" strokeWidth="3" />
      {/* Multiplier buckets */}
      <rect x="16" y="92" width="18" height="14" rx="4" fill="#ef4444" stroke="#0f172a" strokeWidth="2.5" />
      <rect x="38" y="92" width="18" height="14" rx="4" fill="#f59e0b" stroke="#0f172a" strokeWidth="2.5" />
      <rect x="64" y="92" width="18" height="14" rx="4" fill="#f59e0b" stroke="#0f172a" strokeWidth="2.5" />
      <rect x="86" y="92" width="18" height="14" rx="4" fill="#ef4444" stroke="#0f172a" strokeWidth="2.5" />
    </svg>
  )
}
