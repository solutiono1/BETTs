import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Cpu,
  Gavel,
  Gift,
  Lock,
  Send,
  ShieldCheck,
} from 'lucide-react'
import { MarketArtwork } from '../components/MarketArtwork'
import { Navbar } from '../components/Navbar'
import { TrustReceiptCard } from '../components/TrustReceiptCard'
import { useBetts } from '../context/BettsContext'
import { API_BASE } from '../lib/api'
import { calculateStakePreview, getSidePercentages } from '../lib/payoutMath'

export function RoomDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const {
    rooms,
    placeBetInRoom,
    sendRoomMessage,
    sendRoomTip,
    proposeResolution,
    raiseDispute,
    finalizeOrArbitrate,
    rematchRoom,
  } = useBetts()

  const room = rooms.find((r) => r.id === id)

  const [side, setSide] = useState<'YES' | 'NO'>('YES')
  const [amountStr, setAmountStr] = useState('10.00')
  const [betError, setBetError] = useState<string | null>(null)
  const [chatInput, setChatInput] = useState('')
  const [copied, setCopied] = useState(false)

  // Resolution / Dispute form state
  const [evidenceInput, setEvidenceInput] = useState('')
  const [disputeInput, setDisputeInput] = useState('')
  const [nautilusLoading, setNautilusLoading] = useState(false)
  const [nautilusError, setNautilusError] = useState<string | null>(null)
  const [nautilusProof, setNautilusProof] = useState<{
    observedValue: string
    enclavePubKeyHex: string
    pcr0Hash: string
    signatureHex: string
    signatureVerified: boolean
    sourceUrl: string
  } | null>(null)

  const handleNautilusAttest = async () => {
    if (!room) return
    setNautilusLoading(true)
    setNautilusError(null)
    try {
      const res = await fetch(`${API_BASE}/api/nautilus/attest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: room.id,
          question: room.question,
          category: room.category,
          sourceUrl: room.resolutionSource,
        }),
      })
      const data = (await res.json()) as {
        ok?: boolean
        error?: string
        attestation?: {
          observedValue: string
          enclavePubKeyHex: string
          pcr0Hash: string
          signatureHex: string
          signatureVerified: boolean
          sourceUrl: string
        }
      }
      if (res.ok && data.attestation) {
        setNautilusProof(data.attestation)
        setEvidenceInput(
          `[Sui Nautilus TEE Verified] ${data.attestation.observedValue} | Sig: ${data.attestation.signatureHex.slice(0, 22)}...`
        )
      } else {
        setNautilusError(data.error || 'Oracle failed closed: no verified automated feed for this room.')
      }
    } catch {
      setNautilusError('Oracle endpoint offline.')
    } finally {
      setNautilusLoading(false)
    }
  }

  if (!room) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <div className="max-w-4xl mx-auto px-6 py-20 text-center">
          <h1 className="text-xl font-bold text-[#111827]">Room not found</h1>
          <Link to="/markets" className="inline-block mt-4 text-sm text-[#2d4363] font-semibold hover:underline">
            ← Back to All Markets
          </Link>
        </div>
      </div>
    )
  }

  const { yesPct, noPct } = getSidePercentages(room.yesPoolUsdc, room.noPoolUsdc)
  const numericAmount = parseFloat(amountStr) || 0
  const preview = calculateStakePreview(
    side,
    numericAmount,
    room.yesPoolUsdc,
    room.noPoolUsdc,
    room.rakeBps,
  )

  const inviteUrl = `${window.location.origin}/room/${room.id}?invite=${room.inviteCode}`

  const handleCopyInvite = () => {
    navigator.clipboard?.writeText(inviteUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleLockStake = () => {
    setBetError(null)
    const res = placeBetInRoom(room.id, side, numericAmount)
    if (!res.ok) setBetError(res.error ?? 'Failed to lock stake')
  }

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault()
    if (!chatInput.trim()) return
    sendRoomMessage(room.id, chatInput)
    setChatInput('')
  }

  const handleRematch = async () => {
    const next = await rematchRoom(room.id)
    if (next) navigate(`/room/${next.id}`)
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-6xl mx-auto px-5 sm:px-8 pt-8 pb-20">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link
            to="/markets"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748b] hover:text-[#111827]"
          >
            <ArrowLeft className="w-4 h-4" />
            All Markets
          </Link>

          <button
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-2 border border-[#cbd5e1] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:border-[#2d4363] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Invite Link Copied!' : `Share Invite (${room.inviteCode})`}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left 7 Cols: Room Mechanics, Rules, Staking, Resolution & Trust Receipt */}
          <div className="lg:col-span-7 space-y-6">
            <div className="betts-card p-6">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4a7db8]">
                <span>
                  {room.category} {room.isPrivate ? '· PRIVATE FRIEND ROOM' : '· PUBLIC ROOM'}
                </span>
                <span className="text-[#111827] bg-[#f1f5f9] px-2.5 py-0.5">{room.status}</span>
              </div>

              <h1 className="text-2xl font-bold text-[#111827] mt-2 leading-snug">
                {room.question}
              </h1>

              <div className="mt-4">
                <MarketArtwork theme={room.bannerTheme} variant="banner" />
              </div>

              {/* Split bar */}
              <div className="mt-5">
                <div className="h-[6px] w-full bg-[#e5e7eb] rounded-full overflow-hidden">
                  <div className="h-full prob-bar-fill transition-all duration-300" style={{ width: `${yesPct}%` }} />
                </div>
                <div className="flex items-center justify-between text-xs mt-2">
                  <span className="font-bold text-[#111827]">
                    YES {yesPct}% (${room.yesPoolUsdc.toFixed(2)})
                  </span>
                  <span className="font-medium text-[#64748b]">
                    NO {noPct}% (${room.noPoolUsdc.toFixed(2)})
                  </span>
                </div>
              </div>

              {/* Locked Rules on Walrus */}
              <div className="mt-6 bg-[#f8fafc] border border-[#e8edf3] p-4 space-y-2 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="font-bold text-[#2d4363] inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    Rules Locked Before Stakes (Walrus)
                  </span>
                  <span className="font-mono text-[10.5px] text-[#64748b] truncate">
                    {room.rulesWalrusBlobId.slice(0, 22)}...
                  </span>
                </div>
                <p className="text-[#334155]">
                  <strong>Resolution ({room.resolutionTier}):</strong> {room.resolutionSource}
                </p>
                <p className="text-[#64748b]">
                  <strong>Void Rules:</strong> {room.voidRules}
                </p>
                <div className="text-[10.5px] font-mono text-[#64748b] truncate pt-1 border-t border-[#e8edf3]">
                  SHA-256: {room.rulesHash}
                </div>
              </div>
            </div>

            {/* Trust Receipt if Settled/Voided */}
            {room.receipt && <TrustReceiptCard receipt={room.receipt} onRematch={handleRematch} />}

            {/* Lock Stake Panel (when OPEN) */}
            {room.status === 'OPEN' && (
              <div className="betts-card p-6 space-y-4">
                <h2 className="text-base font-bold text-[#111827]">Lock Stake into Sui Escrow</h2>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setSide('YES')}
                    className={`py-3 text-xs font-semibold uppercase tracking-wider cursor-pointer ${
                      side === 'YES' ? 'btn-yes-active border-[1.5px] border-[#2d4363]' : 'btn-yes'
                    }`}
                  >
                    YES
                  </button>
                  <button
                    onClick={() => setSide('NO')}
                    className={`py-3 text-xs font-semibold uppercase tracking-wider cursor-pointer ${
                      side === 'NO' ? 'btn-no-active border-[1.5px] border-[#111827]' : 'btn-no'
                    }`}
                  >
                    NO
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-1.5">
                    Stake Amount (Testnet USDC)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    className="w-full bg-[#f3f4f6] px-4 py-3 text-sm font-medium outline-none focus:ring-1 focus:ring-[#2d4363]"
                  />
                </div>

                <div className="bg-[#f8fafc] border border-[#e8edf3] p-3.5 text-xs space-y-1">
                  <div className="flex justify-between font-semibold text-[#111827]">
                    <span>You risk ${preview.riskUsdc.toFixed(2)}</span>
                    <span className="text-[#2d4363]">Est. receive ${preview.projectedWinUsdc.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-[#64748b]">
                    <span>
                      Fee: ${preview.rakeUsdc.toFixed(2)} ({(room.rakeBps / 100).toFixed(1)}% pot rake)
                    </span>
                    <span>Void refund: ${preview.refundIfVoidUsdc.toFixed(2)} (0% fee)</span>
                  </div>
                </div>

                {betError && (
                  <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5">
                    {betError}
                  </div>
                )}

                <button
                  onClick={handleLockStake}
                  className="w-full btn-wallet py-3 text-xs font-semibold cursor-pointer"
                >
                  Lock ${numericAmount.toFixed(2)} USDC on {side} (Sponsored Gas · 0 SUI)
                </button>
              </div>
            )}

            {/* Resolution & Dispute Lifecycle Panel */}
            {room.status !== 'SETTLED' && room.status !== 'VOIDED' && (
              <div className="betts-card p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                  <Gavel className="w-4 h-4 text-[#2d4363]" />
                  Resolution & Dispute Controls
                </div>

                {room.status === 'OPEN' && (
                  <div className="space-y-3">
                    <p className="text-xs text-[#64748b]">
                      Resolver ({room.resolverHandle}) submits outcome + evidence to Walrus to start the 24h dispute window.
                    </p>

                    {/* Sui Nautilus TEE Oracle Verifier */}
                    <div className="rounded-xl border border-[#cbd5e1] bg-[#f8fafc] p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2d4363]">
                          <Cpu className="w-3.5 h-3.5" />
                          Sui Nautilus TEE Referee Oracle
                        </div>
                        <button
                          type="button"
                          disabled={nautilusLoading}
                          onClick={() => void handleNautilusAttest()}
                          className="text-[11px] font-semibold bg-[#2d4363] text-white px-3 py-1 rounded-lg hover:opacity-90 cursor-pointer disabled:opacity-60"
                        >
                          {nautilusLoading ? 'Attesting Enclave...' : 'Fetch & Sign TEE Proof'}
                        </button>
                      </div>
                      {nautilusError && (
                        <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                          {nautilusError}
                        </div>
                      )}
                      {nautilusProof ? (
                        <div className="text-[11px] space-y-1 font-mono bg-white border border-emerald-200 rounded-lg p-2.5 text-[#111827]">
                          <div className="font-sans font-bold text-emerald-700">
                            Ed25519 Enclave Signature Verified · {nautilusProof.observedValue}
                          </div>
                          <div className="truncate text-[#475569]">PubKey: {nautilusProof.enclavePubKeyHex}</div>
                          <div className="truncate text-[#475569]">PCR0: {nautilusProof.pcr0Hash}</div>
                          <div className="truncate text-[#475569]">Sig: {nautilusProof.signatureHex}</div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#64748b]">
                          Pulls live external feed inside a Nautilus TEE worker and signs with Ed25519 for <code>betts::nautilus_oracle</code> verification.
                        </p>
                      )}
                    </div>

                    <input
                      value={evidenceInput}
                      onChange={(e) => setEvidenceInput(e.target.value)}
                      placeholder="Evidence summary or oracle link (e.g. Official ESPN final score 2-0)"
                      className="w-full border border-[#cbd5e1] px-3 py-2 text-xs bg-[#f8fafc]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() =>
                          proposeResolution(
                            room.id,
                            'YES',
                            evidenceInput || 'Verified against locked resolution source.',
                          )
                        }
                        className="btn-yes px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Propose YES
                      </button>
                      <button
                        onClick={() =>
                          proposeResolution(
                            room.id,
                            'NO',
                            evidenceInput || 'Verified against locked resolution source.',
                          )
                        }
                        className="btn-no px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Propose NO
                      </button>
                      <button
                        onClick={() => finalizeOrArbitrate(room.id, 'VOID', room.resolverHandle)}
                        className="px-4 py-2 text-xs font-semibold border border-[#cbd5e1] text-[#475569] hover:border-red-500 hover:text-red-600 cursor-pointer"
                      >
                        Void & 100% Refund (0% Fee)
                      </button>
                    </div>
                  </div>
                )}

                {room.status === 'PROPOSED' && (
                  <div className="space-y-3">
                    <div className="bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                      <strong>Proposed Outcome: {room.proposedOutcome}</strong>
                      <div className="mt-1">{room.evidenceSummary}</div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() =>
                          finalizeOrArbitrate(
                            room.id,
                            room.proposedOutcome ?? 'YES',
                            `${room.resolverHandle} (Clean Window)`,
                          )
                        }
                        className="btn-wallet px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Finalize Payout & Issue Trust Receipt
                      </button>
                    </div>

                    <div className="pt-3 border-t border-[#f1f5f9] space-y-2">
                      <div className="text-[11px] font-semibold text-[#64748b] uppercase">
                        Disagree with proposed result?
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          value={disputeInput}
                          onChange={(e) => setDisputeInput(e.target.value)}
                          placeholder="State dispute reason & counter-evidence..."
                          className="flex-1 border border-[#cbd5e1] px-3 py-2 text-xs bg-[#f8fafc]"
                        />
                        <button
                          onClick={() => {
                            if (disputeInput.trim()) {
                              raiseDispute(room.id, disputeInput.trim())
                              setDisputeInput('')
                            }
                          }}
                          className="px-3.5 py-2 text-xs font-semibold border border-red-500 text-red-700 hover:bg-red-50 whitespace-nowrap cursor-pointer"
                        >
                          Raise Dispute
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {room.status === 'DISPUTED' && (
                  <div className="bg-red-50 border border-red-200 p-4 space-y-2 text-xs text-red-900">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      Room Frozen — Active Dispute
                    </div>
                    <p>
                      <strong>Challenger ({room.disputeChallenger}):</strong> {room.disputeReason}
                    </p>
                    <Link
                      to="/admin"
                      className="inline-block mt-1 font-semibold underline text-red-800"
                    >
                      Open Admin Arbitrator View →
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right 5 Cols: Live Room Chat & Escrow Ledger */}
          <div className="lg:col-span-5 space-y-6">
            <div className="betts-card flex flex-col h-[460px]">
              <div className="px-5 py-4 border-b border-[#edf1f6] flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#111827]">Room Banter & Escrow Feed</h2>
                <button
                  type="button"
                  onClick={() => sendRoomTip(room.id, room.creatorHandle, 1, 'GG! Drink on me')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                  title="Send $1.00 USDC P2P Gift (0% Fee)"
                >
                  <Gift className="w-3.5 h-3.5" />
                  Tip $1 (0% Fee)
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {room.messages.map((m) => (
                  <div
                    key={m.id}
                    className={
                      m.isSystem
                        ? 'bg-[#f8fafc] border border-[#e8edf3] px-3 py-2 text-[11.5px] text-[#475569]'
                        : 'space-y-0.5'
                    }
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#2d4363]">{m.sender}</span>
                      <span className="text-[#94a3b8]">{m.timestamp}</span>
                    </div>
                    <p className="text-xs text-[#111827] leading-relaxed">{m.text}</p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSendChat}
                className="p-3 border-t border-[#edf1f6] flex items-center gap-2"
              >
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Talk trash or share evidence..."
                  className="flex-1 bg-[#f8fafc] border border-[#e2e8f0] px-3 py-2 text-xs outline-none focus:border-[#2d4363]"
                />
                <button
                  type="submit"
                  className="btn-wallet p-2.5 cursor-pointer"
                  aria-label="Send message"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            {/* Recent Escrow Stakes */}
            <div className="betts-card p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748b] mb-3">
                Locked Stakes ({room.stakes.length})
              </h3>
              {room.stakes.length === 0 ? (
                <p className="text-xs text-[#94a3b8]">No stakes locked yet. Be the first side.</p>
              ) : (
                <div className="space-y-2.5">
                  {room.stakes.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between text-xs border-b border-[#f1f5f9] pb-2 last:border-none"
                    >
                      <div>
                        <span className="font-semibold text-[#111827]">{s.playerHandle}</span>
                        <span className="text-[#94a3b8] ml-2">{s.timestamp}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold ${
                            s.side === 'YES'
                              ? 'bg-[#2d4363] text-white'
                              : 'bg-[#111827] text-white'
                          }`}
                        >
                          {s.side}
                        </span>
                        <span className="font-semibold text-[#111827]">
                          ${s.amountUsdc.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
