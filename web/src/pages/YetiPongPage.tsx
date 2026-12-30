import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  RefreshCw,
  Shield,
  ShieldCheck,
  Skull,
  Timer,
} from 'lucide-react'
import { FairnessVerifierModal } from '../components/FairnessVerifierModal'
import { GameRoomChat } from '../components/GameRoomChat'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { randomTxDigest, sha256Hex } from '../lib/walrus'

type CupKind = 'safe' | 'death' | 'shield'

interface CupSlot {
  id: number
  kind: CupKind
  revealed: boolean
  shotBy?: 'me' | 'opp'
  multiplier: string
}

const STREAK_PTS = [100, 160, 260, 420]
const CUP_MULTIPLIERS = ['1.2x', '1.4x', '1.6x', '1.8x', '2.1x', '2.4x', '2.8x', '3.2x', '4.0x', '5.0x']
const TARGET_SCORE = 900

function buildRack(): CupSlot[] {
  const kinds: CupKind[] = ['death', 'death', 'death', 'shield', 'safe', 'safe', 'safe', 'safe', 'safe', 'safe']
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[kinds[i], kinds[j]] = [kinds[j], kinds[i]]
  }
  return kinds.map((kind, id) => ({
    id,
    kind,
    revealed: false,
    multiplier: CUP_MULTIPLIERS[id],
  }))
}

