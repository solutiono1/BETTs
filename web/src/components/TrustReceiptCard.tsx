import { CheckCircle2, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react'
import {
  BETTS_PACKAGE_ID,
  BETTS_PUBLISH_TX_DIGEST,
  shortAddress,
  suiscanObjectUrl,
  suiscanTxUrl,
} from '../config/sui'
import type { TrustReceipt } from '../types/betts'

interface TrustReceiptCardProps {
  receipt: TrustReceipt
  onRematch: () => void
}

export function TrustReceiptCard({ receipt, onRematch }: TrustReceiptCardProps) {
  return (
    <div className="border-2 border-[#2d4363] bg-white p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#2d4363]">
            <ShieldCheck className="w-4 h-4" />
            Verifiable Trust Receipt
          </div>
          <h3 className="text-lg font-bold text-[#111827] mt-0.5">
            {receipt.finalOutcome === 'VOID'
              ? 'Room Voided — 100% Refunded (0% Rake)'
              : `Settled: ${receipt.finalOutcome} Wins`}
          </h3>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {!receipt.payoutTxDigest.startsWith('0x') && receipt.payoutTxDigest.length >= 40
            ? 'Verified On-Chain'
            : 'Testnet Receipt'}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#f8fafc] border border-[#e8edf3] p-3 text-xs">
        <div>
          <div className="text-[#64748b]">Total Pot</div>
          <div className="font-bold text-[#111827] text-sm">${receipt.totalPotUsdc.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-[#64748b]">Net Paid Out</div>
          <div className="font-bold text-emerald-700 text-sm">${receipt.netDistributableUsdc.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-[#64748b]">Rake ({(receipt.rakeBps / 100).toFixed(1)}%)</div>
          <div className="font-bold text-[#111827] text-sm">${receipt.rakeUsdc.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-[#64748b]">Resolver</div>
          <div className="font-semibold text-[#111827] truncate">{receipt.resolverUsed}</div>
        </div>
      </div>

      {receipt.rakeUsdc > 0 && (
        <div className="text-[11px] text-[#64748b] flex flex-wrap gap-x-4 gap-y-1">
          <span>Platform (50%): ${receipt.platformShareUsdc.toFixed(2)}</span>
          <span>Host/Creator (20%): ${receipt.creatorRewardUsdc.toFixed(2)}</span>
          <span>Player Cashback (20%): ${receipt.cashbackUsdc.toFixed(2)}</span>
          <span>Dispute Reserve (10%): ${receipt.disputeReserveUsdc.toFixed(2)}</span>
        </div>
      )}

      <div className="space-y-1.5 text-[11px] font-mono bg-[#f8fafc] p-3 border border-[#e8edf3] text-[#334155]">
        <div className="truncate">
          <span className="text-[#64748b] font-sans font-semibold">Walrus Rules Blob:</span> {receipt.rulesWalrusBlobId}
        </div>
        <div className="truncate">
          <span className="text-[#64748b] font-sans font-semibold">Rules SHA-256:</span> {receipt.rulesHash}
        </div>
        {receipt.evidenceWalrusBlobId && (
          <div className="truncate">
            <span className="text-[#64748b] font-sans font-semibold">Walrus Evidence:</span> {receipt.evidenceWalrusBlobId}
          </div>
        )}
        <div className="truncate flex items-center justify-between gap-2">
          <span className="truncate">
            <span className="text-[#64748b] font-sans font-semibold">Escrow Object:</span> {receipt.escrowTxDigest}
          </span>
          {receipt.escrowTxDigest.startsWith('0x') && receipt.escrowTxDigest.length === 66 && (
            <a
              href={suiscanObjectUrl(receipt.escrowTxDigest)}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-0.5 text-[#2d4363] font-sans font-semibold hover:underline"
            >
              View <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </div>
        <div className="truncate flex items-center justify-between gap-2">
          <span className="truncate">
            <span className="text-[#64748b] font-sans font-semibold">Payout Tx:</span> {receipt.payoutTxDigest}
          </span>
          {!receipt.payoutTxDigest.startsWith('0x') && receipt.payoutTxDigest.length >= 40 && (
            <a
              href={suiscanTxUrl(receipt.payoutTxDigest)}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-0.5 text-[#2d4363] font-sans font-semibold hover:underline"
            >
              Suiscan <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </div>
        <div className="pt-2 mt-1 border-t border-[#e2e8f0] flex flex-wrap items-center justify-between gap-2 font-sans">
          <a
            href={suiscanObjectUrl(BETTS_PACKAGE_ID)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#2d4363] font-semibold hover:underline"
          >
            Sui Testnet Package ({shortAddress(BETTS_PACKAGE_ID)})
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href={suiscanTxUrl(BETTS_PUBLISH_TX_DIGEST)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#2d4363] font-semibold hover:underline"
          >
            Verify On Suiscan
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      <button
        onClick={onRematch}
        className="w-full btn-wallet py-2.5 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Instant Rematch (Clone Rules into New Room)
      </button>
    </div>
  )
}
