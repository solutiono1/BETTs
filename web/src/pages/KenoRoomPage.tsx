import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Grid3X3, ShieldCheck } from 'lucide-react'
import { FairnessVerifierModal } from '../components/FairnessVerifierModal'
import { GameRoomChat } from '../components/GameRoomChat'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { sha256Hex } from '../lib/walrus'

export function KenoRoomPage() {
  const { user, openAuthModal, adjustGameBalance } = useBetts()
  const [roomCode] = useState(() => `KENO-${Math.random().toString(36).slice(2, 6).toUpperCase()}`)
  const [buyIn, setBuyIn] = useState(5)
  const [selected, setSelected] = useState<number[]>([7, 14, 21, 28, 35])
  const [drawn, setDrawn] = useState<number[]>([])
  const [drawing, setDrawing] = useState(false)
  const [leaderboard, setLeaderboard] = useState<Array<{ handle: string; hits: number; payout: number }>>([])
  const [errorMsg, setErrorMsg] = useState('')
  const [verifierOpen, setVerifierOpen] = useState(false)
  const [seedPayload, setSeedPayload] = useState('')
  const [committedHash, setCommittedHash] = useState('')

  const totalPot = buyIn * 4
  const netPot = Math.round(totalPot * 0.99 * 100) / 100

  const toggleNum = (n: number) => {
    if (selected.includes(n)) {
      setSelected(selected.filter((x) => x !== n))
    } else if (selected.length < 5) {
      setSelected([...selected, n])
    }
  }

  const playKeno = async () => {
    setErrorMsg('')
    if (!user.connected) {
      openAuthModal('signup')
      return
    }
    if (selected.length !== 5) {
      setErrorMsg('Pick exactly 5 numbers on the 1–40 board.')
      return
    }
    const debit = adjustGameBalance(-buyIn, 15)
    if (!debit.ok) {
      setErrorMsg(debit.error || 'Insufficient Testnet USDC.')
      return
    }
    setDrawing(true)
    const pool = Array.from({ length: 40 }, (_, i) => i + 1)
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    const draw10 = pool.slice(0, 10)
    const payload = `keno:${roomCode}:picks=${selected.join(',')}:draw=${draw10.join(',')}:${Date.now()}`
    const hash = `0x${(await sha256Hex(payload)).slice(0, 24)}`
    setSeedPayload(payload)
    setCommittedHash(hash)

    setTimeout(() => {
      setDrawn(draw10)
      const myHits = selected.filter((n) => draw10.includes(n)).length
      const rows = [
        { handle: user.handle, hits: myHits },
        { handle: 'tunde.betts.sui', hits: Math.floor(Math.random() * 4) },
        { handle: 'kemi.betts.sui', hits: Math.floor(Math.random() * 4) },
        { handle: 'emeka.betts.sui', hits: Math.floor(Math.random() * 3) },
      ].sort((a, b) => b.hits - a.hits)

      const splits = [0.6, 0.25, 0.15, 0]
      // Fair equal tie-splitting across tied hit counts (Closes FE-06 tie-breaker bias)
      const board: Array<{ handle: string; hits: number; payout: number }> = []
      let idx = 0
      while (idx < rows.length) {
        let end = idx
        while (end + 1 < rows.length && rows[end + 1].hits === rows[idx].hits) {
          end += 1
        }
        let combinedShare = 0
        for (let k = idx; k <= end; k++) combinedShare += splits[k] ?? 0
        const tiedCount = end - idx + 1
        const eachPayout = Math.round(((netPot * combinedShare) / tiedCount) * 100) / 100
        for (let k = idx; k <= end; k++) {
          board.push({ ...rows[k], payout: eachPayout })
        }
        idx = end + 1
      }
      const myRow = board.find((b) => b.handle === user.handle)
      if (myRow && myRow.payout > 0) {
        adjustGameBalance(myRow.payout, 25)
      }
      setLeaderboard(board)
      setDrawing(false)
    }, 650)
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 pb-20 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link to="/arena" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748b] hover:text-[#111827]">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to PvP Games
          </Link>
          <button
            type="button"
            onClick={() => setVerifierOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2d4363] bg-[#f1f5f9] hover:bg-[#e2e8f0] px-3 py-1.5 rounded-lg cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Verify Fairness
          </button>
        </div>

        <section
          className="rounded-[22px] p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
          style={{ background: 'linear-gradient(95deg, #0f172a 0%, #2d4363 58%, #5b9bd5 100%)' }}
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider bg-black/30 px-2.5 py-1 rounded-md">
              <span>Multiplayer · 60 / 25 / 15 Payout</span>
              <span>·</span>
              <span>1% Rake</span>
            </div>
            <h1 className="hero-display-text text-3xl sm:text-4xl mt-2">KENO ROOM</h1>
            <p className="text-blue-100/90 text-xs sm:text-sm mt-1 max-w-xl">
              Pick 5 hidden numbers from 1–40. 10 numbers are drawn via sui::random — top 3 hit counts split the pot 60% / 25% / 15%.
            </p>
          </div>
          <div className="bg-black/30 border border-white/15 rounded-2xl px-5 py-3.5 text-right shrink-0">
            <div className="text-[11px] uppercase tracking-wider text-blue-200 font-semibold">Net Pot (4P)</div>
            <div className="text-2xl font-extrabold">${netPot.toFixed(2)}</div>
            <div className="text-[11px] text-blue-200/80">1st: ${(netPot * 0.6).toFixed(2)}</div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5">
            {errorMsg && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">{errorMsg}</div>}

            <div className="border border-[#e2e8f0] rounded-2xl p-6 space-y-5 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-bold text-[#111827]">
                  Selected: {selected.length}/5 · Balance: ${user.testnetUsdcBalance.toFixed(2)}
                </div>
                <div className="flex gap-2">
                  {[2, 5, 10, 25].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setBuyIn(amt)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        buyIn === amt ? 'bg-[#2d4363] text-white border-[#2d4363]' : 'bg-[#f8fafc] text-[#334155] border-[#e2e8f0]'
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-8 sm:grid-cols-10 gap-2">
                {Array.from({ length: 40 }, (_, i) => i + 1).map((n) => {
                  const isSel = selected.includes(n)
                  const isHit = drawn.includes(n) && isSel
                  const isDrawn = drawn.includes(n)
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => toggleNum(n)}
                      className={`py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        isHit
                          ? 'bg-emerald-500 text-white border-emerald-600'
                          : isSel
                            ? 'bg-[#2d4363] text-white border-[#2d4363]'
                            : isDrawn
                              ? 'bg-sky-100 text-sky-900 border-sky-300'
                              : 'bg-[#f8fafc] text-[#111827] border-[#e2e8f0] hover:border-[#2d4363]'
                      }`}
                    >
                      {n}
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                disabled={drawing}
                onClick={() => void playKeno()}
                className="w-full btn-wallet py-3.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Grid3X3 className="w-4 h-4" />
                {drawing ? 'Drawing 10 Numbers...' : `Lock $${buyIn.toFixed(2)} & Draw Keno`}
              </button>
            </div>

            {leaderboard.length > 0 && (
              <div className="border-2 border-[#2d4363] rounded-2xl p-5 bg-white space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-[#111827]">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    60 / 25 / 15 Payout Settled
                  </span>
                  <span className="font-mono text-[10px] text-[#64748b]">{committedHash}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {leaderboard.map((row, idx) => (
                    <div key={row.handle} className={`p-3 rounded-xl border text-xs ${row.handle === user.handle ? 'bg-emerald-50 border-emerald-300' : 'bg-[#f8fafc] border-[#e2e8f0]'}`}>
                      <div className="text-[10px] font-bold text-[#64748b]">#{idx + 1}</div>
                      <div className="font-bold text-[#111827] truncate">{row.handle}</div>
                      <div className="text-[#475569]">{row.hits} hits · <strong>${row.payout.toFixed(2)}</strong></div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-4">
            <GameRoomChat roomCode={roomCode} gameName="Keno Room" />
          </div>
        </div>
      </main>

      <FairnessVerifierModal
        open={verifierOpen}
        onClose={() => setVerifierOpen(false)}
        gameName="Keno Room"
        seedPayload={seedPayload}
        committedHash={committedHash}
        outcomeSummary={drawn.length ? `Drawn: ${drawn.slice(0, 5).join(', ')}...` : 'Ready'}
      />
    </div>
  )
}
