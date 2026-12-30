import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Bomb, Flame, Gem, RefreshCw, Shield, ShieldCheck, Timer } from 'lucide-react'
import { FairnessVerifierModal } from '../components/FairnessVerifierModal'
import { GameRoomChat } from '../components/GameRoomChat'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { sha256Hex } from '../lib/walrus'

type TileKind = 'gem' | 'bomb' | 'shield'

interface Tile {
  id: number
  kind: TileKind
  revealed: boolean
  by?: 'me' | 'opp'
}

const TARGET_PTS = 1000

function buildBoard(): Tile[] {
  const kinds: TileKind[] = [
    ...Array<TileKind>(6).fill('bomb'),
    'shield',
    ...Array<TileKind>(18).fill('gem'),
  ]
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[kinds[i], kinds[j]] = [kinds[j], kinds[i]]
  }
  return kinds.map((kind, id) => ({ id, kind, revealed: false }))
}

export function MinesDuelPage() {
  const { user, openAuthModal, adjustGameBalance } = useBetts()
  const [roomCode] = useState(() => `MINE-${Math.random().toString(36).slice(2, 6).toUpperCase()}`)
  const [buyIn, setBuyIn] = useState(5)
  const [stage, setStage] = useState<'lobby' | 'live' | 'settled'>('lobby')
  const [tiles, setTiles] = useState<Tile[]>([])
  const [turn, setTurn] = useState<'me' | 'opp'>('me')
  const [clockSec, setClockSec] = useState(10)
  const [myScore, setMyScore] = useState(0)
  const [oppScore, setOppScore] = useState(0)
  const [myStreak, setMyStreak] = useState(0)
  const [oppStreak, setOppStreak] = useState(0)
  const [myShield, setMyShield] = useState(false)
  const [oppShield, setOppShield] = useState(false)
  const [winner, setWinner] = useState<'me' | 'opp' | null>(null)
  const [reason, setReason] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [verifierOpen, setVerifierOpen] = useState(false)
  const [seedPayload, setSeedPayload] = useState('')
  const [committedHash, setCommittedHash] = useState('')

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
    const board = buildBoard()
    const payload = `mines-duel:${roomCode}:${board.map((t) => t.kind[0]).join('')}:${Date.now()}`
    const hash = `0x${(await sha256Hex(payload)).slice(0, 24)}`
    setSeedPayload(payload)
    setCommittedHash(hash)
    setTiles(board)
    setTurn('me')
    setClockSec(10)
    setMyScore(0)
    setOppScore(0)
    setMyStreak(0)
    setOppStreak(0)
    setMyShield(false)
    setOppShield(false)
    setWinner(null)
    setReason('')
    setStage('live')
  }

  const finish = (winSide: 'me' | 'opp', msg: string) => {
    setWinner(winSide)
    setReason(msg)
    setStage('settled')
    if (winSide === 'me') adjustGameBalance(netWin, 35)
  }

  const pickTile = (id: number, actor: 'me' | 'opp') => {
    const target = tiles.find((t) => t.id === id)
    if (!target || target.revealed || stage !== 'live') return

    const next = tiles.map((t) => (t.id === id ? { ...t, revealed: true, by: actor } : t))
    setTiles(next)

    let nMy = myScore
    let nOpp = oppScore
    let nMyStr = myStreak
    let nOppStr = oppStreak
    let nMySh = myShield
    let nOppSh = oppShield

    if (target.kind === 'gem') {
      const pts = 120 + (actor === 'me' ? nMyStr : nOppStr) * 45
      if (actor === 'me') {
        nMy += pts
        nMyStr += 1
      } else {
        nOpp += pts
        nOppStr += 1
      }
    } else if (target.kind === 'shield') {
      if (actor === 'me') {
        nMy += 150
        nMySh = true
      } else {
        nOpp += 150
        nOppSh = true
      }
    } else {
      const shielded = actor === 'me' ? nMySh : nOppSh
      if (shielded) {
        if (actor === 'me') nMySh = false
        else nOppSh = false
      } else {
        const other: 'me' | 'opp' = actor === 'me' ? 'opp' : 'me'
        finish(
          other,
          `${actor === 'me' ? user.handle : 'kemi.betts.sui'} hit a bomb! ${other === 'me' ? user.handle : 'kemi.betts.sui'} takes $${netWin.toFixed(2)}.`
        )
        return
      }
    }

    setMyScore(nMy)
    setOppScore(nOpp)
    setMyStreak(nMyStr)
    setOppStreak(nOppStr)
    setMyShield(nMySh)
    setOppShield(nOppSh)

    if (nMy >= TARGET_PTS) {
      finish('me', `${user.handle} hit ${nMy} pts and won $${netWin.toFixed(2)} USDC!`)
      return
    }
    if (nOpp >= TARGET_PTS) {
      finish('opp', `kemi.betts.sui hit ${nOpp} pts and won $${netWin.toFixed(2)} USDC.`)
      return
    }

    setTurn(actor === 'me' ? 'opp' : 'me')
    setClockSec(10)
  }

  useEffect(() => {
    if (stage !== 'live') return
    const timer = setInterval(() => {
      setClockSec((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [stage])

  useEffect(() => {
    if (stage !== 'live' || clockSec > 0) return
    const other: 'me' | 'opp' = turn === 'me' ? 'opp' : 'me'
    finish(other, `10s turn timer expired. ${other === 'me' ? user.handle : 'kemi.betts.sui'} wins $${netWin.toFixed(2)}.`)
  }, [stage, clockSec])

  useEffect(() => {
    if (stage !== 'live' || turn !== 'opp') return
    const open = tiles.filter((t) => !t.revealed)
    if (!open.length) return
    const d = setTimeout(() => {
      pickTile(open[Math.floor(Math.random() * open.length)].id, 'opp')
    }, 800)
    return () => clearTimeout(d)
  }, [stage, turn, tiles])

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
          style={{ background: 'linear-gradient(95deg, #0b1320 0%, #164e63 58%, #0ea5e9 100%)' }}
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider bg-black/30 px-2.5 py-1 rounded-md">
              <span>1v1 Dual · Shared 25-Tile Board</span>
              <span>·</span>
              <span>1% Rake</span>
            </div>
            <h1 className="hero-display-text text-3xl sm:text-4xl mt-2">MINES DUEL</h1>
            <p className="text-sky-100/90 text-xs sm:text-sm mt-1 max-w-xl">
              Alternating 10s turns on one shared board (18 gems, 1 shield, 6 bombs). Chain streaks to hit {TARGET_PTS} pts or force your rival onto a bomb.
            </p>
          </div>
          <div className="bg-black/30 border border-white/15 rounded-2xl px-5 py-3.5 text-right shrink-0">
            <div className="text-[11px] uppercase tracking-wider text-sky-200 font-semibold">Winner Takes</div>
            <div className="text-2xl font-extrabold">${netWin.toFixed(2)}</div>
            <div className="text-[11px] text-sky-200/80">Pot ${totalPot.toFixed(2)} · Rake ${rakeUsdc.toFixed(2)}</div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5">
            <div className="grid grid-cols-3 gap-3 items-center bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl p-4">
              <div>
                <div className="text-[11px] font-bold text-[#64748b] truncate">{user.handle}</div>
                <div className="text-2xl font-extrabold text-[#111827]">{myScore}</div>
                <div className="flex items-center gap-2 text-[11px] font-semibold mt-0.5">
                  <span className="inline-flex items-center gap-0.5 text-orange-600"><Flame className="w-3 h-3" /> {myStreak}x</span>
                  {myShield && <span className="inline-flex items-center gap-0.5 text-sky-600"><Shield className="w-3 h-3" /> Shield</span>}
                </div>
              </div>
              <div className="text-center">
                <div className="inline-flex items-center gap-1 text-xs font-bold bg-white border border-[#e2e8f0] px-3 py-1.5 rounded-full">
                  <Timer className="w-3.5 h-3.5 text-sky-600" />
                  {stage === 'live' ? `${clockSec}s` : stage === 'settled' ? 'DONE' : 'READY'}
                </div>
                <div className="text-[11px] text-[#64748b] mt-1 font-semibold">
                  {stage === 'live' ? (turn === 'me' ? 'Your turn' : 'Opponent turn') : `Target ${TARGET_PTS}`}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-bold text-[#64748b] truncate">kemi.betts.sui</div>
                <div className="text-2xl font-extrabold text-[#111827]">{oppScore}</div>
                <div className="flex items-center justify-end gap-2 text-[11px] font-semibold mt-0.5">
                  <span className="inline-flex items-center gap-0.5 text-orange-600"><Flame className="w-3 h-3" /> {oppStreak}x</span>
                  {oppShield && <span className="inline-flex items-center gap-0.5 text-sky-600"><Shield className="w-3 h-3" /> Shield</span>}
                </div>
              </div>
            </div>

            {errorMsg && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">{errorMsg}</div>}

            {stage === 'lobby' ? (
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
                          buyIn === amt ? 'bg-[#2d4363] text-white border-[#2d4363]' : 'bg-[#f8fafc] text-[#334155] border-[#e2e8f0]'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                </div>
                <button type="button" onClick={() => void startMatch()} className="w-full btn-wallet py-3.5 rounded-xl text-sm font-bold cursor-pointer">
                  Lock ${buyIn.toFixed(2)} &amp; Start Mines Duel
                </button>
              </div>
            ) : (
              <div className="rounded-2xl p-5 sm:p-6 bg-[#0f172a] border border-slate-800 space-y-5">
                <div className="grid grid-cols-5 gap-2.5 max-w-md mx-auto">
                  {tiles.map((t) => {
                    const clickable = stage === 'live' && turn === 'me' && !t.revealed
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!clickable}
                        onClick={() => pickTile(t.id, 'me')}
                        className={`aspect-square rounded-xl border-2 flex items-center justify-center transition ${
                          !t.revealed
                            ? clickable
                              ? 'bg-slate-800 border-slate-600 hover:border-sky-400 hover:bg-slate-700 cursor-pointer'
                              : 'bg-slate-800/80 border-slate-700 cursor-default'
                            : t.kind === 'bomb'
                              ? 'bg-red-600 border-red-300 text-white'
                              : t.kind === 'shield'
                                ? 'bg-sky-500 border-white text-white'
                                : 'bg-emerald-500 border-emerald-200 text-white'
                        }`}
                      >
                        {!t.revealed ? (
                          <span className="w-2.5 h-2.5 rounded-full bg-slate-600" />
                        ) : t.kind === 'bomb' ? (
                          <Bomb className="w-5 h-5" />
                        ) : t.kind === 'shield' ? (
                          <Shield className="w-5 h-5" />
                        ) : (
                          <Gem className="w-5 h-5" />
                        )}
                      </button>
                    )
                  })}
                </div>

                {stage === 'settled' && (
                  <div className="bg-white rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-extrabold text-[#111827]">{reason}</div>
                      <div className="text-[11px] font-mono text-[#64748b] mt-0.5">Commit: {committedHash}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void startMatch()}
                      className="btn-wallet px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Rematch
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-4">
            <GameRoomChat roomCode={roomCode} gameName="Mines Duel" opponentHandle="kemi.betts.sui" />
          </div>
        </div>
      </main>

      <FairnessVerifierModal
        open={verifierOpen}
        onClose={() => setVerifierOpen(false)}
        gameName="Mines Duel"
        seedPayload={seedPayload}
        committedHash={committedHash}
        outcomeSummary={winner ? (winner === 'me' ? 'You Won' : 'Opponent Won') : 'In Progress'}
      />
    </div>
  )
}