export function YetiPongPage() {
  const { user, openAuthModal, adjustGameBalance } = useBetts()
  const [roomCode] = useState(() => `PONG-${Math.random().toString(36).slice(2, 6).toUpperCase()}`)
  const [buyIn, setBuyIn] = useState(5)
  const [stage, setStage] = useState<'lobby' | 'live' | 'settled'>('lobby')
  const [cups, setCups] = useState<CupSlot[]>([])
  const [turn, setTurn] = useState<'me' | 'opp'>('me')
  const [clockSec, setClockSec] = useState(10)
  const [myScore, setMyScore] = useState(0)
  const [oppScore, setOppScore] = useState(0)
  const [myStreak, setMyStreak] = useState(0)
  const [oppStreak, setOppStreak] = useState(0)
  const [myShield, setMyShield] = useState(false)
  const [oppShield, setOppShield] = useState(false)
  const [throwingCup, setThrowingCup] = useState<number | null>(null)
  const [feed, setFeed] = useState<string[]>([])
  const [winner, setWinner] = useState<'me' | 'opp' | null>(null)
  const [txDigest, setTxDigest] = useState('')
  const [seedPayload, setSeedPayload] = useState('')
  const [committedHash, setCommittedHash] = useState('')
  const [verifierOpen, setVerifierOpen] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const totalPot = buyIn * 2
  const rakeUsdc = Math.round(totalPot * 0.01 * 100) / 100
  const netWin = Math.round((totalPot - rakeUsdc) * 100) / 100

  const startMatch = async () => {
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

    const rack = buildRack()
    const payload = `yeti-pong:${roomCode}:${rack.map((c) => c.kind[0]).join('')}:${Date.now()}`
    const hash = `0x${(await sha256Hex(payload)).slice(0, 24)}`
    setSeedPayload(payload)
    setCommittedHash(hash)

    setCups(rack)
    setTurn('me')
    setClockSec(10)
    setMyScore(0)
    setOppScore(0)
    setMyStreak(0)
    setOppStreak(0)
    setMyShield(false)
    setOppShield(false)
    setWinner(null)
    setTxDigest('')
    setFeed([
      `Locked $${buyIn.toFixed(2)} each vs tunde.betts.sui · Commit ${hash.slice(0, 14)}...`,
    ])
    setStage('live')
  }

  const settle = (winSide: 'me' | 'opp', reason: string) => {
    setWinner(winSide)
    setStage('settled')
    setTxDigest(randomTxDigest())
    setFeed((prev) => [reason, ...prev])
    if (winSide === 'me') {
      adjustGameBalance(netWin, 35)
    }
  }

  const executeShot = (cupId: number, shooter: 'me' | 'opp') => {
    const target = cups.find((c) => c.id === cupId)
    if (!target || target.revealed || stage !== 'live') return

    setThrowingCup(cupId)
    setTimeout(() => setThrowingCup(null), 320)

    const nextCups = cups.map((c) => (c.id === cupId ? { ...c, revealed: true, shotBy: shooter } : c))
    setCups(nextCups)

    const label = shooter === 'me' ? user.handle : 'tunde.betts.sui'
    let nextMyScore = myScore
    let nextOppScore = oppScore
    let nextMyStreak = myStreak
    let nextOppStreak = oppStreak
    let nextMyShield = myShield
    let nextOppShield = oppShield

    if (target.kind === 'safe') {
      const streak = shooter === 'me' ? nextMyStreak : nextOppStreak
      const pts = STREAK_PTS[Math.min(streak, STREAK_PTS.length - 1)]
      if (shooter === 'me') {
        nextMyScore += pts
        nextMyStreak += 1
      } else {
        nextOppScore += pts
        nextOppStreak += 1
      }
      setFeed((prev) => [`${label} sank Cup #${cupId + 1} (${target.multiplier}) · +${pts} pts`, ...prev])
    } else if (target.kind === 'shield') {
      if (shooter === 'me') {
        nextMyScore += 180
        nextMyShield = true
      } else {
        nextOppScore += 180
        nextOppShield = true
      }
      setFeed((prev) => [`${label} hit the Yeti Shield Cup (+180 pts + Death Cup immunity)`, ...prev])
    } else {
      const hasShield = shooter === 'me' ? nextMyShield : nextOppShield
      if (hasShield) {
        if (shooter === 'me') nextMyShield = false
        else nextOppShield = false
        setFeed((prev) => [`${label} hit a Death Cup — Yeti Shield blocked the knockout`, ...prev])
      } else {
        setMyScore(nextMyScore)
        setOppScore(nextOppScore)
        const other: 'me' | 'opp' = shooter === 'me' ? 'opp' : 'me'
        settle(
          other,
          `${label} hit a Death Cup! ${other === 'me' ? user.handle : 'tunde.betts.sui'} wins $${netWin.toFixed(2)} USDC.`
        )
        return
      }
    }

    setMyScore(nextMyScore)
    setOppScore(nextOppScore)
    setMyStreak(nextMyStreak)
    setOppStreak(nextOppStreak)
    setMyShield(nextMyShield)
    setOppShield(nextOppShield)

    if (nextMyScore >= TARGET_SCORE) {
      settle('me', `${user.handle} reached ${nextMyScore} pts and won $${netWin.toFixed(2)} USDC!`)
      return
    }
    if (nextOppScore >= TARGET_SCORE) {
      settle('opp', `tunde.betts.sui reached ${nextOppScore} pts and won $${netWin.toFixed(2)} USDC.`)
      return
    }

    const remaining = nextCups.filter((c) => !c.revealed)
    if (remaining.length === 0) {
      const winSide = nextMyScore >= nextOppScore ? 'me' : 'opp'
      settle(
        winSide,
        `Rack cleared (${nextMyScore}–${nextOppScore}). ${winSide === 'me' ? user.handle : 'tunde.betts.sui'} takes $${netWin.toFixed(2)}.`
      )
      return
    }

    setTurn(shooter === 'me' ? 'opp' : 'me')
    setClockSec(10)
  }

  useEffect(() => {
    if (stage !== 'live') return
    const timer = setInterval(() => {
      setClockSec((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [stage])

  // Pure effect for timeout settlement (Closes FE-06 StrictMode double-credit)
  useEffect(() => {
    if (stage !== 'live' || clockSec > 0) return
    const other: 'me' | 'opp' = turn === 'me' ? 'opp' : 'me'
    settle(
      other,
      `${turn === 'me' ? user.handle : 'tunde.betts.sui'} timed out (10s clock). ${
        other === 'me' ? user.handle : 'tunde.betts.sui'
      } wins $${netWin.toFixed(2)}.`
    )
  }, [stage, clockSec])

  useEffect(() => {
    if (stage !== 'live' || turn !== 'opp') return
    const openCups = cups.filter((c) => !c.revealed)
    if (openCups.length === 0) return
    const delay = setTimeout(() => {
      const pick = openCups[Math.floor(Math.random() * openCups.length)]
      executeShot(pick.id, 'opp')
    }, 850)
    return () => clearTimeout(delay)
  }, [stage, turn, cups])

  const rows = [
    [0, 1, 2, 3],
    [4, 5, 6],
    [7, 8],
    [9],
  ]

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 pb-20 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/arena"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748b] hover:text-[#111827]"
          >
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

        {/* Hero Banner */}
        <section
          className="rounded-[22px] p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
          style={{ background: 'linear-gradient(95deg, #1b0f18 0%, #991b1b 58%, #ef4444 100%)' }}
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider bg-black/30 px-2.5 py-1 rounded-md">
              <span>1v1 Dual · bro.fun PvP Adaptation</span>
              <span>·</span>
              <span>1% Rake</span>
            </div>
            <h1 className="hero-display-text text-3xl sm:text-4xl mt-2">YETI PONG</h1>
            <p className="text-red-100/90 text-xs sm:text-sm mt-1 max-w-xl">
              Shared 10-cup rack. Sink safe cups to climb multipliers, grab the Yeti Shield, dodge 3 Death Cups. First to {TARGET_SCORE} pts takes ${netWin.toFixed(2)}.
            </p>
          </div>
          <div className="bg-black/30 border border-white/15 rounded-2xl px-5 py-3.5 text-right shrink-0">
            <div className="text-[11px] uppercase tracking-wider text-red-200 font-semibold">Winner Takes</div>
            <div className="text-2xl font-extrabold">${netWin.toFixed(2)}</div>
            <div className="text-[11px] text-red-200/80">Pot ${totalPot.toFixed(2)} · Rake ${rakeUsdc.toFixed(2)}</div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Game Table (8 cols) */}
          <div className="lg:col-span-8 space-y-5">
            {/* Scoreboard */}
            <div className="grid grid-cols-3 gap-3 items-center bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl p-4">
              <div className={`p-3 rounded-xl border ${turn === 'me' && stage === 'live' ? 'border-[#2d4363] bg-white shadow-xs' : 'border-transparent'}`}>
                <div className="text-[11px] font-bold text-[#64748b] truncate">{user.handle}</div>
                <div className="text-2xl font-extrabold text-[#111827] mt-0.5">{myScore}</div>
                <div className="flex items-center gap-2 mt-1 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-0.5 text-orange-600">
                    <Flame className="w-3 h-3" /> {myStreak}x
                  </span>
                  {myShield && (
                    <span className="inline-flex items-center gap-0.5 text-sky-600">
                      <Shield className="w-3 h-3" /> Shield
                    </span>
                  )}
                </div>
              </div>

              <div className="text-center">
                <div className="inline-flex items-center gap-1 text-xs font-bold text-[#111827] bg-white border border-[#e2e8f0] px-3 py-1.5 rounded-full">
                  <Timer className="w-3.5 h-3.5 text-red-600" />
                  {stage === 'live' ? `${clockSec}s` : stage === 'settled' ? 'DONE' : 'READY'}
                </div>
                <div className="text-[11px] text-[#64748b] mt-1.5 font-semibold">
                  {stage === 'live'
                    ? turn === 'me'
                      ? 'Your throw!'
                      : 'Opponent throwing...'
                    : `Target ${TARGET_SCORE} pts`}
                </div>
              </div>

              <div className={`p-3 rounded-xl border text-right ${turn === 'opp' && stage === 'live' ? 'border-red-500 bg-white shadow-xs' : 'border-transparent'}`}>
                <div className="text-[11px] font-bold text-[#64748b] truncate">tunde.betts.sui</div>
                <div className="text-2xl font-extrabold text-[#111827] mt-0.5">{oppScore}</div>
                <div className="flex items-center justify-end gap-2 mt-1 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-0.5 text-orange-600">
                    <Flame className="w-3 h-3" /> {oppStreak}x
                  </span>
                  {oppShield && (
                    <span className="inline-flex items-center gap-0.5 text-sky-600">
                      <Shield className="w-3 h-3" /> Shield
                    </span>
                  )}
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            {/* Main Rack or Lobby */}
            {stage === 'lobby' ? (
              <div className="border border-[#e2e8f0] rounded-2xl p-6 space-y-5 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[#111827]">Choose Equal Buy-In (Testnet USDC)</h2>
                    <p className="text-xs text-[#64748b] mt-0.5">
                      Balance: ${user.testnetUsdcBalance.toFixed(2)} USDC · 10 cups: 6 Safe, 1 Shield, 3 Death Cups.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {[2, 5, 10, 25].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setBuyIn(amt)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          buyIn === amt
                            ? 'bg-[#2d4363] text-white border-[#2d4363]'
                            : 'bg-[#f8fafc] text-[#334155] border-[#e2e8f0] hover:border-[#2d4363]'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void startMatch()}
                  className="w-full btn-wallet py-3.5 rounded-xl text-sm font-bold cursor-pointer"
                >
                  Lock ${buyIn.toFixed(2)} &amp; Start Yeti Pong Duel
                </button>
              </div>
            ) : (
              <div
                className="rounded-2xl p-6 sm:p-8 border border-slate-800 space-y-5"
                style={{ background: 'radial-gradient(circle at top, #1e293b 0%, #0f172a 100%)' }}
              >
                <div className="space-y-3.5">
                  {rows.map((row, rowIdx) => (
                    <div key={rowIdx} className="flex items-center justify-center gap-3 sm:gap-5">
                      {row.map((cupIdx) => {
                        const cup = cups[cupIdx]
                        if (!cup) return null
                        const clickable = stage === 'live' && turn === 'me' && !cup.revealed
                        const isThrowing = throwingCup === cup.id
                        return (
                          <button
                            key={cup.id}
                            type="button"
                            disabled={!clickable}
                            onClick={() => executeShot(cup.id, 'me')}
                            className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-full border-4 flex flex-col items-center justify-center transition-all ${
                              isThrowing ? 'scale-115 ring-4 ring-white/60' : ''
                            } ${
                              !cup.revealed
                                ? clickable
                                  ? 'bg-red-600 border-white text-white shadow-[0_8px_20px_rgba(239,68,68,0.45)] hover:scale-110 cursor-pointer'
                                  : 'bg-red-700/80 border-white/70 text-white/80 cursor-default'
                                : cup.kind === 'death'
                                  ? 'bg-slate-950 border-red-500 text-red-400 scale-95'
                                  : cup.kind === 'shield'
                                    ? 'bg-sky-500 border-white text-white scale-95'
                                    : 'bg-emerald-500 border-white text-white scale-95'
                            }`}
                          >
                            {!cup.revealed ? (
                              <>
                                <span className="text-[11px] font-black">{cup.multiplier}</span>
                                <span className="text-[9px] uppercase tracking-wider opacity-85">Cup {cup.id + 1}</span>
                              </>
                            ) : cup.kind === 'death' ? (
                              <Skull className="w-6 h-6" />
                            ) : cup.kind === 'shield' ? (
                              <Shield className="w-6 h-6" />
                            ) : (
                              <CheckCircle2 className="w-6 h-6" />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  ))}
                </div>

                {stage === 'settled' && (
                  <div className="bg-white rounded-2xl p-5 text-[#111827] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2d4363]">
                        <ShieldCheck className="w-4 h-4" />
                        Match Settled · sui::random
                      </div>
                      <div className="text-lg font-extrabold mt-0.5">
                        {winner === 'me'
                          ? `You won $${netWin.toFixed(2)} USDC!`
                          : `tunde.betts.sui won $${netWin.toFixed(2)} USDC`}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748b] mt-0.5">
                        Commit: {committedHash} · Tx: {txDigest}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void startMatch()}
                      className="btn-wallet px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Instant Rematch
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Live Throw Feed */}
            {feed.length > 0 && (
              <div className="border border-[#e2e8f0] rounded-2xl p-4 bg-[#f8fafc] space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">Match Timeline</div>
                {feed.slice(0, 5).map((line, i) => (
                  <div key={i} className="text-xs text-[#334155] font-medium">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Live SSE Room Chat (4 cols) */}
          <div className="lg:col-span-4">
            <GameRoomChat roomCode={roomCode} gameName="Yeti Pong" />
          </div>
        </div>
      </main>

      <FairnessVerifierModal
        open={verifierOpen}
        onClose={() => setVerifierOpen(false)}
        gameName="Yeti Pong"
        seedPayload={seedPayload}
        committedHash={committedHash}
        outcomeSummary={winner ? (winner === 'me' ? 'You Won' : 'Opponent Won') : 'In Progress'}
      />
    </div>
  )
}
