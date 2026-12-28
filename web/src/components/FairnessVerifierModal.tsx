import { useEffect, useState } from 'react'
import { CheckCircle2, ExternalLink, ShieldCheck, X } from 'lucide-react'
import { BETTS_PACKAGE_ID, shortAddress, suiscanObjectUrl } from '../config/sui'
import { sha256Hex } from '../lib/walrus'

interface FairnessVerifierModalProps {
  open: boolean
  onClose: () => void
  gameName: string
  seedPayload: string
  committedHash: string
  outcomeSummary: string
}

export function FairnessVerifierModal({
  open,
  onClose,
  gameName,
  seedPayload,
  committedHash,
  outcomeSummary,
}: FairnessVerifierModalProps) {
  const [payloadInput, setPayloadInput] = useState(seedPayload)
  const [recomputedHash, setRecomputedHash] = useState('')

  useEffect(() => {
    setPayloadInput(seedPayload)
  }, [seedPayload])

  useEffect(() => {
    let active = true
    if (!payloadInput) {
      setRecomputedHash('')
      return
    }
    sha256Hex(payloadInput).then((h) => {
      if (active) setRecomputedHash(`0x${h.slice(0, 24)}`)
    })
    return () => {
      active = false
    }
  }, [payloadInput])

  if (!open) return null

  const matches = Boolean(committedHash && recomputedHash && committedHash === recomputedHash)

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-[#e2e8f0] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2d4363]">
              <ShieldCheck className="w-4 h-4" />
              Provably-Fair Verifier · {gameName}
            </div>
            <h3 className="text-lg font-bold text-[#111827] mt-0.5">Recompute Commit &amp; Outcome</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[#f1f5f9] hover:bg-[#e2e8f0] flex items-center justify-center text-[#475569] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#334155] mb-1">
              Pre-Committed Seed Hash (published before lock)
            </label>
            <div className="font-mono bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-[#111827] break-all">
              {committedHash || 'Play a round to inspect live hash'}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">
              Revealed Seed + Picks Payload (edit to test tampering)
            </label>
            <textarea
              rows={2}
              value={payloadInput}
              onChange={(e) => setPayloadInput(e.target.value)}
              className="w-full font-mono bg-white border border-[#cbd5e1] rounded-xl px-3 py-2 text-[#111827] outline-none focus:border-[#2d4363]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">
              Client-Side Recomputed SHA-256
            </label>
            <div className="font-mono bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-[#111827] break-all">
              {recomputedHash || '—'}
            </div>
          </div>

          <div
            className={`rounded-xl p-3 border flex items-center justify-between gap-2 font-semibold ${
              matches
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {matches ? 'Verified Match — Zero Tampering' : 'Hash Mismatch (Payload Modified)'}
            </span>
            <span className="text-[11px] font-mono">{outcomeSummary}</span>
          </div>
        </div>

        <div className="pt-2 border-t border-[#e8edf3] flex items-center justify-between text-[11px] text-[#64748b]">
          <span>On-chain randomness: sui::random</span>
          <a
            href={suiscanObjectUrl(BETTS_PACKAGE_ID)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#2d4363] font-semibold hover:underline"
          >
            Move Package ({shortAddress(BETTS_PACKAGE_ID)})
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  )
}
