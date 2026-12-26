import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock, Plus, Sparkles } from 'lucide-react'
import { BetModal } from '../components/BetModal'
import { MarketArtwork } from '../components/MarketArtwork'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { formatUsdc, getSidePercentages } from '../lib/payoutMath'
import type { Room, RoomCategory } from '../types/betts'

const CATEGORIES: Array<'All' | RoomCategory> = [
  'All',
  'Friend Rooms',
  'World Cup',
  '$LOFI',
  'Sui',
  'Crypto',
  'Sports',
]

export function MarketsPage() {
  const { rooms } = useBetts()
  const [selectedCategory, setSelectedCategory] = useState<'All' | RoomCategory>('All')
  const [activeModal, setActiveModal] = useState<{ room: Room; side: 'YES' | 'NO' } | null>(null)

  const filtered =
    selectedCategory === 'All'
      ? rooms
      : rooms.filter((r) => r.category === selectedCategory)

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-6xl mx-auto px-5 sm:px-8 pt-10 pb-20">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-[20px] font-semibold text-[#111827] tracking-tight">
              All Markets
            </h1>
            <p className="text-xs text-[#64748b] mt-1">
              Pure PvP escrow on Sui Testnet · Funds locked before play, rules locked on Walrus before stakes.
            </p>
          </div>

          <Link
            to="/create"
            className="inline-flex items-center gap-2 border border-[#2d4363] text-[#2d4363] hover:bg-[#2d4363] hover:text-white px-4 py-2.5 text-xs font-semibold transition self-start sm:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Draft Friend Room with AI
            <Plus className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Category Filter Pills — exact prototype style */}
        <div className="flex flex-wrap items-center gap-2.5 mt-6">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[#111827] text-white border border-[#111827]'
                    : 'bg-white text-[#475569] border border-[#e2e8f0] hover:border-[#94a3b8] hover:text-[#111827]'
                }`}
              >
                {cat}
              </button>
            )
          })}
        </div>

        {/* 3-Column Crisp White Card Grid — exact prototype layout */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
          {filtered.map((room) => {
            const { yesPct, noPct } = getSidePercentages(room.yesPoolUsdc, room.noPoolUsdc)
            const totalPot = room.yesPoolUsdc + room.noPoolUsdc

            return (
              <div
                key={room.id}
                className="betts-card p-6 flex flex-col justify-between min-h-[240px]"
              >
                <div>
                  {/* Top row: Category + Square Thumbnail */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#64748b] flex items-center gap-1.5">
                        {room.category}
                        {room.isPrivate && (
                          <span className="inline-flex items-center gap-0.5 text-[#2d4363]">
                            <Lock className="w-3 h-3" /> Private
                          </span>
                        )}
                      </div>
                      {room.status !== 'OPEN' && (
                        <span
                          className={`inline-block mt-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 ${
                            room.status === 'DISPUTED'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : room.status === 'PROPOSED'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {room.status}
                        </span>
                      )}
                    </div>
                    <MarketArtwork theme={room.bannerTheme} variant="thumb" />
                  </div>

                  {/* Question Title */}
                  <Link
                    to={`/room/${room.id}`}
                    className="block mt-3 text-[15.5px] font-medium text-[#111827] leading-snug hover:text-[#2d4363] transition"
                  >
                    {room.question}
                  </Link>
                </div>

                <div className="mt-6">
                  {/* Blue Split Probability Bar */}
                  <div className="h-[4px] w-full bg-[#e5e7eb] rounded-full overflow-hidden">
                    <div
                      className="h-full prob-bar-fill transition-all duration-300"
                      style={{ width: `${yesPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] mt-2">
                    <span className="font-semibold text-[#111827]">YES {yesPct}%</span>
                    <span className="text-[#94a3b8]">NO {noPct}%</span>
                  </div>

                  {/* Bottom Row: Pot Volume + Sharp YES / NO Buttons */}
                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#f1f5f9]">
                    <div>
                      <div className="text-xs font-medium text-[#94a3b8]">
                        {formatUsdc(totalPot)} USDC
                      </div>
                      <div className="text-[10.5px] text-[#94a3b8]">
                        {(room.rakeBps / 100).toFixed(1)}% pot rake
                      </div>
                    </div>

                    {room.status === 'OPEN' ? (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setActiveModal({ room, side: 'YES' })}
                          className="btn-yes px-3.5 py-1.5 text-[11px] font-semibold tracking-wider uppercase cursor-pointer"
                        >
                          YES
                        </button>
                        <button
                          onClick={() => setActiveModal({ room, side: 'NO' })}
                          className="btn-no px-3.5 py-1.5 text-[11px] font-semibold tracking-wider uppercase cursor-pointer"
                        >
                          NO
                        </button>
                      </div>
                    ) : (
                      <Link
                        to={`/room/${room.id}`}
                        className="px-3.5 py-1.5 text-[11px] font-semibold border border-[#2d4363] text-[#2d4363] hover:bg-[#2d4363] hover:text-white transition"
                      >
                        Inspect Room →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </main>

      <BetModal
        room={activeModal?.room ?? null}
        initialSide={activeModal?.side}
        onClose={() => setActiveModal(null)}
      />
    </div>
  )
}
