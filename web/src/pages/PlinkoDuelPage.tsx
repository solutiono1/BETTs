import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, CircleDot, RefreshCw, ShieldCheck } from 'lucide-react'
import { FairnessVerifierModal } from '../components/FairnessVerifierModal'
import { GameRoomChat } from '../components/GameRoomChat'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { sha256Hex } from '../lib/walrus'

const BUCKETS = [5.0, 2.5, 1.4, 0.8, 0.5, 0.8, 1.4, 2.5, 5.0]

export function PlinkoDuelPage() {
  const { user, openAuthModal, adjustGameBalance } = useBetts()
  const [roomCode] = useState(() => `PLNK-${Math.random().toString(36).slice(2, 6).toUpperCase()}`)
  const [buyIn, setBuyIn] = useState(5)
  const [dropping, setDropping] = useState(false)
  const [myDrops, setMyDrops] = useState<number[]>([])
  const [oppDrops, setOppDrops] = useState<number[]>([])
  const [activeBucket, setActiveBucket] = useState<number | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [verifierOpen, setVerifierOpen] = useState(false)
  const [seedPayload, setSeedPayload] = useState('')
  const [committedHash, setCommittedHash] = useState('')

  const totalPot = buyIn * 2
  const rakeUsdc = Math.round(totalPot * 0.01 * 100) / 100
  const netWin = Math.round((totalPot - rakeUsdc) * 100) / 100

  const drop5Balls = () => {
    const res: number[] = []
    for (let b = 0; b < 5; b++) {
      // Binomial walk across 8 peg rows -> bucket 0..8
      let idx = 0
      for (let r = 0; r < 8; r++) {
        if (Math.random() > 0.5) idx += 1
      }
      res.push(idx)
    }
    return res
  }

  const handlePlay = async () => {
    setErrorMsg('')
    if (!user.connected) {
      openAuthModal('signup')
      return
    }
    const debit = adjustGameBalance(-buyIn, 15)
    if (!debit.ok) {
      setErrorMsg(debit.error || 'Insufficient Testnet USDC.')
      return
    }
    setDropping(true)
    const m = drop5Balls()
    const o = drop5Balls()
    const payload = `plinko-duel:${roomCode}:me=${m.join(',')}:opp=${o.join(',')}:${Date.now()}`
    const hash = `0x${(await sha256Hex(payload)).slice(0, 24)}`
    setSeedPayload(payload)
    setCommittedHash(hash)

    setTimeout(() => {
      setMyDrops(m)
      setOppDrops(o)
      setActiveBucket(m[m.length - 1])
      const mySum = m.reduce((s, idx) => s + BUCKETS[idx], 0)
      const oppSum = o.reduce((s, idx) => s + BUCKETS[idx], 0)
      if (mySum > oppSum) adjustGameBalance(netWin, 30)
      else if (mySum === oppSum) adjustGameBalance(buyIn, 10)
      setDropping(false)
    }, 650)
  }

  const myTotal = myDrops.reduce((s, i) => s + BUCKETS[i], 0)
  const oppTotal = oppDrops.reduce((s, i) => s + BUCKETS[i], 0)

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
          style={{ background: 'linear-gradient(95deg, #1e1b4b 0%, #4338ca 58%, #38bdf8 100%)' }}
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider bg-black/30 px-2.5 py-1 rounded-md">
              <span>1v1 Dual · 5-Ball Multiplier Race</span>
              <span>·</span>
              <span>1% Rake</span>
            </div>
            <h1 className="hero-display-text text-3xl sm:text-4xl mt-2">PLINKO DUEL</h1>
            <p className="text-indigo-100/90 text-xs sm:text-sm mt-1 max-w-xl">
              Both players drop 5 balls down the shared peg pyramid. Highest total multiplier score takes ${netWin.toFixed(2)} USDC.
            </p>
          </div>
          <div className="bg-black/30 border border-white/15 rounded-2xl px-5 py-3.5 text-right shrink-0">
            <div className="text-[11px] uppercase tracking-wider text-indigo-200 font-semibold">Winner Takes</div>
            <div className="text-2xl font-extrabold">${netWin.toFixed(2)}</div>
            <div className="text-[11px] text-indigo-200/80">Pot ${totalPot.toFixed(2)} · Rake ${rakeUsdc.toFixed(2)}</div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5">
            {errorMsg && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">{errorMsg}</div>}

            <div className="rounded-2xl p-6 bg-[#0f172a] border border-slate-800 space-y-5">
              {/* Visual Peg Pyramid */}
              <div className="flex flex-col items-center gap-3 py-2">
                {[3, 4, 5, 6, 7, 8].map((count, rowIdx) => (
                  <div key={rowIdx} className="flex items-center gap-5 sm:gap-7">
                    {Array.from({ length: count }).map((_, c) => (
                      <span key={c} className="w-2.5 h-2.5 rounded-full bg-white/80 shadow-[0_0_8px_rgba(56,189,248,0.6)]" />
                    ))}
                  </div>
                ))}
              </div>

              {/* Buckets */}
              <div className="grid grid-cols-9 gap-1.5">
                {BUCKETS.map((mult, idx) => (
                  <div
                    key={idx}
                    className={`py-2 rounded-lg text-center text-[11px] font-black transition ${
                      activeBucket === idx
                        ? 'ring-2 ring-white scale-105 bg-emerald-400 text-[#0f172a]'
                        : mult >= 2.5
                          ? 'bg-red-500 text-white'
                          : mult >= 1.4
                            ? 'bg-amber-500 text-[#0f172a]'
                            : 'bg-slate-700 text-slate-200'
                    }`}
                  >
                    {mult}x
                  </div>
                ))}
              </div>

              {myDrops.length > 0 && (
                <div className="bg-white rounded-xl p-4 text-[#111827] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      {myTotal > oppTotal
                        ? `You won $${netWin.toFixed(2)}! (${myTotal.toFixed(1)}x vs ${oppTotal.toFixed(1)}x)`
                        : myTotal === oppTotal
                          ? `Tie at ${myTotal.toFixed(1)}x — Stake refunded`
                          : `chidi.betts.sui won (${oppTotal.toFixed(1)}x vs ${myTotal.toFixed(1)}x)`}
                    </div>
                    <div className="text-[11px] font-mono text-[#64748b] mt-0.5">Commit: {committedHash}</div>
                  </div>
                </div>
              )}
            </div>

            <div className="border border-[#e2e8f0] rounded-2xl p-6 space-y-4 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-bold text-[#111827]">Buy-In · Balance: ${user.testnetUsdcBalance.toFixed(2)}</div>
                <div className="flex gap-2">
                  {[2, 5, 10, 25].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setBuyIn(amt)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        buyIn === amt ? 'bg-[#2d4363] text-white border-[#2d4363]' : 'bg-[#f8fafc] text-[#334155] border-[#e2e8f0]'
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={dropping}
                onClick={() => void handlePlay()}
                className="w-full btn-wallet py-3.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {myDrops.length ? <RefreshCw className="w-4 h-4" /> : <CircleDot className="w-4 h-4" />}
                {dropping ? 'Dropping 5 Balls...' : `Lock $${buyIn.toFixed(2)} & Drop 5 Balls`}
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">
            <GameRoomChat roomCode={roomCode} gameName="Plinko Duel" opponentHandle="chidi.betts.sui" />
          </div>
        </div>
      </main>

      <FairnessVerifierModal
        open={verifierOpen}
        onClose={() => setVerifierOpen(false)}
        gameName="Plinko Duel"
        seedPayload={seedPayload}
        committedHash={committedHash}
        outcomeSummary={myDrops.length ? `${myTotal.toFixed(1)}x vs ${oppTotal.toFixed(1)}x` : 'Ready'}
      />
    </div>
  )
}
