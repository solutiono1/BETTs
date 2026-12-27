import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Flame, RefreshCw, Shield, ShieldCheck, Skull, Timer } from 'lucide-react'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { randomTxDigest } from '../lib/walrus'

type CupKind = 'safe' | 'death' | 'shield'

interface CupSlot {
  id: number
  kind: CupKind
  revealed: boolean
  shotBy?: 'me' | 'opp'
}

const STREAK_PTS = [100, 150, 250, 400]
const TARGET_SCORE = 900

function buildRack(): CupSlot[] {
  const kinds: CupKind[] = ['death', 'death', 'death', 'shield', 'safe', 'safe', 'safe', 'safe', 'safe', 'safe']
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[kinds[i], kinds[j]] = [kinds[j], kinds[i]]
  }
  return kinds.map((kind, id) => ({ id, kind, revealed: false }))
}

export function YetiPongPage() {
  const { user, openAuthModal } = useBetts()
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
  const [feed, setFeed] = useState<string[]>([])
  const [winner, setWinner] = useState<'me' | 'opp' | null>(null)
  const [txDigest, setTxDigest] = useState('')

  const totalPot = buyIn * 2
  const rakeUsdc = Math.round(totalPot * 0.01 * 100) / 100
  const netWin = Math.round((totalPot - rakeUsdc) * 100) / 100

  const startMatch = () => {
    if (!user.connected) {
      openAuthModal('signup')
      return
    }
    setCups(buildRack())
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
    setFeed([`Locked $${buyIn.toFixed(2)} each vs tunde.betts.sui · sui::random racked 3 Death Cups + 1 Shield Cup.`])
    setStage('live')
  }

  const settle = (winSide: 'me' | 'opp', reason: string) => {
    setWinner(winSide)
    setStage('settled')
    setTxDigest(randomTxDigest())
    setFeed((prev) => [reason, ...prev])
  }

  const executeShot = (cupId: number, shooter: 'me' | 'opp') => {
    const target = cups.find((c) => c.id === cupId)
    if (!target || target.revealed || stage !== 'live') return

    const updated = cups.map((c) => (c.id === cupId ? { ...c, revealed: true, shotBy: shooter } : c))
    setCups(updated)

    let nextMyScore = myScore
    let nextOppScore = oppScore
    let logLine = ''
    const who = shooter === 'me' ? user.handle : 'tunde.betts.sui'

    if (target.kind === 'death') {
      if (shooter === 'me') {
        if (myShield) {
          setMyShield(false)
          logLine = `${who} hit a DEATH CUP — Shield absorbed it!`
        } else {
          setMyStreak(0)
          nextMyScore = Math.floor((myScore * 65) / 100)
          setMyScore(nextMyScore)
          logLine = `${who} sank a DEATH CUP! Streak reset & -35% points.`
        }
      } else {
        if (oppShield) {
          setOppShield(false)
          logLine = `${who} hit a DEATH CUP — Shield absorbed it!`
        } else {
          setOppStreak(0)
          nextOppScore = Math.floor((oppScore * 65) / 100)
          setOppScore(nextOppScore)
          logLine = `${who} sank a DEATH CUP! Streak reset & -35% points.`
        }
      }
    } else {
      const nextStreak = shooter === 'me' ? myStreak + 1 : oppStreak + 1
      const pts = STREAK_PTS[Math.min(nextStreak - 1, STREAK_PTS.length - 1)]
      if (shooter === 'me') {
        if (target.kind === 'shield') setMyShield(true)
        setMyStreak(nextStreak)
        nextMyScore = myScore + pts
        setMyScore(nextMyScore)
      } else {
        if (target.kind === 'shield') setOppShield(true)
        setOppStreak(nextStreak)
        nextOppScore = oppScore + pts
        setOppScore(nextOppScore)
      }
      logLine =
        target.kind === 'shield'
          ? `${who} sank SHIELD CUP! +${pts} pts + Death Cup Shield active.`
          : `${who} sank a clean cup! +${pts} pts (${nextStreak}x streak).`
    }

    setFeed((prev) => [logLine, ...prev])

    const remainingSafe = updated.filter((c) => !c.revealed && c.kind !== 'death').length
    if (nextMyScore >= TARGET_SCORE) {
      settle('me', `${user.handle} hit ${TARGET_SCORE}+ pts and took $${netWin.toFixed(2)} USDC!`)
    } else if (nextOppScore >= TARGET_SCORE) {
      settle('opp', `tunde.betts.sui hit ${TARGET_SCORE}+ pts and took $${netWin.toFixed(2)} USDC.`)
    } else if (remainingSafe === 0) {
      const w = nextMyScore >= nextOppScore ? 'me' : 'opp'
      settle(w, `All safe cups cleared! ${w === 'me' ? user.handle : 'tunde.betts.sui'} wins on score.`)
    } else {
      setTurn(shooter === 'me' ? 'opp' : 'me')
      setClockSec(10)
    }
  }

  // Opponent turn auto-shot
  useEffect(() => {
    if (stage !== 'live' || turn !== 'opp') return
    const t = setTimeout(() => {
      const openCups = cups.filter((c) => !c.revealed)
      if (openCups.length > 0) {
        const pick = openCups[Math.floor(Math.random() * openCups.length)]
        executeShot(pick.id, 'opp')
      }
    }, 900)
    return () => clearTimeout(t)
  }, [stage, turn, cups])

  // 10s turn clock
  useEffect(() => {
    if (stage !== 'live') return
    const iv = setInterval(() => {
      setClockSec((s) => {
        if (s <= 1) {
          const openCups = cups.filter((c) => !c.revealed)
          if (openCups.length > 0) {
            executeShot(openCups[0].id, turn)
          }
          return 10
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(iv)
  }, [stage, turn, cups])

  // Pyramid rows: 4 - 3 - 2 - 1 (classic 10-cup Beer Pong rack)
  const rows = [
    cups.slice(0, 4),
    cups.slice(4, 7),
    cups.slice(7, 9),
    cups.slice(9, 10),
  ]

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-8 pt-8 pb-20 space-y-6">
        <Link
          to="/arena"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748b] hover:text-[#111827]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to PvP Games
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2d4363]">
              BETTs Original · 1v1 PvP Beer Pong · sui::random
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] mt-1">
              Yeti Pong
            </h1>
            <p className="text-xs sm:text-sm text-[#64748b] mt-1">
              10-cup shared rack hiding 3 Death Cups + 1 Shield Cup. First to {TARGET_SCORE} pts takes the pot.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 bg-[#f1f5f9] text-[#2d4363] border border-[#e2e8f0] self-start">
            <Timer className="w-3.5 h-3.5" />
            10s Turn Clock · 1% Rake
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Controls / Scoreboard */}
          <div className="lg:col-span-4 space-y-4">
            <div className="betts-card p-5 space-y-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                Equal Buy-In (Testnet USDC)
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[1, 5, 10, 25].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={stage === 'live'}
                    onClick={() => setBuyIn(amt)}
                    className={`py-2 text-xs font-bold border transition cursor-pointer disabled:opacity-50 ${
                      buyIn === amt
                        ? 'bg-[#2d4363] text-white border-[#2d4363]'
                        : 'border-[#e2e8f0] text-[#475569]'
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>

              <div className="bg-[#f8fafc] border border-[#e8edf3] p-3 text-xs space-y-1">
                <div className="flex justify-between font-semibold text-[#111827]">
                  <span>Risk ${buyIn.toFixed(2)}</span>
                  <span className="text-[#2d4363]">Win ${netWin.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-[#64748b]">
                  <span>Pot ${totalPot.toFixed(2)}</span>
                  <span>Fee ${rakeUsdc.toFixed(2)} (1%)</span>
                </div>
              </div>

              {stage !== 'live' && (
                <button
                  type="button"
                  onClick={startMatch}
                  className="w-full btn-wallet py-3 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {stage === 'settled' ? <RefreshCw className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
                  {stage === 'settled' ? 'Rematch ($' + buyIn + ' Each)' : 'Lock $' + buyIn + ' & Rack Cups'}
                </button>
              )}
            </div>

            {/* Live Match Feed */}
            <div className="betts-card p-5 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                Shot Feed
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto text-xs text-[#334155]">
                {feed.length === 0 ? (
                  <p className="text-[#94a3b8]">Lock your stake to deal a fresh 10-cup rack.</p>
                ) : (
                  feed.map((line, idx) => (
                    <div key={idx} className="bg-[#f8fafc] border border-[#edf1f6] px-3 py-2">
                      {line}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Interactive 10-Cup Pong Table */}
          <div className="lg:col-span-8 betts-card p-6 flex flex-col justify-between space-y-6">
            {/* Score Header */}
            <div className="grid grid-cols-2 gap-4">
              <div
                className={`p-4 rounded-xl border transition ${
                  stage === 'live' && turn === 'me'
                    ? 'border-[#2d4363] bg-[#eff6ff]'
                    : 'border-[#e8edf3] bg-[#f8fafc]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#111827]">
                  <span className="truncate">{user.connected ? user.handle : 'You'}</span>
                  {myShield && <Shield className="w-4 h-4 text-sky-600" />}
                </div>
                <div className="text-2xl font-bold text-[#2d4363] mt-1">
                  {myScore} <span className="text-xs font-medium text-[#64748b]">/ {TARGET_SCORE}</span>
                </div>
                <div className="text-[11px] text-[#64748b]">Streak: {myStreak}x</div>
              </div>

              <div
                className={`p-4 rounded-xl border transition ${
                  stage === 'live' && turn === 'opp'
                    ? 'border-[#111827] bg-slate-100'
                    : 'border-[#e8edf3] bg-[#f8fafc]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#111827]">
                  <span>tunde.betts.sui</span>
                  {oppShield && <Shield className="w-4 h-4 text-sky-600" />}
                </div>
                <div className="text-2xl font-bold text-[#111827] mt-1">
                  {oppScore} <span className="text-xs font-medium text-[#64748b]">/ {TARGET_SCORE}</span>
                </div>
                <div className="text-[11px] text-[#64748b]">Streak: {oppStreak}x</div>
              </div>
            </div>

            {/* Cup Rack */}
            {stage === 'lobby' ? (
              <div className="py-12 text-center space-y-3">
                <div className="text-sm font-bold text-[#111827]">
                  Ready to shoot? 6 Safe · 1 Shield · 3 Death Cups
                </div>
                <p className="text-xs text-[#64748b] max-w-md mx-auto">
                  Tap cups on your turn to stack combo points (100 → 150 → 250 → 400). Dodge Death Cups or grab the Shield Cup!
                </p>
              </div>
            ) : (
              <div className="rounded-2xl bg-gradient-to-b from-[#0f1c30] to-[#1e3a5f] p-6 sm:p-8 space-y-4 text-white">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-blue-200">
                    {stage === 'settled'
                      ? winner === 'me'
                        ? 'VICTORY — POT PAID ON SUI'
                        : 'MATCH SETTLED'
                      : turn === 'me'
                        ? 'YOUR SHOT — Pick a cup!'
                        : 'Opponent shooting...'}
                  </span>
                  {stage === 'live' && (
                    <span className="font-mono font-bold bg-white/15 px-2.5 py-1 rounded-lg">
                      00:{String(clockSec).padStart(2, '0')}
                    </span>
                  )}
                </div>

                {/* 4-3-2-1 Beer Pong Pyramid */}
                <div className="flex flex-col items-center gap-3.5 py-2">
                  {rows.map((row, rIdx) => (
                    <div key={rIdx} className="flex items-center justify-center gap-3 sm:gap-5">
                      {row.map((cup) => {
                        const canClick = stage === 'live' && turn === 'me' && !cup.revealed
                        return (
                          <button
                            key={cup.id}
                            type="button"
                            disabled={!canClick}
                            onClick={() => executeShot(cup.id, 'me')}
                            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-[3px] flex flex-col items-center justify-center font-bold text-xs transition-all ${
                              !cup.revealed
                                ? 'bg-[#ef4444] border-white shadow-[0_6px_0_#991b1b] hover:scale-108 active:translate-y-0.5 cursor-pointer disabled:cursor-default'
                                : cup.kind === 'death'
                                  ? 'bg-[#111827] border-red-500 text-red-400'
                                  : cup.kind === 'shield'
                                    ? 'bg-sky-500 border-white text-white'
                                    : 'bg-emerald-500/90 border-white text-white'
                            }`}
                          >
                            {!cup.revealed ? (
                              <span className="w-7 h-7 rounded-full bg-white/20 border border-white/40" />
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
              </div>
            )}

            {/* Settlement Receipt Bar */}
            {stage === 'settled' && txDigest && (
              <div className="bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-emerald-900">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {winner === 'me' ? `You won $${netWin.toFixed(2)} USDC!` : `tunde.betts.sui won $${netWin.toFixed(2)} USDC.`}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-emerald-800 truncate">
                  sui::random Tx: {txDigest}
                </span>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
