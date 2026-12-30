import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, RefreshCw, Rocket, ShieldCheck } from 'lucide-react'
import { FairnessVerifierModal } from '../components/FairnessVerifierModal'
import { GameRoomChat } from '../components/GameRoomChat'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { sha256Hex } from '../lib/walrus'

export function DualCrashPage() {
  const { user, openAuthModal, adjustGameBalance } = useBetts()
  const [roomCode] = useState(() => `CRSH-${Math.random().toString(36).slice(2, 6).toUpperCase()}`)
  const [buyIn, setBuyIn] = useState(5)
  const [myTarget, setMyTarget] = useState(2.2)
  const [stage, setStage] = useState<'lobby' | 'flying' | 'settled'>('lobby')
  const [currentMult, setCurrentMult] = useState(1.0)
  const [crashPoint, setCrashPoint] = useState(0)
  const [oppTarget, setOppTarget] = useState(0)
  const [resultMsg, setResultMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [verifierOpen, setVerifierOpen] = useState(false)
  const [seedPayload, setSeedPayload] = useState('')
  const [committedHash, setCommittedHash] = useState('')

  const totalPot = buyIn * 2
  const rakeUsdc = Math.round(totalPot * 0.01 * 100) / 100
  const netWin = Math.round((totalPot - rakeUsdc) * 100) / 100

  const launchDuel = async () => {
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
    const crash = Math.round((1.2 + Math.random() * 4.8) * 100) / 100
    const opp = Math.round((1.3 + Math.random() * 3.2) * 100) / 100
    const payload = `dual-crash:${roomCode}:crash=${crash}:my=${myTarget}:opp=${opp}:${Date.now()}`
    const hash = `0x${(await sha256Hex(payload)).slice(0, 24)}`
    setSeedPayload(payload)
    setCommittedHash(hash)
    setCrashPoint(crash)
    setOppTarget(opp)
    setCurrentMult(1.0)
    setResultMsg('')
    setStage('flying')
  }

  useEffect(() => {
    if (stage !== 'flying') return
    const interval = setInterval(() => {
      setCurrentMult((prev) => {
        const next = Math.round((prev + 0.08) * 100) / 100
        return next >= crashPoint ? crashPoint : next
      })
    }, 55)
    return () => clearInterval(interval)
  }, [stage, crashPoint])

  // Pure settlement effect outside state updater (Closes FE-06 StrictMode double-credit)
  useEffect(() => {
    if (stage !== 'flying' || crashPoint <= 0 || currentMult < crashPoint) return
    const meSafe = myTarget <= crashPoint
    const oppSafe = oppTarget <= crashPoint
    if (!meSafe && !oppSafe) {
      adjustGameBalance(buyIn, 5)
      setResultMsg(`Both busted at ${crashPoint.toFixed(2)}x! 100% stake refunded — instant replay.`)
    } else if (meSafe && (!oppSafe || myTarget > oppTarget)) {
      adjustGameBalance(netWin, 35)
      setResultMsg(`You held longer (${myTarget.toFixed(2)}x vs ${oppTarget.toFixed(2)}x) before ${crashPoint.toFixed(2)}x crash — You won $${netWin.toFixed(2)}!`)
    } else if (meSafe && oppSafe && myTarget === oppTarget) {
      adjustGameBalance(buyIn, 10)
      setResultMsg(`Exact tie at ${myTarget.toFixed(2)}x! Pot split 50/50.`)
    } else {
      setResultMsg(`dami.betts.sui won $${netWin.toFixed(2)} (cashed ${oppTarget.toFixed(2)}x before ${crashPoint.toFixed(2)}x crash).`)
    }
    setStage('settled')
  }, [stage, currentMult, crashPoint, myTarget, oppTarget, buyIn, netWin])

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
          style={{ background: 'linear-gradient(95deg, #171429 0%, #7c2d12 58%, #ea580c 100%)' }}
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider bg-black/30 px-2.5 py-1 rounded-md">
              <span>1v1 Dual · Hidden Cashout</span>
              <span>·</span>
              <span>1% Rake</span>
            </div>
            <h1 className="hero-display-text text-3xl sm:text-4xl mt-2">DUAL CRASH</h1>
            <p className="text-orange-100/90 text-xs sm:text-sm mt-1 max-w-xl">
              Lock your hidden auto-cashout target. Later cashout before the crash wins the entire pot. If both bust, 100% is refunded for instant replay.
            </p>
          </div>
          <div className="bg-black/30 border border-white/15 rounded-2xl px-5 py-3.5 text-right shrink-0">
            <div className="text-[11px] uppercase tracking-wider text-orange-200 font-semibold">Winner Takes</div>
            <div className="text-2xl font-extrabold">${netWin.toFixed(2)}</div>
            <div className="text-[11px] text-orange-200/80">Pot ${totalPot.toFixed(2)} · Rake ${rakeUsdc.toFixed(2)}</div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5">
            {errorMsg && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">{errorMsg}</div>}

            <div className="rounded-2xl p-6 bg-[#0f172a] text-white space-y-4 border border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Hidden Cashout Commit: <strong className="text-white">{myTarget.toFixed(2)}x</strong></span>
                <span>{stage === 'settled' ? `Opponent: ${oppTarget.toFixed(2)}x` : 'Opponent: Hidden (Seal)'}</span>
              </div>
              <div className="py-8 text-center">
                <div className={`hero-display-text text-5xl sm:text-6xl ${stage === 'settled' ? 'text-orange-400' : 'text-emerald-400'}`}>
                  {currentMult.toFixed(2)}x
                </div>
                <div className="text-xs text-slate-400 mt-2">
                  {stage === 'flying' ? 'Rocket climbing...' : stage === 'settled' ? `Crashed at ${crashPoint.toFixed(2)}x` : 'Set your hidden cashout & launch'}
                </div>
              </div>
              {resultMsg && (
                <div className="bg-white text-[#111827] rounded-xl p-4 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                  <span>{resultMsg}</span>
                  <span className="font-mono text-[10px] text-[#64748b]">{committedHash}</span>
                </div>
              )}
            </div>

            <div className="border border-[#e2e8f0] rounded-2xl p-6 space-y-4 bg-white">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1.5">Buy-In (Balance: ${user.testnetUsdcBalance.toFixed(2)})</label>
                  <div className="flex gap-2">
                    {[2, 5, 10, 25].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={stage === 'flying'}
                        onClick={() => setBuyIn(amt)}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-50 ${
                          buyIn === amt ? 'bg-[#2d4363] text-white border-[#2d4363]' : 'bg-[#f8fafc] text-[#334155] border-[#e2e8f0]'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1.5">Hidden Cashout Target: {myTarget.toFixed(2)}x</label>
                  <input
                    type="range"
                    min="1.2"
                    max="5.0"
                    step="0.1"
                    disabled={stage === 'flying'}
                    value={myTarget}
                    onChange={(e) => setMyTarget(Number(e.target.value))}
                    className="w-full accent-[#2d4363] disabled:opacity-50"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={stage === 'flying'}
                onClick={() => void launchDuel()}
                className="w-full btn-wallet py-3.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {stage === 'settled' ? <RefreshCw className="w-4 h-4" /> : <Rocket className="w-4 h-4" />}
                {stage === 'flying' ? 'In Flight...' : `Lock $${buyIn.toFixed(2)} & Launch Dual Crash`}
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">
            <GameRoomChat roomCode={roomCode} gameName="Dual Crash" opponentHandle="dami.betts.sui" />
          </div>
        </div>
      </main>

      <FairnessVerifierModal
        open={verifierOpen}
        onClose={() => setVerifierOpen(false)}
        gameName="Dual Crash"
        seedPayload={seedPayload}
        committedHash={committedHash}
        outcomeSummary={crashPoint ? `Crash ${crashPoint.toFixed(2)}x` : 'Ready'}
      />
    </div>
  )
}
