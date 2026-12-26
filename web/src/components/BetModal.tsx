import { useState } from 'react'
import { Link } from 'react-router-dom'
import { X, ArrowRight, MessageSquare, CheckCircle2, Lock } from 'lucide-react'
import { useBetts } from '../context/BettsContext'
import { calculateStakePreview, getSidePercentages } from '../lib/payoutMath'
import type { Room } from '../types/betts'
import { MarketArtwork } from './MarketArtwork'

interface BetModalProps {
  room: Room | null
  initialSide?: 'YES' | 'NO'
  onClose: () => void
}

export function BetModal({ room, initialSide = 'YES', onClose }: BetModalProps) {
  const { placeBetInRoom, user } = useBetts()
  const [side, setSide] = useState<'YES' | 'NO'>(initialSide)
  const [amountStr, setAmountStr] = useState('10.00')
  const [error, setError] = useState<string | null>(null)
  const [successTx, setSuccessTx] = useState<string | null>(null)

  if (!room) return null

  const { yesPct, noPct } = getSidePercentages(room.yesPoolUsdc, room.noPoolUsdc)
  const numericAmount = parseFloat(amountStr) || 0
  const preview = calculateStakePreview(
    side,
    numericAmount,
    room.yesPoolUsdc,
    room.noPoolUsdc,
    room.rakeBps,
  )

  const handleSubmit = () => {
    setError(null)
    const res = placeBetInRoom(room.id, side, numericAmount)
    if (!res.ok) {
      setError(res.error ?? 'Could not lock stake.')
      return
    }
    setSuccessTx(res.txDigest ?? '0xlocked')
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-[430px] shadow-2xl p-6 sm:p-7 relative max-h-[94vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#94a3b8] hover:text-[#111827] p-1 cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Category & Question — exact prototype match */}
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4a7db8]">
          {room.category} {room.isPrivate ? '· PRIVATE ROOM' : ''}
        </div>
        <h3 className="text-[18px] font-semibold text-[#111827] leading-snug mt-1.5 pr-6">
          {room.question}
        </h3>

        {/* Large banner artwork */}
        <div className="mt-4">
          <MarketArtwork theme={room.bannerTheme} variant="banner" />
        </div>

        {/* Blue split probability bar */}
        <div className="mt-4">
          <div className="h-[5px] w-full bg-[#e5e7eb] rounded-full overflow-hidden">
            <div className="h-full prob-bar-fill transition-all duration-300" style={{ width: `${yesPct}%` }} />
          </div>
          <div className="flex items-center justify-between text-[11px] font-medium mt-2">
            <span className="text-[#111827] font-semibold">YES {yesPct}%</span>
            <span className="text-[#94a3b8]">NO {noPct}%</span>
          </div>
        </div>

        {successTx ? (
          <div className="mt-6 border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
            <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
              <CheckCircle2 className="w-4 h-4" />
              Stake Locked in Sui Move Escrow
            </div>
            <p className="text-xs text-emerald-900/80">
              Locked <strong>${numericAmount.toFixed(2)} Testnet USDC</strong> on <strong>{side}</strong> with 0 SUI gas (sponsored).
            </p>
            <div className="text-[11px] font-mono text-emerald-900/70 break-all">
              Tx: {successTx}
            </div>
            <div className="flex gap-2 pt-1">
              <Link
                to={`/room/${room.id}`}
                onClick={onClose}
                className="flex-1 btn-wallet py-2.5 text-xs font-semibold text-center"
              >
                Open Room & Chat →
              </Link>
              <button
                onClick={onClose}
                className="px-4 py-2.5 border border-[#cbd5e1] text-xs font-semibold text-[#111827] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* YOUR BET? — exact sharp rectangular toggle buttons */}
            <div className="mt-5">
              <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#94a3b8] mb-2">
                YOUR BET?
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSide('YES')}
                  className={`py-3 text-xs font-semibold tracking-wider uppercase cursor-pointer ${
                    side === 'YES' ? 'btn-yes-active border-[1.5px] border-[#2d4363]' : 'btn-yes'
                  }`}
                >
                  YES
                </button>
                <button
                  type="button"
                  onClick={() => setSide('NO')}
                  className={`py-3 text-xs font-semibold tracking-wider uppercase cursor-pointer ${
                    side === 'NO' ? 'btn-no-active border-[1.5px] border-[#111827]' : 'btn-no'
                  }`}
                >
                  NO
                </button>
              </div>
            </div>

            {/* AMOUNT (USDC) */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.1em] text-[#94a3b8] mb-2">
                <span>AMOUNT (TESTNET USDC)</span>
                {user.connected && (
                  <span className="normal-case tracking-normal text-[#64748b]">
                    Bal: ${user.testnetUsdcBalance.toFixed(2)}
                  </span>
                )}
              </div>
              <input
                type="number"
                min="1"
                step="1"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="w-full bg-[#f3f4f6] px-4 py-3.5 text-sm font-medium text-[#111827] outline-none focus:ring-1 focus:ring-[#2d4363]"
              />
              <div className="flex gap-2 mt-2">
                {[5, 10, 25, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountStr(preset.toFixed(2))}
                    className="px-2.5 py-1 text-[11px] font-medium border border-[#e2e8f0] text-[#475569] hover:border-[#111827] hover:text-[#111827] cursor-pointer"
                  >
                    ${preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Transparent Dollar Outcome Preview before lock */}
            <div className="mt-4 bg-[#f8fafc] border border-[#e8edf3] p-3 text-xs space-y-1">
              <div className="flex items-center justify-between text-[#111827] font-semibold">
                <span>You risk ${preview.riskUsdc.toFixed(2)}</span>
                <span className="text-[#2d4363]">Est. receive ${preview.projectedWinUsdc.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#64748b]">
                <span>
                  Pot rake {(room.rakeBps / 100).toFixed(1)}% (${preview.rakeUsdc.toFixed(2)}) · Host gets 20%
                </span>
                <span>Void refund: ${preview.refundIfVoidUsdc.toFixed(2)} (0% fee)</span>
              </div>
            </div>

            {error && (
              <div className="mt-3 text-xs text-red-600 bg-red-50 border border-red-200 px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleSubmit}
              disabled={room.status !== 'OPEN'}
              className="mt-5 w-full py-3.5 bg-[#f8fafc] hover:bg-[#2d4363] hover:text-white border border-[#e2e8f0] text-[#111827] text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {room.status === 'OPEN' ? (
                <>
                  Place Bet <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                `Room ${room.status}`
              )}
            </button>

            <div className="mt-4 pt-3 border-t border-[#f1f5f9] flex items-center justify-between text-xs text-[#64748b]">
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-[#2d4363]" />
                Walrus rules locked
              </span>
              <Link
                to={`/room/${room.id}`}
                onClick={onClose}
                className="inline-flex items-center gap-1 font-semibold text-[#2d4363] hover:underline"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Full Room & Chat
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
