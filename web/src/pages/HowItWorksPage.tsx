import { Link } from 'react-router-dom'
import { ArrowRight, Gavel, Lock, ShieldCheck, Sparkles } from 'lucide-react'
import { Navbar } from '../components/Navbar'

const STEPS = [
  {
    icon: Sparkles,
    step: '01',
    title: 'Turn any argument into clean terms (AI Clerk)',
    body: 'Paste messy group-chat banter ("bet me $10 Arsenal bottle it"). The AI Room Clerk drafts the question, sides, equal or custom odds, deadline + timezone, resolution source, and void rules — and flags any ambiguity before a single cent is staked.',
  },
  {
    icon: Lock,
    step: '02',
    title: 'Rules locked on Walrus. Stakes locked in Sui Move.',
    body: 'Before anyone bets, the canonical rules JSON is hashed (SHA-256) and anchored on Walrus. Friends lock Testnet USDC into a segregated Sui Move escrow object. Locked pots are never lent or yielded.',
  },
  {
    icon: Gavel,
    step: '03',
    title: 'Tiered resolution — never AI alone on subjective bets',
    body: 'Public sports & crypto events resolve via objective oracle/API feeds. Private friend bets resolve via Mutual Agreement, Named Group Resolver, or Evidence + 24h Dispute Window with Arbitrator escalation.',
  },
  {
    icon: ShieldCheck,
    step: '04',
    title: 'Automatic payout + Verifiable Trust Receipt',
    body: 'Winners receive automatic payouts minus a transparent 1.0% public / 0.5% private pot rake (split 50% platform, 20% host/creator, 20% player cashback, 10% dispute reserve). Voided rooms refund 100% with 0% fee.',
  },
]

export function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-4xl mx-auto px-5 sm:px-8 pt-12 pb-20 space-y-10">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2d4363]">
            How BETTs Works
          </div>
          <h1 className="text-3xl font-bold text-[#111827] mt-1">
            Bet your friends, not the house.
          </h1>
          <p className="text-sm text-[#64748b] mt-2 max-w-2xl">
            Funds locked before play, rules locked before stakes, payout automatic. Built natively on Sui Move, Walrus, and zkLogin.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {STEPS.map((s) => (
            <div key={s.step} className="betts-card p-6 space-y-3">
              <div className="flex items-center justify-between">
                <s.icon className="w-5 h-5 text-[#2d4363]" />
                <span className="text-xs font-mono font-bold text-[#94a3b8]">{s.step}</span>
              </div>
              <h2 className="text-base font-bold text-[#111827]">{s.title}</h2>
              <p className="text-xs text-[#475569] leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>

        <div className="bg-[#f8fafc] border border-[#e8edf3] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#111827]">Clear Dollar Math Before You Lock</h3>
            <p className="text-xs text-[#64748b] mt-1">
              Example 1v1 public room: You risk <strong>$10.00</strong> vs friend’s <strong>$10.00</strong> → Winner receives <strong>$19.80</strong> · Fee <strong>$0.20 (1%)</strong> · Void refund <strong>$10.00 (0%)</strong>.
            </p>
          </div>
          <Link
            to="/create"
            className="btn-wallet px-5 py-3 text-xs font-semibold inline-flex items-center gap-2 shrink-0"
          >
            Try AI Room Clerk
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  )
}
