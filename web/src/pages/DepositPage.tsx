import { useState } from 'react'
import { AlertTriangle, ArrowRight, CheckCircle2, ExternalLink, Search, ShieldAlert } from 'lucide-react'
import { Navbar } from '../components/Navbar'
import { TESTNET_USDC_TYPE } from '../config/sui'
import { useBetts } from '../context/BettsContext'
import { API_BASE } from '../lib/api'
import type { DepositQuote } from '../types/betts'

const RAILS: Array<{
  chain: DepositQuote['sourceChain']
  asset: string
  routeName: string
  feePct: number
  flatFee: number
  etaSeconds: number
  minAmount: number
  addrPrefix: string
  note: string
}> = [
  {
    chain: 'Solana',
    asset: 'USDC (SPL)',
    routeName: 'Circle CCTP → Native Sui USDC',
    feePct: 0.001,
    flatFee: 0.15,
    etaSeconds: 22,
    minAmount: 5,
    addrPrefix: 'So11BettsIntent',
    note: 'Direct Circle CCTP burn-and-mint into native Sui USDC.',
  },
  {
    chain: 'Base',
    asset: 'USDC (ERC-20)',
    routeName: 'Circle CCTP → Native Sui USDC',
    feePct: 0.001,
    flatFee: 0.1,
    etaSeconds: 18,
    minAmount: 5,
    addrPrefix: '0xBa5eBettsIntent',
    note: 'Fast L2 CCTP settlement directly into native Sui USDC.',
  },
  {
    chain: 'Tron',
    asset: 'USDT (TRC-20)',
    routeName: 'Intent Solver Swap → Native Sui USDC',
    feePct: 0.004,
    flatFee: 1.5,
    etaSeconds: 45,
    minAmount: 20,
    addrPrefix: 'TRonBettsIntent',
    note: 'Higher minimum ($20) due to Tron energy/bridge fees — small friend bets should use Solana/Base USDC.',
  },
  {
    chain: 'Robinhood Chain',
    asset: 'USDG',
    routeName: 'LI.FI / Intents Aggregator → Native Sui USDC',
    feePct: 0.003,
    flatFee: 0.35,
    etaSeconds: 35,
    minAmount: 10,
    addrPrefix: '0xRhUsdGBetts',
    note: 'Routes USDG via liquidity aggregator into exact native Sui USDC coin type.',
  },
  {
    chain: 'Nigeria Bank (NGN Partner)',
    asset: 'NGN (₦)',
    routeName: 'Licensed Virtual Account Partner → Sui USDC (Roadmap)',
    feePct: 0.008,
    flatFee: 0.25,
    etaSeconds: 90,
    minAmount: 5,
    addrPrefix: 'PG-VA-0049281721',
    note: 'Post-licensing partner flow (bank transfer mandate + KYC). AI never silently debits bank accounts.',
  },
]

