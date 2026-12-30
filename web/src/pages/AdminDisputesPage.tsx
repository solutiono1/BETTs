import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Gavel, Shield } from 'lucide-react'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'

export function AdminDisputesPage() {
  const { rooms, user, openAuthModal, finalizeOrArbitrate } = useBetts()

  const disputedRooms = rooms.filter((r) => r.status === 'DISPUTED')
  const proposedRooms = rooms.filter((r) => r.status === 'PROPOSED')
  const settledRooms = rooms.filter((r) => r.status === 'SETTLED' || r.status === 'VOIDED')

  // Closes FE-03: require signed-in session to access AdminCap arbitration controls
  if (!user.connected) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main className="max-w-xl mx-auto px-5 pt-20 pb-24 text-center space-y-4">
          <Shield className="w-10 h-10 text-[#2d4363] mx-auto" />
          <h1 className="text-2xl font-bold text-[#111827]">AdminCap Verification Required</h1>
          <p className="text-xs text-[#64748b]">
            Dispute arbitration is gated to verified Sui <code>AdminCap</code> holders. Sign in to inspect the Testnet arbitration queue.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('signin')}
            className="btn-wallet px-6 py-2.5 text-xs font-semibold cursor-pointer"
          >
            Sign in to Continue
          </button>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-5xl mx-auto px-5 sm:px-8 pt-10 pb-20 space-y-8">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2d4363] flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            AdminCap Arbitrator Queue
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] mt-1">
            Dispute Resolution & Escrow Oversight
          </h1>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1">
            Arbitrators review disputed rooms strictly against the immutable Walrus rules hash locked before stakes.
          </p>
        </div>

        {/* Disputed Queue */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Active Disputes ({disputedRooms.length})
          </h2>

          {disputedRooms.length === 0 ? (
            <div className="betts-card p-6 text-xs text-[#64748b]">
              No active disputes right now. All escrows are clear.
            </div>
          ) : (
            disputedRooms.map((room) => (
              <div key={room.id} className="betts-card p-6 border-red-200 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/room/${room.id}`}
                      className="text-base font-bold text-[#111827] hover:text-[#2d4363]"
                    >
                      {room.question}
                    </Link>
                    <div className="text-xs text-[#64748b] mt-1">
                      Pot: <strong>${(room.yesPoolUsdc + room.noPoolUsdc).toFixed(2)} USDC</strong> · Proposed:{' '}
                      <strong>{room.proposedOutcome}</strong> · Challenger:{' '}
                      <strong>{room.disputeChallenger}</strong>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2.5 py-1 bg-red-50 text-red-700 border border-red-200">
                    DISPUTED
                  </span>
                </div>

                <div className="bg-[#f8fafc] border border-[#e8edf3] p-3.5 text-xs space-y-1.5">
                  <div>
                    <strong>Locked Rules Source:</strong> {room.resolutionSource}
                  </div>
                  <div>
                    <strong>Resolver Evidence:</strong> {room.evidenceSummary}
                  </div>
                  <div className="text-red-800">
                    <strong>Dispute Claim:</strong> {room.disputeReason}
                  </div>
                  <div className="font-mono text-[10.5px] text-[#64748b] truncate">
                    Walrus Rules Blob: {room.rulesWalrusBlobId}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => finalizeOrArbitrate(room.id, 'YES', 'BETTs AdminCap Arbitrator')}
                    className="btn-yes px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Gavel className="w-3.5 h-3.5" />
                    Rule YES Wins
                  </button>
                  <button
                    onClick={() => finalizeOrArbitrate(room.id, 'NO', 'BETTs AdminCap Arbitrator')}
                    className="btn-no px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Gavel className="w-3.5 h-3.5" />
                    Rule NO Wins
                  </button>
                  <button
                    onClick={() => finalizeOrArbitrate(room.id, 'VOID', 'BETTs AdminCap Arbitrator')}
                    className="px-4 py-2 text-xs font-semibold border border-[#cbd5e1] text-[#475569] hover:border-red-500 hover:text-red-600 cursor-pointer"
                  >
                    Void & 100% Refund (0% Fee)
                  </button>
                </div>
              </div>
            ))
          )}
        </section>

        {/* Proposed Window Monitoring */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-amber-800">
            In 24h Dispute Window ({proposedRooms.length})
          </h2>
          {proposedRooms.length === 0 ? (
            <p className="text-xs text-[#94a3b8]">None currently in dispute window.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {proposedRooms.map((r) => (
                <div key={r.id} className="betts-card p-4 flex items-center justify-between gap-3">
                  <div>
                    <Link to={`/room/${r.id}`} className="text-sm font-semibold text-[#111827] hover:underline">
                      {r.question}
                    </Link>
                    <div className="text-xs text-[#64748b] mt-0.5">
                      Proposed: <strong>{r.proposedOutcome}</strong> · Pot ${(r.yesPoolUsdc + r.noPoolUsdc).toFixed(2)}
                    </div>
                  </div>
                  <Link
                    to={`/room/${r.id}`}
                    className="text-xs font-semibold text-[#2d4363] whitespace-nowrap hover:underline"
                  >
                    Review →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Settled Receipts */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            Settled & Voided Receipts ({settledRooms.length})
          </h2>
          {settledRooms.length === 0 ? (
            <p className="text-xs text-[#94a3b8]">Settle or void a room to generate a verifiable Trust Receipt.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {settledRooms.map((r) => (
                <Link key={r.id} to={`/room/${r.id}`} className="betts-card p-4 block">
                  <div className="text-xs font-bold text-emerald-700">{r.status}</div>
                  <div className="text-sm font-semibold text-[#111827] mt-1">{r.question}</div>
                  <div className="text-[11px] font-mono text-[#64748b] truncate mt-1">
                    Payout Tx: {r.receipt?.payoutTxDigest}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
