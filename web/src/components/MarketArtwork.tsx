import type { Room } from '../types/betts'

interface ArtworkProps {
  theme: Room['bannerTheme']
  variant: 'thumb' | 'banner'
}

export function MarketArtwork({ theme, variant }: ArtworkProps) {
  const isThumb = variant === 'thumb'
  const sizeClass = isThumb ? 'w-10 h-10 rounded-lg' : 'w-full h-36 sm:h-40 rounded-sm'

  if (theme === 'sui') {
    return (
      <div
        className={`${sizeClass} relative overflow-hidden flex items-center justify-center bg-[#061838] select-none`}
        style={{
          backgroundImage:
            'radial-gradient(circle at 25% 30%, #2563eb 0%, #1d4ed8 35%, #071b3d 80%)',
        }}
      >
        <div className="flex items-center gap-2 text-white">
          <svg
            viewBox="0 0 36 44"
            className={isThumb ? 'w-4 h-5' : 'w-11 h-14'}
            fill="none"
          >
            <path
              d="M18 3C18 3 4 19.5 4 28.5C4 36.2 10.3 42 18 42C25.7 42 32 36.2 32 28.5C32 19.5 18 3 18 3Z"
              stroke="white"
              strokeWidth="3.2"
            />
            <path
              d="M11 27C13 24.5 16.5 24.5 18.5 27C20.5 29.5 24 29.5 26 27"
              stroke="white"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </svg>
          {!isThumb && <span className="text-4xl font-bold tracking-tight">Sui</span>}
        </div>
      </div>
    )
  }

  if (theme === 'lofi') {
    return (
      <div
        className={`${sizeClass} relative overflow-hidden flex items-center justify-center bg-[#0e2a47] select-none`}
      >
        <img
          src="/hero-yeti.jpg"
          alt="Lofi the Yeti"
          className="w-full h-full object-cover object-center"
        />
        {!isThumb && (
          <div className="absolute bottom-2 right-2 bg-black/65 text-white text-[11px] font-semibold px-2.5 py-1 rounded">
            $LOFI · CLAY III
          </div>
        )}
      </div>
    )
  }

  if (theme === 'worldcup') {
    return (
      <div
        className={`${sizeClass} relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#1e3a8a] via-[#1d4ed8] to-[#991b1b] text-white select-none`}
      >
        <div className="text-center">
          <div className={isThumb ? 'text-[10px] font-bold tracking-tight' : 'text-3xl font-bold tracking-tight'}>
            {isThumb ? 'WC26' : 'WORLD CUP 26'}
          </div>
          {!isThumb && (
            <div className="text-xs uppercase tracking-[0.2em] text-white/80 mt-1">
              Official FIFA Resolution
            </div>
          )}
        </div>
      </div>
    )
  }

  if (theme === 'sports') {
    return (
      <div
        className={`${sizeClass} relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#991b1b] via-[#b91c1c] to-[#1e293b] text-white select-none`}
      >
        <div className="text-center">
          <div className={isThumb ? 'text-[10px] font-bold' : 'text-2xl font-bold tracking-tight'}>
            {isThumb ? 'EPL' : 'MATCHDAY PVP'}
          </div>
          {!isThumb && (
            <div className="text-xs uppercase tracking-[0.18em] text-white/80 mt-1">
              Friend Room · 0.5% Promo Rake
            </div>
          )}
        </div>
      </div>
    )
  }

  if (theme === 'crypto') {
    return (
      <div
        className={`${sizeClass} relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#111827] via-[#1f2937] to-[#b45309] text-white select-none`}
      >
        <div className="text-center">
          <div className={isThumb ? 'text-xs font-bold' : 'text-3xl font-bold tracking-tight'}>
            {isThumb ? '₿' : 'BTC / PYTH SPOT'}
          </div>
          {!isThumb && (
            <div className="text-xs uppercase tracking-[0.18em] text-amber-200/90 mt-1">
              Pyth Network Oracle Verification
            </div>
          )}
        </div>
      </div>
    )
  }

  if (theme === 'mentions') {
    return (
      <div
        className={`${sizeClass} relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#312e81] via-[#4338ca] to-[#1e1b4b] text-white select-none`}
      >
        <div className="text-center px-3">
          <div className={isThumb ? 'text-[10px] font-bold' : 'text-2xl font-bold tracking-tight'}>
            {isThumb ? 'SAY' : 'MENTIONS MARKET'}
          </div>
          {!isThumb && (
            <div className="text-xs uppercase tracking-[0.18em] text-indigo-200 mt-1">
              Transcript Verified · Parimutuel
            </div>
          )}
        </div>
      </div>
    )
  }

  if (theme === 'attention') {
    return (
      <div
        className={`${sizeClass} relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#0f172a] via-[#1d4ed8] to-[#0ea5e9] text-white select-none`}
      >
        <div className="text-center px-3">
          <div className={isThumb ? 'text-[10px] font-bold' : 'text-2xl font-bold tracking-tight'}>
            {isThumb ? 'ATTN' : 'ATTENTION INDEX'}
          </div>
          {!isThumb && (
            <div className="text-xs uppercase tracking-[0.18em] text-sky-200 mt-1">
              Sui Mindshare · Zero Leverage
            </div>
          )}
        </div>
      </div>
    )
  }

  if (theme === 'accountability') {
    return (
      <div
        className={`${sizeClass} relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#064e3b] via-[#047857] to-[#0f172a] text-white select-none`}
      >
        <div className="text-center px-3">
          <div className={isThumb ? 'text-[10px] font-bold' : 'text-2xl font-bold tracking-tight'}>
            {isThumb ? 'SHIP' : 'BUILD IN PUBLIC'}
          </div>
          {!isThumb && (
            <div className="text-xs uppercase tracking-[0.18em] text-emerald-200 mt-1">
              Accountability Room · 0.5% Rake
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className={`${sizeClass} relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#2d4363] via-[#3b5984] to-[#1e293b] text-white select-none`}
    >
      <div className="text-center px-3">
        <div className={isThumb ? 'text-[10px] font-bold' : 'text-2xl font-bold tracking-tight'}>
          {isThumb ? 'PVP' : 'FRIEND ARGUMENT ROOM'}
        </div>
        {!isThumb && (
          <div className="text-xs uppercase tracking-[0.18em] text-blue-100/85 mt-1">
            Rules Locked on Walrus · Escrow on Sui
          </div>
        )}
      </div>
    </div>
  )
}
