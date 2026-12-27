import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { KeyRound, Lock, Plus, Sparkles, Users } from 'lucide-react'
import { BetModal } from '../components/BetModal'
import { MarketArtwork } from '../components/MarketArtwork'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { formatUsdc, getSidePercentages } from '../lib/payoutMath'
import type { Room, RoomCategory } from '../types/betts'

const CATEGORIES: Array<'All' | RoomCategory> = [
  'All',
  'Friend Rooms',
  'Sports',
  'Crypto',
  'Sui',
  '$LOFI',
  'Mentions',
  'Attention',
  'Accountability',
]

export function MarketsPage() {
  const navigate = useNavigate()
  const { rooms, createPrivateFromTemplate } = useBetts()
  const [selectedCategory, setSelectedCategory] = useState<'All' | RoomCategory>('All')
  const [activeModal, setActiveModal] = useState<{ room: Room; side: 'YES' | 'NO' } | null>(null)
  const [inviteCodeInput, setInviteCodeInput] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const [spawningId, setSpawningId] = useState<string | null>(null)

  const filtered =
    selectedCategory === 'All'
      ? rooms
      : rooms.filter((r) => r.category === selectedCategory)

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault()
    setCodeError(null)
    const code = inviteCodeInput.trim().toUpperCase()
    if (!code) return
    const match = rooms.find((r) => r.inviteCode.toUpperCase() === code)
    if (!match) {
      setCodeError(`No room found for "${code}". Try GUNNERS-GC or ATTN-LOFI.`)
      return
    }
    navigate(`/room/${match.id}`)
  }

  const handlePlayPrivately = async (roomId: string) => {
    setSpawningId(roomId)
    const created = await createPrivateFromTemplate(roomId)
    setSpawningId(null)
    if (created) navigate(`/room/${created.id}`)
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-8 pt-9 pb-20">
        {/* Header Row + Join by Code + Create with AI */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-bold text-[#111827] tracking-tight">
              All Markets
            </h1>
            <p className="text-xs text-[#64748b] mt-1">
              Play Publicly in shared parimutuel pools, or Play Privately with friends (0.5% rake).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleJoinByCode} className="flex items-center border border-[#cbd5e1] rounded-xl bg-[#f8fafc] overflow-hidden">
              <KeyRound className="w-3.5 h-3.5 text-[#64748b] ml-3 shrink-0" />
              <input
                value={inviteCodeInput}
                onChange={(e) => {
                  setInviteCodeInput(e.target.value)
                  setCodeError(null)
                }}
                placeholder="Enter invite code..."
                className="px-2.5 py-2 text-xs bg-transparent outline-none w-36 text-[#111827]"
              />
              <button
                type="submit"
                className="px-3 py-2 text-xs font-semibold bg-[#111827] text-white hover:bg-[#2d4363] transition cursor-pointer"
              >
                Join
              </button>
            </form>

            <Link
              to="/create"
              className="inline-flex items-center gap-1.5 border border-[#2d4363] text-[#2d4363] hover:bg-[#2d4363] hover:text-white px-4 py-2 rounded-xl text-xs font-semibold transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Create Your Own
              <Plus className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {codeError && (
          <div className="mt-3 text-xs text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-lg max-w-md">
            {codeError}
          </div>
        )}

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 mt-6">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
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

        {/* 3-Column Crisp White Card Grid — Play Publicly / Play Privately */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-7">
          {filtered.map((room) => {
            const { yesPct, noPct } = getSidePercentages(room.yesPoolUsdc, room.noPoolUsdc)
            const totalPot = room.yesPoolUsdc + room.noPoolUsdc

            return (
              <div
                key={room.id}
                className="betts-card p-6 flex flex-col justify-between min-h-[260px]"
              >
                <div>
                  {/* Top row */}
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

                  {/* Question */}
                  <Link
                    to={`/room/${room.id}`}
                    className="block mt-3 text-[15px] font-semibold text-[#111827] leading-snug hover:text-[#2d4363] transition"
                  >
                    {room.question}
                  </Link>
                </div>

                <div className="mt-5">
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

                  {/* Bottom Row: Pot + Play Publicly (YES/NO) */}
                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#f1f5f9]">
                    <div>
                      <div className="text-xs font-semibold text-[#475569]">
                        {formatUsdc(totalPot)} USDC
                      </div>
                      <div className="text-[10px] text-[#94a3b8]">
                        {(room.rakeBps / 100).toFixed(1)}% rake · est. floating
                      </div>
                    </div>

                    {room.status === 'OPEN' ? (
                      <div className="flex items-center gap-1.5">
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
                        Inspect →
                      </Link>
                    )}
                  </div>

                  {/* One Canonical Event, Two Ways to Play: Play Privately with Friends */}
                  {!room.isPrivate && room.status === 'OPEN' && (
                    <button
                      type="button"
                      disabled={spawningId === room.id}
                      onClick={() => handlePlayPrivately(room.id)}
                      className="mt-3 w-full py-2 text-[11px] font-semibold text-[#2d4363] bg-[#f8fafc] hover:bg-[#eef2f6] border border-[#e2e8f0] inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      {spawningId === room.id
                        ? 'Creating Private Friend Room...'
                        : 'Play Privately with Friends (0.5% Rake)'}
                    </button>
                  )}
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