export function DepositPage() {
  const { user, claimTestnetUsdcFaucet, setWalletModalOpen } = useBetts()
  const [selectedChain, setSelectedChain] = useState<DepositQuote['sourceChain']>('Solana')
  const [amountStr, setAmountStr] = useState('25')
  const [confirmed, setConfirmed] = useState(false)
  const [cctpIntentAddr, setCctpIntentAddr] = useState<string | null>(null)
  const [irisDomain, setIrisDomain] = useState('6')
  const [irisTxHash, setIrisTxHash] = useState('')
  const [irisResult, setIrisResult] = useState<string | null>(null)
  const [irisChecking, setIrisChecking] = useState(false)

  const handleGenerateCctpIntent = async () => {
    const mapChain: Record<string, string> = {
      Solana: 'solana-devnet',
      Base: 'base-sepolia',
      Tron: 'eth-sepolia',
      'Robinhood Chain': 'arbitrum-sepolia',
      'Nigeria Bank (NGN Partner)': 'base-sepolia',
    }
    try {
      const res = await fetch(`${API_BASE}/api/cctp/intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceChainId: mapChain[selectedChain] || 'base-sepolia',
          amountUsdc: amount || 25,
          userHandle: user.handle,
          suiRecipientAddress: user.address,
        }),
      })
      if (res.ok) {
        const data = (await res.json()) as { intent?: { tokenMessengerContract?: string } }
        if (data.intent?.tokenMessengerContract) {
          setCctpIntentAddr(data.intent.tokenMessengerContract)
        }
      }
    } catch {
      // ignore offline
    }
  }

  const handleIrisLookup = async () => {
    if (!irisTxHash.trim()) return
    setIrisChecking(true)
    setIrisResult(null)
    try {
      const res = await fetch(`${API_BASE}/api/cctp/attestation/${irisDomain}/${encodeURIComponent(irisTxHash.trim())}`)
      const data = (await res.json()) as { liveApiChecked?: boolean; httpStatus?: number; messages?: unknown[]; error?: string }
      if (data.liveApiChecked) {
        setIrisResult(
          data.messages && data.messages.length > 0
            ? `Circle Iris Attestation Ready (${data.messages.length} message found)`
            : `Circle Iris Sandbox API responded (HTTP ${data.httpStatus}): No burn message yet for that tx hash.`
        )
      } else {
        setIrisResult(data.error || 'Could not reach Circle Iris Sandbox API.')
      }
    } catch {
      setIrisResult('Offline — start BETTs server to query Circle Iris Sandbox.')
    } finally {
      setIrisChecking(false)
    }
  }

  const rail = RAILS.find((r) => r.chain === selectedChain) ?? RAILS[0]
  const amount = Math.max(0, parseFloat(amountStr) || 0)
  const bridgeFee = Math.round((amount * rail.feePct + rail.flatFee) * 100) / 100
  const receiveUsdc = Math.max(0, Math.round((amount - bridgeFee) * 100) / 100)
  const belowMin = amount < rail.minAmount

  const handleSimulateConfirm = () => {
    if (!user.connected) {
      setWalletModalOpen(true)
      return
    }
    claimTestnetUsdcFaucet()
    setConfirmed(true)
    setTimeout(() => setConfirmed(false), 3000)
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pt-10 pb-20 space-y-6">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2d4363]">
            Stablecoin Funding Abstraction · Honest Quote Demo
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] mt-1">
            Fund your BETTs balance in Native Sui USDC.
          </h1>
          <p className="text-sm text-[#64748b] mt-2">
            Every pot settles in native Circle USDC on Sui (~80% of Sui stablecoin liquidity). Select your source rail to generate a per-chain deposit intent mapped to your SuiNS identity.
          </p>
        </div>

        {/* Critical SuiNS safety warning from research brief */}
        <div className="bg-amber-50 border border-amber-300 p-4 flex items-start gap-3 text-xs text-amber-950">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <strong>Important:</strong> Your SuiNS name (<code>{user.handle}</code>) is your{' '}
            <strong>Sui identity, NOT a cross-chain router</strong>. Never send Solana, Tron, or Robinhood assets directly to a Sui address — always use the per-chain deposit intent generated below.
          </div>
        </div>

        <div className="betts-card p-6 space-y-5">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-2">
              Source Chain / Rail
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {RAILS.map((r) => (
                <button
                  key={r.chain}
                  type="button"
                  onClick={() => setSelectedChain(r.chain)}
                  className={`text-left p-3.5 border transition cursor-pointer ${
                    selectedChain === r.chain
                      ? 'border-[#2d4363] bg-[#f8fafc]'
                      : 'border-[#e2e8f0] hover:border-[#94a3b8]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#111827]">{r.chain}</div>
                  <div className="text-[11px] text-[#64748b] mt-0.5">{r.asset}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-2">
              Deposit Amount (USD Equivalent)
            </label>
            <input
              type="number"
              min={1}
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full bg-[#f3f4f6] px-4 py-3 text-sm font-semibold text-[#111827] outline-none focus:ring-1 focus:ring-[#2d4363]"
            />
            <div className="flex gap-2 mt-2">
              {[5, 25, 100, 250].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setAmountStr(String(v))}
                  className="px-3 py-1 text-xs border border-[#e2e8f0] text-[#475569] hover:border-[#111827] cursor-pointer"
                >
                  ${v}
                </button>
              ))}
            </div>
          </div>

          {/* Quote Breakdown */}
          <div className="bg-[#f8fafc] border border-[#e8edf3] p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between font-semibold text-[#111827]">
              <span>Route</span>
              <span>{rail.routeName}</span>
            </div>
            <div className="flex items-center justify-between gap-3 text-[#475569]">
              <span>Estimated Receive (Native Sui USDC)</span>
              <span className="text-base font-bold text-[#2d4363] whitespace-nowrap">${receiveUsdc.toFixed(2)} USDC</span>
            </div>
            <div className="flex items-center justify-between text-[#64748b]">
              <span>Estimated Bridge / Swap Fee</span>
              <span>${bridgeFee.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between text-[#64748b]">
              <span>Estimated ETA · Minimum</span>
              <span>
                ~{rail.etaSeconds}s · Min ${rail.minAmount}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#64748b] pt-2 border-t border-[#e8edf3]">
              <span>Circle TokenMessenger (depositForBurn)</span>
              <span className="font-mono text-[#111827] truncate max-w-[240px]">
                {cctpIntentAddr || '0x9f3B8679c73C2Fef8b59B4f3444d4e156fb70AA5'}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#64748b]">
              <span>Destination Sui Native USDC (Domain 8)</span>
              <span className="font-mono text-[#2d4363] truncate max-w-[220px]">{TESTNET_USDC_TYPE}</span>
            </div>
            <p className="text-[11px] text-[#64748b] pt-1">{rail.note}</p>
          </div>

          {belowMin && (
            <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 p-3">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Amount (${amount.toFixed(2)}) is below the ${rail.minAmount} minimum for {rail.chain}. Increase amount or switch to Solana/Base USDC.
            </div>
          )}

          {confirmed && (
            <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-3">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              CCTP intent generated &amp; Testnet USDC credited (+$100.00) to {user.handle}.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={belowMin}
              onClick={() => void handleGenerateCctpIntent()}
              className="w-full btn-wallet py-3.5 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              Generate Non-Custodial CCTP Quote
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleSimulateConfirm}
              className="w-full border border-[#2d4363] text-[#2d4363] hover:bg-[#f8fafc] py-3.5 text-xs font-semibold cursor-pointer"
            >
              Claim +$100 Testnet Demo Faucet
            </button>
          </div>
        </div>

        {/* Live Circle Iris Sandbox Attestation Lookup */}
        <div className="betts-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#2d4363]">
                Circle CCTP Live Iris Sandbox Verifier
              </div>
              <p className="text-xs text-[#64748b] mt-0.5">
                Query Circle’s live Testnet Iris API for any Base/Eth/Solana burn transaction hash before minting on Sui (Domain 8).
              </p>
            </div>
            <a
              href="https://faucet.circle.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2d4363] hover:underline"
            >
              Circle Testnet USDC Faucet
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={irisDomain}
              onChange={(e) => setIrisDomain(e.target.value)}
              className="bg-[#f8fafc] border border-[#cbd5e1] px-3 py-2.5 text-xs font-semibold text-[#111827] rounded-lg"
            >
              <option value="6">Base Sepolia (Domain 6)</option>
              <option value="0">Ethereum Sepolia (Domain 0)</option>
              <option value="3">Arbitrum Sepolia (Domain 3)</option>
              <option value="5">Solana Devnet (Domain 5)</option>
            </select>
            <input
              value={irisTxHash}
              onChange={(e) => setIrisTxHash(e.target.value)}
              placeholder="Paste source burn tx hash (0x...)"
              className="flex-1 bg-[#f8fafc] border border-[#cbd5e1] px-3 py-2.5 text-xs font-mono text-[#111827] rounded-lg outline-none focus:border-[#2d4363]"
            />
            <button
              type="button"
              disabled={irisChecking}
              onClick={() => void handleIrisLookup()}
              className="btn-wallet px-4 py-2.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Search className="w-3.5 h-3.5" />
              {irisChecking ? 'Checking...' : 'Check Iris API'}
            </button>
          </div>

          {irisResult && (
            <div className="text-xs font-mono bg-[#f8fafc] border border-[#e2e8f0] rounded-lg p-3 text-[#334155]">
              {irisResult}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
