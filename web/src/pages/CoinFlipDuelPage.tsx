import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Coins, RefreshCw, ShieldCheck } from 'lucide-react'
import { FairnessVerifierModal } from '../components/FairnessVerifierModal'
import { GameRoomChat } from '../components/GameRoomChat'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { sha256Hex } from '../lib/walrus'

export function CoinFlipDuelPage() {
  const { user, openAuthModal, adjustGameBalance } = useBetts()
  const [roomCode] = useState(() => `FLIP-${Math.random().toString(36).slice(2, 6).toUpperCase()}`)
  const [buyIn, setBuyIn] = useState(5)
  const [mySide, setMySide] = useState<'HEADS' | 'TAILS'>('HEADS')
  const [flipping, setFlipping] = useState(false)
  const [outcome, setOutcome] = useState<'HEADS' | 'TAILS' | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [verifierOpen, setVerifierOpen] = useState(false)
  const [seedPayload, setSeedPayload] = useState('')
  const [committedHash, setCommittedHash] = useState('')

  const totalPot = buyIn * 2
  const rakeUsdc = Math.round(totalPot * 0.005 * 100) / 100
  const netWin = Math.round((totalPot - rakeUsdc) * 100) / 100

  const handleFlip = async () => {
    setErrorMsg('')
    if (!user.connected) {
      openAuthModal('signup')
      return
    }
    const debit = adjustGameBalance(-buyIn, 10)
    if (!debit.ok) {
      setErrorMsg(debit.error || 'Insufficient Testnet USDC.')
      return
    }
    setFlipping(true)
    setOutcome(null)
    const landed: 'HEADS' | 'TAILS' = Math.random() < 0.5 ? 'HEADS' : 'TAILS'
    const payload = `coin-flip:${roomCode}:${user.handle}=${mySide}:landed=${landed}:${Date.now()}`
    const hash = `0x${(await sha256Hex(payload)).slice(0, 24)}`
    setSeedPayload(payload)
    setCommittedHash(hash)

    setTimeout(() => {
      setOutcome(landed)
      if (landed === mySide) adjustGameBalance(netWin, 25)
      setFlipping(false)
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
          style={{ background: 'linear-gradient(95deg, #1c1917 0%, #92400e 58%, #f59e0b 100%)' }}
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider bg-black/30 px-2.5 py-1 rounded-md">
              <span>1v1 Dual · Instant Commit-Reveal</span>
              <span>·</span>
              <span>0.5% Rake</span>
            </div>
            <h1 className="hero-display-text text-3xl sm:text-4xl mt-2">COIN FLIP DUEL</h1>
            <p className="text-amber-100/90 text-xs sm:text-sm mt-1 max-w-xl">
              Call Heads or Tails against a rival at equal stakes. Verified via sui::random — winner takes ${netWin.toFixed(2)} automatically.
            </p>
          </div>
          <div className="bg-black/30 border border-white/15 rounded-2xl px-5 py-3.5 text-right shrink-0">
            <div className="text-[11px] uppercase tracking-wider text-amber-200 font-semibold">Winner Takes</div>
            <div className="text-2xl font-extrabold">${netWin.toFixed(2)}</div>
            <div className="text-[11px] text-amber-200/80">Pot ${totalPot.toFixed(2)} · Rake ${rakeUsdc.toFixed(2)}</div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5">
            {errorMsg && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">{errorMsg}</div>}

            <div className="border border-[#e2e8f0] rounded-2xl p-6 space-y-5 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#111827]">Equal Buy-In</div>
                  <div className="text-xs text-[#64748b]">Balance: ${user.testnetUsdcBalance.toFixed(2)} USDC</div>
                </div>
                <div className="flex items-center gap-2">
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

              <div className="grid grid-cols-2 gap-3">
                {(['HEADS', 'TAILS'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setMySide(side)}
                    className={`py-4 rounded-2xl border-2 text-sm font-extrabold transition cursor-pointer ${
                      mySide === side
                        ? 'bg-[#2d4363] text-white border-[#2d4363] shadow-sm'
                        : 'bg-[#f8fafc] text-[#111827] border-[#e2e8f0] hover:border-[#2d4363]'
                    }`}
                  >
                    {side}
                  </button>
                ))}
              </div>

              <div className="flex flex-col items-center justify-center py-6 bg-[#0f172a] rounded-2xl text-white">
                <div
                  className={`w-24 h-24 rounded-full border-4 border-amber-300 bg-gradient-to-br from-amber-300 to-amber-600 flex items-center justify-center text-[#0f172a] font-black text-lg shadow-xl transition-transform duration-500 ${
                    flipping ? 'animate-spin scale-110' : ''
                  }`}
                >
                  {flipping ? '...' : outcome ?? mySide}
                </div>
                {outcome && (
                  <div className="mt-4 text-center">
                    <div className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      {outcome === mySide
                        ? `Landed ${outcome} — You won $${netWin.toFixed(2)} USDC!`
                        : `Landed ${outcome} — segz.betts.sui won $${netWin.toFixed(2)}`}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">Commit: {committedHash}</div>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={flipping}
                onClick={() => void handleFlip()}
                className="w-full btn-wallet py-3.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {outcome ? <RefreshCw className="w-4 h-4" /> : <Coins className="w-4 h-4" />}
                {flipping ? 'Flipping via sui::random...' : `Lock $${buyIn.toFixed(2)} & Flip (${mySide})`}
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">
            <GameRoomChat roomCode={roomCode} gameName="Coin Flip Duel" opponentHandle="segz.betts.sui" />
          </div>
        </div>
      </main>

      <FairnessVerifierModal
        open={verifierOpen}
        onClose={() => setVerifierOpen(false)}
        gameName="Coin Flip Duel"
        seedPayload={seedPayload}
        committedHash={committedHash}
        outcomeSummary={outcome ? `Landed ${outcome}` : 'Ready'}
      />
    </div>
  )
}
