import { useState } from 'react'
import { AlertTriangle, ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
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
              <span>Mapped Per-Chain Intent Address</span>
              <span className="font-mono text-[#111827]">{rail.addrPrefix}...8f2a</span>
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
              Testnet simulation confirmed! Credited +$100.00 Testnet USDC to {user.handle}.
            </div>
          )}

          <button
            type="button"
            disabled={belowMin}
            onClick={handleSimulateConfirm}
            className="w-full btn-wallet py-3.5 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            Confirm Quote & Simulate Testnet Credit
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </main>
    </div>
  )
}
