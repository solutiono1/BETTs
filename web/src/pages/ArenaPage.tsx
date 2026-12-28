import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BadgeCheck, ChevronLeft, ChevronRight, Search, Send, Sparkles } from 'lucide-react'
import {
  CoinFlipArt2D,
  DualCrashArt2D,
  DualIcon2D,
  KenoArt2D,
  MinesDuelArt2D,
  MultiplayerIcon2D,
  PlinkoArt2D,
  PocketDiceArt2D,
  YetiPongArt2D,
} from '../components/GameArt2D'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'

interface OriginalGame {
  id: string
  title: string
  mode: 'Multiplayer' | 'Dual'
  status: 'LIVE' | 'SOON'
  route?: string
  bgStyle: string
  feeLabel: string
  renderArt: () => React.ReactNode
}

const ORIGINALS: OriginalGame[] = [
  {
    id: 'yeti-pong',
    title: 'YETI PONG',
    mode: 'Dual',
    status: 'LIVE',
    route: '/arena/yeti-pong',
    bgStyle: 'linear-gradient(180deg, #1b0f18 0%, #991b1b 60%, #ef4444 100%)',
    feeLabel: '1% Fee',
    renderArt: () => <YetiPongArt2D className="w-28 h-28 drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]" />,
  },
  {
    id: 'pocket-dice',
    title: 'POCKET DICE',
    mode: 'Multiplayer',
    status: 'LIVE',
    route: '/arena/pocket-dice',
    bgStyle: 'linear-gradient(180deg, #0b1628 0%, #1d4ed8 65%, #38bdf8 100%)',
    feeLabel: '0% Fee',
    renderArt: () => <PocketDiceArt2D className="w-28 h-28 drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]" />,
  },
  {
    id: 'mines-duel',
    title: 'MINES',
    mode: 'Dual',
    status: 'LIVE',
    route: '/arena/mines',
    bgStyle: 'linear-gradient(180deg, #0b1320 0%, #164e63 62%, #0ea5e9 100%)',
    feeLabel: '1% Fee',
    renderArt: () => <MinesDuelArt2D className="w-28 h-28 drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]" />,
  },
  {
    id: 'dual-crash',
    title: 'CRASH',
    mode: 'Dual',
    status: 'LIVE',
    route: '/arena/crash',
    bgStyle: 'linear-gradient(180deg, #171429 0%, #7c2d12 62%, #ea580c 100%)',
    feeLabel: '1% Fee',
    renderArt: () => <DualCrashArt2D className="w-28 h-28 drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]" />,
  },
  {
    id: 'keno',
    title: 'KENO',
    mode: 'Multiplayer',
    status: 'LIVE',
    route: '/arena/keno',
    bgStyle: 'linear-gradient(180deg, #0f172a 0%, #2d4363 60%, #5b9bd5 100%)',
    feeLabel: '1% Fee',
    renderArt: () => <KenoArt2D className="w-28 h-28 drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]" />,
  },
  {
    id: 'coin-flip',
    title: 'COIN FLIP',
    mode: 'Dual',
    status: 'LIVE',
    route: '/arena/coin-flip',
    bgStyle: 'linear-gradient(180deg, #1c1917 0%, #92400e 60%, #f59e0b 100%)',
    feeLabel: '0.5% Fee',
    renderArt: () => <CoinFlipArt2D className="w-28 h-28 drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]" />,
  },
  {
    id: 'plinko-duel',
    title: 'PLINKO',
    mode: 'Dual',
    status: 'LIVE',
    route: '/arena/plinko',
    bgStyle: 'linear-gradient(180deg, #1e1b4b 0%, #4338ca 60%, #38bdf8 100%)',
    feeLabel: '1% Fee',
    renderArt: () => <PlinkoArt2D className="w-28 h-28 drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]" />,
  },
]

