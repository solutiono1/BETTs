import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Menu, X } from 'lucide-react'

function XLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

function DiscordLogo({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  )
}

export function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="relative min-h-[100svh] w-full overflow-hidden bg-[#0e1726] flex flex-col justify-between select-none">
      {/* Full-bleed illustrated Lofi Yeti baseball hero — framed on Yeti face for mobile */}
      <img
        src="/hero-yeti.jpg"
        alt="Lofi the Yeti pitcher in SUI BETTs stadium"
        className="absolute inset-0 w-full h-full object-cover object-[70%_center] sm:object-center"
      />

      {/* Desktop left-to-right scrim */}
      <div
        className="absolute inset-0 pointer-events-none hidden sm:block"
        style={{
          background:
            'linear-gradient(90deg, rgba(10,18,32,0.58) 0%, rgba(10,18,32,0.18) 48%, rgba(10,18,32,0.08) 100%)',
        }}
      />
      {/* Mobile bottom-to-top scrim so Yeti stays visible up top and text pops cleanly below */}
      <div
        className="absolute inset-0 pointer-events-none sm:hidden"
        style={{
          background:
            'linear-gradient(0deg, rgba(8,15,28,0.92) 0%, rgba(8,15,28,0.62) 38%, rgba(8,15,28,0.12) 72%, rgba(8,15,28,0.35) 100%)',
        }}
      />

      {/* Top Bar */}
      <header className="relative z-30 flex items-center justify-between px-5 sm:px-10 pt-5 sm:pt-7">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-white drop-shadow hover:opacity-90 transition"
        >
          <img
            src="/betts-logo.png"
            alt="BETTs logo"
            className="w-9 h-9 sm:w-11 sm:h-11 object-contain drop-shadow-md"
          />
          <span className="brand-wordmark text-[22px] sm:text-[26px]">BETTs</span>
        </Link>

        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white text-[#111827] shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer"
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Oversized Tilted Pill Nav Overlay */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center px-4 bg-slate-950/35 backdrop-blur-[3px]"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="flex flex-col md:flex-row items-center justify-center gap-5 md:gap-1 max-w-6xl w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <Link
              to="/arena"
              className="pill-nav-text whitespace-nowrap bg-white text-[#111827] rounded-full px-10 sm:px-12 lg:px-16 py-4 sm:py-7 lg:py-10 text-2xl sm:text-3xl lg:text-[44px] shadow-2xl -rotate-6 hover:scale-105 hover:-rotate-3 transition"
            >
              pvp games
            </Link>
            <Link
              to="/markets"
              className="pill-nav-text whitespace-nowrap bg-white text-[#111827] rounded-full px-10 sm:px-12 lg:px-16 py-4 sm:py-7 lg:py-10 text-2xl sm:text-3xl lg:text-[44px] shadow-2xl rotate-6 hover:scale-105 hover:rotate-3 transition"
            >
              markets
            </Link>
            <Link
              to="/how-it-works"
              className="pill-nav-text whitespace-nowrap bg-[#bdd6f2] text-[#0f172a] rounded-full px-9 sm:px-12 lg:px-14 py-4 sm:py-7 lg:py-10 text-2xl sm:text-3xl lg:text-[44px] shadow-2xl -rotate-3 hover:scale-105 hover:rotate-0 transition"
            >
              how it works
            </Link>
          </div>
        </div>
      )}

      {/* Bottom Hero Copy & CTAs — locked to crisp 2 lines on mobile & desktop */}
      <main className="relative z-10 px-5 sm:px-12 pb-8 sm:pb-14 pt-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="w-full sm:max-w-xl">
            <h1 className="hero-display-text text-white text-[34px] sm:text-[66px]">
              <span className="block whitespace-nowrap">Bet Friends.</span>
              <span className="block whitespace-nowrap">Not The House.</span>
            </h1>
            <p className="text-white/90 text-[13px] sm:text-[15px] font-normal mt-2.5 sm:mt-3.5 drop-shadow leading-snug max-w-sm sm:max-w-none">
              Funds locked on Sui. Rules on Walrus. Payout automatic.
            </p>

            <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
              <Link
                to="/arena"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white text-[#111827] font-semibold text-sm px-10 py-3.5 rounded-full shadow-xl hover:bg-[#f1f5f9] transition"
              >
                Play PvP Games
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                to="/markets"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#2d4363]/95 text-white border border-white/25 font-semibold text-sm px-7 py-3.5 rounded-full shadow-xl hover:bg-[#2d4363] transition"
              >
                Enter Predictions
              </Link>
            </div>
          </div>

          {/* X & Discord Social Buttons */}
          <div className="flex items-center justify-between sm:justify-end gap-3 pt-1 sm:pt-0">
            <span className="text-[11px] font-medium text-white/65 sm:hidden">
              Sui Testnet · CLAY III
            </span>
            <div className="flex items-center gap-2.5">
              <a
                href="https://x.com/lofitheyeti"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="BETTs on X"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white text-[#111827] shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition"
              >
                <XLogo className="w-4 h-4" />
              </a>
              <a
                href="https://discord.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="BETTs on Discord"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white text-[#111827] shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition"
              >
                <DiscordLogo className="w-5 h-5" />
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
