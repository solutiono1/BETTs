import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Dices, Lock, ShieldCheck } from 'lucide-react'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { randomTxDigest, sha256Hex } from '../lib/walrus'

interface DicePlayer {
  handle: string
  pick: number
  commitHash: string
}

export function PocketDicePage() {
  const { user, openAuthModal } = useBetts()
  const [buyIn, setBuyIn] = useState(5)
  const [myPick, setMyPick] = useState<number>(7)
  const [rolling, setRolling] = useState(false)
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
    if (!user.connected) {
      openAuthModal('signup')
      return
    }
    setRolling(true)
    setResult(null)

    const salt = Math.random().toString(36).slice(2)
    const myHash = (await sha256Hex(`${user.handle}:${myPick}:${salt}`)).slice(0, 14)

    // Simulated friend table opponents with committed hidden picks
    const p2Pick = [5, 6, 7, 8, 9][Math.floor(Math.random() * 5)]
    const p3Pick = [4, 6, 8, 9, 10][Math.floor(Math.random() * 5)]
    const players: DicePlayer[] = [
      { handle: user.handle, pick: myPick, commitHash: `0x${myHash}` },
      { handle: 'tunde.betts.sui', pick: p2Pick, commitHash: `0x${(await sha256Hex(`t:${p2Pick}:${salt}`)).slice(0, 14)}` },
      { handle: 'kemi.betts.sui', pick: p3Pick, commitHash: `0x${(await sha256Hex(`k:${p3Pick}:${salt}`)).slice(0, 14)}` },
    ]

    setTimeout(() => {
      const die1 = Math.floor(Math.random() * 6) + 1
      const die2 = Math.floor(Math.random() * 6) + 1
      const sum = die1 + die2

      // Exact match splits pot; otherwise closest pick(s) win (0% fee)
      const diffs = players.map((p) => ({ handle: p.handle, diff: Math.abs(p.pick - sum) }))
      const minDiff = Math.min(...diffs.map((d) => d.diff))
      const winners = diffs.filter((d) => d.diff === minDiff).map((d) => d.handle)
      const totalPot = buyIn * players.length
      const payoutEach = Math.round((totalPot / winners.length) * 100) / 100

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
    }, 650)
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-8 pt-8 pb-20 space-y-6">
        <Link
          to="/arena"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748b] hover:text-[#111827]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to PvP Games
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2d4363]">
              BETTs Original · 0% Fee · Sui Native Randomness
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] mt-1">
              Pocket Dice (PvP Table)
            </h1>
            <p className="text-xs sm:text-sm text-[#64748b] mt-1">
              Everyone locks the same stake and secretly picks a two-dice sum (2–12). Closest or exact match splits 100% of the pot.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 self-start">
            <Lock className="w-3.5 h-3.5" />
            Hidden Commit-Reveal
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="md:col-span-5 betts-card p-6 space-y-5">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-2">
                Equal Buy-In (Testnet USDC)
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[1, 5, 10, 25].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setBuyIn(amt)}
                    className={`py-2 text-xs font-semibold border transition cursor-pointer ${
                      buyIn === amt
                        ? 'bg-[#2d4363] text-white border-[#2d4363]'
                        : 'border-[#e2e8f0] text-[#475569] hover:border-[#111827]'
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-2">
                Secret Pick (Two-Dice Sum: 2 – 12)
              </div>
              <div className="grid grid-cols-6 gap-2">
                {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setMyPick(num)}
                    className={`py-2.5 text-xs font-bold border transition cursor-pointer ${
                      myPick === num
                        ? 'bg-[#111827] text-white border-[#111827]'
                        : 'bg-[#f8fafc] border-[#e2e8f0] text-[#111827] hover:border-[#2d4363]'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#f8fafc] border border-[#e8edf3] p-3 text-xs space-y-1">
              <div className="flex justify-between font-semibold text-[#111827]">
                <span>3-Player Table Pot</span>
                <span className="text-[#2d4363]">${(buyIn * 3).toFixed(2)} USDC</span>
              </div>
              <div className="flex justify-between text-[11px] text-[#64748b]">
                <span>Platform Rake</span>
                <span className="text-emerald-700 font-semibold">0.0% ($0.00)</span>
              </div>
            </div>

            <button
              type="button"
              disabled={rolling}
              onClick={handlePlayRound}
              className="w-full btn-wallet py-3.5 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Dices className="w-4 h-4" />
              {rolling ? 'Rolling via sui::random...' : `Lock $${buyIn} & Reveal Table`}
            </button>
          </div>

          {/* Table & Result */}
          <div className="md:col-span-7 betts-card p-6 flex flex-col justify-between space-y-5">
            {!result ? (
              <div className="my-auto text-center py-12 space-y-3">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#f1f5f9] flex items-center justify-center text-3xl">
                  🎲
                </div>
                <h2 className="text-base font-bold text-[#111827]">
                  Ready to roll against tunde.betts.sui & kemi.betts.sui
                </h2>
                <p className="text-xs text-[#64748b] max-w-sm mx-auto">
                  Your pick (<strong>{myPick}</strong>) is hashed before lock so no opponent can copy it. Once locked, <code>sui::random</code> rolls two dice and pays winners automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-gradient-to-br from-[#1d4ed8] to-[#2d4363] text-white p-5 rounded-xl flex items-center justify-between">
                  <div>
                    <div className="text-[11px] uppercase tracking-widest text-blue-200 font-semibold">
                      sui::random Roll Result
                    </div>
                    <div className="text-3xl font-bold mt-1">
                      {result.die1} + {result.die2} = {result.sum}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-blue-200">Winner Payout</div>
                    <div className="text-xl font-bold text-emerald-300">
                      ${result.payoutEach.toFixed(2)} USDC
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {result.players.map((p) => {
                    const won = result.winners.includes(p.handle)
                    return (
                      <div
                        key={p.handle}
                        className={`flex items-center justify-between p-3 border text-xs ${
                          won
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-[#f8fafc] border-[#e8edf3]'
                        }`}
                      >
                        <div>
                          <span className="font-bold text-[#111827]">{p.handle}</span>
                          <span className="block font-mono text-[10px] text-[#64748b]">
                            Commit: {p.commitHash}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#111827]">Picked {p.pick}</span>
                          {won && (
                            <span className="inline-flex items-center gap-1 text-emerald-800 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> WON
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="bg-[#f8fafc] border border-[#e8edf3] p-3 text-[11px] font-mono text-[#475569] flex items-center gap-2 truncate">
                  <ShieldCheck className="w-4 h-4 text-[#2d4363] shrink-0" />
                  <span className="truncate">Randomness Tx: {result.suiRandomTx}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