export function ArenaPage() {
  const navigate = useNavigate()
  const { user, openAuthModal } = useBetts()
  const [query, setQuery] = useState('')
  const [modeFilter, setModeFilter] = useState<'All' | 'Multiplayer' | 'Dual'>('All')

  const filteredGames = ORIGINALS.filter((g) => {
    const matchesQuery = g.title.toLowerCase().includes(query.trim().toLowerCase())
    const matchesMode = modeFilter === 'All' || g.mode === modeFilter
    return matchesQuery && matchesMode
  })

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-8 pt-7 pb-20 space-y-7">
        {/* Top Bento Row — Long sleek curved rectangles with smooth horizontal color blends (Image 5 layout) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left Hero Banner (8 cols, long curved horizontal blend) */}
          <div
            className="lg:col-span-8 relative overflow-hidden rounded-[22px] px-7 sm:px-9 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 min-h-[215px] shadow-md"
            style={{
              background:
                'linear-gradient(95deg, #0f1c30 0%, #1d3659 42%, #2563eb 82%, #38bdf8 100%)',
            }}
          >
            <div className="relative z-10 max-w-sm">
              <h1 className="hero-display-text text-white text-3xl sm:text-[40px] leading-tight">
                Play PvP Games
              </h1>
              <p className="text-blue-100/85 text-xs sm:text-[13px] mt-1.5">
                Equal stakes in Sui Move escrow. No house — winner takes the pot.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/arena/yeti-pong')}
                  className="bg-white text-[#111827] hover:bg-[#f1f5f9] font-semibold text-xs sm:text-sm px-6 py-2.5 rounded-xl shadow transition cursor-pointer"
                >
                  Play Yeti Pong
                </button>
                {!user.connected && (
                  <>
                    <span className="text-xs text-blue-200/80 px-0.5">or</span>
                    <button
                      type="button"
                      onClick={() => openAuthModal('signup')}
                      title="Sign up with Telegram"
                      className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </>
                )}
                <Link
                  to="/create"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white bg-white/10 hover:bg-white/20 px-3.5 py-2.5 rounded-xl transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Friend Bet
                </Link>
              </div>
            </div>

            {/* Floating Transparent BETTs Gamepad */}
            <div className="relative z-10 self-center sm:self-auto shrink-0">
              <img
                src="/betts-logo.png"
                alt="BETTs Gamepad"
                className="w-40 h-40 sm:w-48 sm:h-48 object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.4)] hover:scale-105 transition-transform duration-300"
              />
            </div>
          </div>

          {/* Right Stacked Long Blended Curved Cards (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-3.5">
            <button
              type="button"
              onClick={() => setModeFilter(modeFilter === 'Multiplayer' ? 'All' : 'Multiplayer')}
              style={{
                background:
                  modeFilter === 'Multiplayer'
                    ? 'linear-gradient(95deg, #1e293b 0%, #9a3412 100%)'
                    : 'linear-gradient(95deg, #111827 0%, #1e293b 52%, #7c2d12 100%)',
              }}
              className="flex-1 text-left rounded-[20px] px-5 py-4 flex items-center justify-between gap-3 text-white shadow-sm hover:brightness-110 transition cursor-pointer min-h-[100px]"
            >
              <div className="flex flex-col justify-between h-full gap-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  3 Tables Open
                </div>
                <div className="text-lg font-bold tracking-tight">Multiplayer</div>
              </div>
              <MultiplayerIcon2D className="w-14 h-14 shrink-0 drop-shadow-md" />
            </button>

            <button
              type="button"
              onClick={() => setModeFilter(modeFilter === 'Dual' ? 'All' : 'Dual')}
              style={{
                background:
                  modeFilter === 'Dual'
                    ? 'linear-gradient(95deg, #0f172a 0%, #2563eb 100%)'
                    : 'linear-gradient(95deg, #0f1c30 0%, #1d3a68 55%, #2563eb 100%)',
              }}
              className="flex-1 text-left rounded-[20px] px-5 py-4 flex items-center justify-between gap-3 text-white shadow-sm hover:brightness-110 transition cursor-pointer min-h-[100px]"
            >
              <div className="flex flex-col justify-between h-full gap-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-100">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  1v1 Head-to-Head
                </div>
                <div className="text-lg font-bold tracking-tight">Dual</div>
              </div>
              <DualIcon2D className="w-14 h-14 shrink-0 drop-shadow-md" />
            </button>
          </div>
        </section>

        {/* Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-sm w-full">
            <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search 7 live PvP games"
              className="w-full bg-[#f8fafc] border border-[#e2e8f0] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#111827] outline-none focus:border-[#2d4363]"
            />
          </div>

          {modeFilter !== 'All' && (
            <button
              type="button"
              onClick={() => setModeFilter('All')}
              className="text-xs font-semibold text-[#2d4363] hover:underline self-start sm:self-auto cursor-pointer"
            >
              Showing {modeFilter} · Clear filter
            </button>
          )}
        </div>

        {/* BETTs Originals Row */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BadgeCheck className="w-5 h-5 text-[#2d4363]" />
              <h2 className="text-lg font-bold text-[#111827]">BETTs Originals</h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setModeFilter('All')
                }}
                className="text-xs font-semibold text-[#475569] bg-[#f1f5f9] hover:bg-[#e2e8f0] px-3.5 py-2 rounded-lg transition cursor-pointer"
              >
                View all
              </button>
              <div className="hidden sm:flex items-center gap-1">
                <span className="w-8 h-8 rounded-lg bg-[#f1f5f9] text-[#64748b] flex items-center justify-center">
                  <ChevronLeft className="w-4 h-4" />
                </span>
                <span className="w-8 h-8 rounded-lg bg-[#f1f5f9] text-[#64748b] flex items-center justify-center">
                  <ChevronRight className="w-4 h-4" />
                </span>
              </div>
            </div>
          </div>

          {/* 5 Vertical Blended Poster Cards with Real 2D Vector Art (zero emojis) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {filteredGames.map((game) => {
              const isLive = game.status === 'LIVE'
              return (
                <div
                  key={game.id}
                  onClick={() => isLive && game.route && navigate(game.route)}
                  style={{ background: game.bgStyle }}
                  className={`group relative rounded-[20px] overflow-hidden min-h-[265px] sm:min-h-[295px] p-4 pb-0 flex flex-col justify-between text-white shadow-md transition-all ${
                    isLive
                      ? 'cursor-pointer hover:-translate-y-1 hover:shadow-xl'
                      : 'opacity-92 cursor-default'
                  }`}
                >
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-black/30 px-2 py-0.5 rounded-md">
                      {game.feeLabel}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                        isLive
                          ? 'bg-emerald-400 text-[#0f172a]'
                          : 'bg-white/20 text-white'
                      }`}
                    >
                      {game.status}
                    </span>
                  </div>

                  {/* Center 2D Vector Art */}
                  <div className="my-auto py-3 flex items-center justify-center group-hover:scale-108 transition-transform duration-200">
                    {game.renderArt()}
                  </div>

                  {/* Bottom Title + Geometric BETTs Ribbon */}
                  <div className="text-center space-y-2.5">
                    <div className="hero-display-text text-xl sm:text-[23px] tracking-tight leading-none">
                      {game.title}
                    </div>
                    <div className="mx-auto w-28 bg-white/20 backdrop-blur-xs text-[10px] font-bold tracking-widest uppercase py-1.5 rounded-t-xl">
                      BETTs
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}
