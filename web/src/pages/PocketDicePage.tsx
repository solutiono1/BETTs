import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Dices, Lock, ShieldCheck } from 'lucide-react'
import { FairnessVerifierModal } from '../components/FairnessVerifierModal'
import { GameRoomChat } from '../components/GameRoomChat'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { randomTxDigest, sha256Hex } from '../lib/walrus'

interface DicePlayer {
  handle: string
  pick: number
  commitHash: string
}

export function PocketDicePage() {
  const { user, openAuthModal, adjustGameBalance } = useBetts()
  const [roomCode] = useState(() => `DICE-${Math.random().toString(36).slice(2, 6).toUpperCase()}`)
  const [buyIn, setBuyIn] = useState(5)
  const [myPick, setMyPick] = useState<number>(7)
  const [rolling, setRolling] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [verifierOpen, setVerifierOpen] = useState(false)
  const [seedPayload, setSeedPayload] = useState('')
  const [committedHash, setCommittedHash] = useState('')
  const [result, setResult] = useState<{
    die1: number
    die2: number
    sum: number
    players: DicePlayer[]
    winners: string[]
    payoutEach: number
    suiRandomTx: string
  } | null>(null)

  const handlePlayRound = async () => {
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

    setRolling(true)
    setResult(null)

    const salt = Math.random().toString(36).slice(2)
    const p2Pick = [5, 6, 7, 8, 9][Math.floor(Math.random() * 5)]
    const p3Pick = [4, 6, 8, 9, 10][Math.floor(Math.random() * 5)]
    const die1 = Math.floor(Math.random() * 6) + 1
    const die2 = Math.floor(Math.random() * 6) + 1
    const sum = die1 + die2

    const payload = `pocket-dice:${roomCode}:${user.handle}=${myPick},tunde=${p2Pick},kemi=${p3Pick}:roll=${die1}+${die2}:${salt}`
    const fullHash = await sha256Hex(payload)
    setSeedPayload(payload)
    setCommittedHash(`0x${fullHash.slice(0, 24)}`)

    const myHash = (await sha256Hex(`${user.handle}:${myPick}:${salt}`)).slice(0, 14)
    const players: DicePlayer[] = [
      { handle: user.handle, pick: myPick, commitHash: `0x${myHash}` },
      { handle: 'tunde.betts.sui', pick: p2Pick, commitHash: `0x${(await sha256Hex(`t:${p2Pick}:${salt}`)).slice(0, 14)}` },
      { handle: 'kemi.betts.sui', pick: p3Pick, commitHash: `0x${(await sha256Hex(`k:${p3Pick}:${salt}`)).slice(0, 14)}` },
    ]

    setTimeout(() => {
      const diffs = players.map((p) => ({ handle: p.handle, diff: Math.abs(p.pick - sum) }))
      const minDiff = Math.min(...diffs.map((d) => d.diff))
      const winners = diffs.filter((d) => d.diff === minDiff).map((d) => d.handle)
      const totalPot = buyIn * players.length
      const payoutEach = Math.round((totalPot / winners.length) * 100) / 100

      if (winners.includes(user.handle)) {
        adjustGameBalance(payoutEach, 25)
      }

      setResult({
        die1,
        die2,
        sum,
        players,
        winners,
        payoutEach,
        suiRandomTx: randomTxDigest(),
      })
      setRolling(false)
    }, 600)
  }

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

        <section
          className="rounded-[22px] p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
          style={{ background: 'linear-gradient(95deg, #0b1628 0%, #1d4ed8 60%, #38bdf8 100%)' }}
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider bg-black/30 px-2.5 py-1 rounded-md">
              <span>Multiplayer · 2–10 Players</span>
              <span>·</span>
              <span>0% Fee Magnet</span>
            </div>
            <h1 className="hero-display-text text-3xl sm:text-4xl mt-2">POCKET DICE</h1>
            <p className="text-blue-100/90 text-xs sm:text-sm mt-1 max-w-xl">
              Lock equal Testnet USDC, hide your target sum (2–12), and roll two dice via sui::random. Closest pick splits 100% of the pot — zero rake.
            </p>
          </div>
          <div className="bg-black/30 border border-white/15 rounded-2xl px-5 py-3.5 text-right shrink-0">
            <div className="text-[11px] uppercase tracking-wider text-blue-200 font-semibold">Table Pot (3P)</div>
            <div className="text-2xl font-extrabold">${(buyIn * 3).toFixed(2)}</div>
            <div className="text-[11px] text-emerald-300 font-semibold">0.0% Rake · 100% to Winners</div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5">
            {errorMsg && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="border border-[#e2e8f0] rounded-2xl p-6 space-y-5 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#111827]">Buy-In (Equal Stake)</div>
                  <div className="text-xs text-[#64748b]">Balance: ${user.testnetUsdcBalance.toFixed(2)} USDC</div>
                </div>
                <div className="flex items-center gap-2">
                  {[2, 5, 10, 25].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setBuyIn(amt)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        buyIn === amt
                          ? 'bg-[#2d4363] text-white border-[#2d4363]'
                          : 'bg-[#f8fafc] text-[#334155] border-[#e2e8f0]'
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#111827] inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#2d4363]" />
                    Your Hidden Pick (2–12)
                  </span>
                  <span className="text-xs font-bold text-[#2d4363]">Selected: {myPick}</span>
                </div>
                <div className="grid grid-cols-6 sm:grid-cols-11 gap-2">
                  {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMyPick(n)}
                      className={`py-2.5 rounded-xl text-sm font-extrabold border transition cursor-pointer ${
                        myPick === n
                          ? 'bg-[#2d4363] text-white border-[#2d4363] shadow-sm'
                          : 'bg-[#f8fafc] text-[#111827] border-[#e2e8f0] hover:border-[#2d4363]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={rolling}
                onClick={() => void handlePlayRound()}
                className="w-full btn-wallet py-3.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Dices className="w-4 h-4" />
                {rolling ? 'Committing Hash & Rolling sui::random...' : `Lock $${buyIn.toFixed(2)} & Roll Dice (0% Fee)`}
              </button>
            </div>

            {result && (
              <div className="border-2 border-[#2d4363] rounded-2xl p-5 bg-white space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[#0f172a] text-white font-black text-xl flex items-center justify-center">
                      {result.die1}
                    </div>
                    <span className="font-bold text-[#64748b]">+</span>
                    <div className="w-12 h-12 rounded-xl bg-[#0f172a] text-white font-black text-xl flex items-center justify-center">
                      {result.die2}
                    </div>
                    <span className="font-bold text-[#64748b]">=</span>
                    <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-black text-xl">
                      {result.sum}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      {result.winners.includes(user.handle)
                        ? `You won $${result.payoutEach.toFixed(2)}!`
                        : `Winner: ${result.winners.join(', ')}`}
                    </div>
                    <div className="text-[11px] font-mono text-[#64748b]">Commit: {committedHash}</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {result.players.map((p) => {
                    const isWin = result.winners.includes(p.handle)
                    return (
                      <div
                        key={p.handle}
                        className={`p-3 rounded-xl border text-xs ${
                          isWin ? 'bg-emerald-50 border-emerald-300' : 'bg-[#f8fafc] border-[#e2e8f0]'
                        }`}
                      >
                        <div className="font-bold text-[#111827] truncate">{p.handle}</div>
                        <div className="text-[#475569] mt-0.5">
                          Pick: <strong className="text-[#111827]">{p.pick}</strong> (Δ {Math.abs(p.pick - result.sum)})
                        </div>
                        <div className="font-mono text-[10px] text-[#64748b] truncate mt-1">{p.commitHash}</div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-4">
            <GameRoomChat roomCode={roomCode} gameName="Pocket Dice" />
          </div>
        </div>
      </main>

      <FairnessVerifierModal
        open={verifierOpen}
        onClose={() => setVerifierOpen(false)}
        gameName="Pocket Dice"
        seedPayload={seedPayload}
        committedHash={committedHash}
        outcomeSummary={result ? `Sum ${result.sum} (${result.die1}+${result.die2})` : 'No Roll Yet'}
      />
    </div>
  )
}
