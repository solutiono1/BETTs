import { ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import {
  BETTS_PACKAGE_ID,
  BETTS_PUBLISH_TX_DIGEST,
  IDENTITY_REGISTRY_ID,
  PLATFORM_CONFIG_ID,
  shortAddress,
  suiscanObjectUrl,
  suiscanTxUrl,
} from '../config/sui'

export function AboutPage() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pt-12 pb-20 space-y-8">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2d4363]">
            About BETTs · CLAY Hackathon III
          </div>
          <h1 className="text-3xl font-bold text-[#111827] mt-1">
            The escrow & referee layer for bets that start in group chats.
          </h1>
        </div>

        <div className="space-y-4 text-sm text-[#334155] leading-relaxed">
          <p>
            Every day, friends argue over football matches, crypto targets, elections, and personal dares — and someone says <em>“bet me.”</em> Traditional sportsbooks and casinos force you to bet against a house that profits when you lose. Existing prediction markets only cover global order-book events.
          </p>
          <p>
            <strong>BETTs</strong> brings pure player-vs-player rooms to the <strong>Sui Stack</strong>:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm">
            <li>
              <strong>Sui Move Escrow (<code>betts::escrow</code>):</strong> Segregated per-room pots supporting equal or custom odds, automated 50/20/20/10 rake splits, and 0%-fee void refunds.
            </li>
            <li>
              <strong>Walrus Decentralized Storage:</strong> Every room’s canonical rules JSON and resolution evidence is hashed and anchored on Walrus before stakes lock.
            </li>
            <li>
              <strong>AI Room Clerk:</strong> Turns natural-language banter into unambiguous terms and flags edge cases without acting as sole judge.
            </li>
            <li>
              <strong>Sui Consumer Rails:</strong> zkLogin (Google), Enoki sponsored gas (0 SUI needed), SuiNS identity subnames, and native Sui USDC denomination.
            </li>
          </ul>
        </div>

        <div className="border border-[#e8edf3] bg-[#f8fafc] p-5 text-xs text-[#475569] space-y-2.5">
          <div className="font-bold text-[#111827] uppercase tracking-wider text-[11px]">
            Live Sui Testnet Deployment
          </div>
          <div className="space-y-1.5 font-mono text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans font-semibold text-[#334155]">Package ID:</span>
              <a
                href={suiscanObjectUrl(BETTS_PACKAGE_ID)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#2d4363] hover:underline"
              >
                {shortAddress(BETTS_PACKAGE_ID, 12, 8)}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans font-semibold text-[#334155]">PlatformConfig (Shared):</span>
              <a
                href={suiscanObjectUrl(PLATFORM_CONFIG_ID)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#2d4363] hover:underline"
              >
                {shortAddress(PLATFORM_CONFIG_ID, 12, 8)}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans font-semibold text-[#334155]">IdentityRegistry (Shared):</span>
              <a
                href={suiscanObjectUrl(IDENTITY_REGISTRY_ID)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#2d4363] hover:underline"
              >
                {shortAddress(IDENTITY_REGISTRY_ID, 12, 8)}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans font-semibold text-[#334155]">Publish Tx:</span>
              <a
                href={suiscanTxUrl(BETTS_PUBLISH_TX_DIGEST)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#2d4363] hover:underline"
              >
                {shortAddress(BETTS_PUBLISH_TX_DIGEST, 12, 8)}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <p className="pt-2 border-t border-[#e2e8f0]">
            Modules live on Sui Testnet: <code>escrow</code>, <code>identity</code>, <code>pocket_dice</code>, <code>yeti_pong</code>. This CLAY Hackathon III build runs exclusively on <strong>Sui Testnet</strong> with no-value testnet USDC (18+).
          </p>
        </div>

        <div className="flex gap-3">
          <Link to="/markets" className="btn-wallet px-6 py-3 text-xs font-semibold">
            Explore Markets →
          </Link>
          <Link
            to="/deposit"
            className="border border-[#111827] px-6 py-3 text-xs font-semibold text-[#111827] hover:bg-[#f8fafc]"
          >
            View Funding Quote Demo
          </Link>
        </div>
      </main>
    </div>
  )
}
