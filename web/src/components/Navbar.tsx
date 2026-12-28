import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  ChevronDown,
  LogOut,
  Settings,
  Ticket,
  User,
  Wallet,
  Zap,
} from 'lucide-react'
import { useBetts } from '../context/BettsContext'

export function Navbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, setWalletModalOpen, openAuthModal, disconnectUser, rooms } = useBetts()
  const [profileOpen, setProfileOpen] = useState(false)

  const disputedCount = rooms.filter((r) => r.status === 'DISPUTED').length
  const isArena = pathname.startsWith('/arena')

  const initials = (user.handle.split('.')[0] || 'BT').slice(0, 2).toUpperCase()
  const xp = user.xp ?? 0
  const level = user.level ?? 1
  const today = new Date().toISOString().slice(0, 10)
  const unclaimedDailyXp = user.lastDailyClaimDate !== today

  const navItems = [
    { to: '/deposit', label: 'CCTP Bridge' },
    { to: '/how-it-works', label: 'How it works' },
    { to: '/admin', label: disputedCount > 0 ? `Disputes (${disputedCount})` : 'Admin' },
  ]

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#edf1f6]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-14 h-18 flex items-center justify-between gap-6">
          {/* Left: Logo + Mode Switcher + Breathable Nav Links (matches Reference Image 2 spacing) */}
          <div className="flex items-center gap-5 sm:gap-7 lg:gap-9">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-[#111827] hover:opacity-85 transition shrink-0"
            >
              <img
                src="/betts-logo.png"
                alt="BETTs logo"
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain"
              />
              <span className="brand-wordmark text-[21px] sm:text-[23px]">BETTs</span>
            </Link>

            {/* Desktop/Tablet Segmented Switcher (hidden on tiny <640px phones so top row never cramps) */}
            <div className="hidden sm:inline-flex items-center bg-[#eef2f6] p-1 rounded-xl border border-[#e2e8f0]">
              <button
                type="button"
                onClick={() => navigate('/arena')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer ${
                  isArena
                    ? 'bg-[#2d4363] text-white shadow-sm'
                    : 'text-[#64748b] hover:text-[#111827]'
                }`}
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                  <path d="M12 2L3 6.8v10.4L12 22l9-4.8V6.8L12 2zm0 2.3l6.4 3.4L12 11.1 5.6 7.7 12 4.3zm-7 5.2l6 3.2v6.9l-6-3.2V9.5zm14 6.9l-6 3.2v-6.9l6-3.2v6.9z" />
                </svg>
                PvP Games
              </button>
              <button
                type="button"
                onClick={() => navigate('/markets')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer ${
                  !isArena
                    ? 'bg-[#2d4363] text-white shadow-sm'
                    : 'text-[#64748b] hover:text-[#111827]'
                }`}
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                  <path d="M12 3a7 7 0 0 0-4.95 11.95l.95.95V17h8v-1.1l.95-.95A7 7 0 0 0 12 3zm-5 16h10v2H7v-2z" />
                </svg>
                Predictions
              </button>
            </div>

            <nav className="hidden lg:flex items-center gap-7 text-[13.5px] font-medium">
              {navItems.map((item) => {
                const active = pathname === item.to
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={
                      active
                        ? 'text-[#111827] font-semibold'
                        : 'text-[#64748b] hover:text-[#111827] transition'
                    }
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Right: Signed-in Pill Cluster (XP + Wallet + Avatar Dropdown) OR Sign in / Sign up */}
          <div className="flex items-center gap-2 shrink-0">
            {user.connected ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* XP Lightning Pill → /xp Daily Check-in */}
                <button
                  type="button"
                  onClick={() => navigate('/xp')}
                  title="Daily XP Check-in & Streak"
                  className="relative flex items-center gap-1.5 bg-[#f1f5f9] hover:bg-[#e2e8f0] border border-[#e2e8f0] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold text-[#111827] transition cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                  <span>{xp}</span>
                  {unclaimedDailyXp && (
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  )}
                </button>

                {/* Wallet Icon Button */}
                <button
                  type="button"
                  onClick={() => setWalletModalOpen(true)}
                  title={`Balance: $${user.testnetUsdcBalance.toFixed(2)} Testnet USDC`}
                  className="flex items-center gap-1.5 bg-[#f1f5f9] hover:bg-[#e2e8f0] border border-[#e2e8f0] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold text-[#111827] transition cursor-pointer"
                >
                  <Wallet className="w-4 h-4 text-[#2d4363]" />
                  <span className="hidden sm:inline">${user.testnetUsdcBalance.toFixed(0)}</span>
                </button>

                {/* Avatar Dropdown Trigger */}
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className="flex items-center gap-1.5 bg-[#f1f5f9] hover:bg-[#e2e8f0] border border-[#e2e8f0] pl-1.5 pr-2.5 py-1.5 rounded-xl transition cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-full bg-[#2d4363] text-white text-[11px] font-bold flex items-center justify-center">
                    {initials}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#64748b] transition-transform ${
                      profileOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openAuthModal('signin')}
                  className="px-3 sm:px-4 py-2 text-xs sm:text-[13px] font-semibold text-[#111827] bg-[#f1f5f9] hover:bg-[#e2e8f0] rounded-lg whitespace-nowrap transition cursor-pointer"
                >
                  Sign in
                </button>
                <button
                  onClick={() => openAuthModal('signup')}
                  className="px-3 sm:px-4 py-2 text-xs sm:text-[13px] font-semibold text-white bg-[#2d4363] hover:bg-[#23354f] shadow-sm rounded-lg whitespace-nowrap transition cursor-pointer"
                >
                  Sign up
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile dedicated mode switcher + secondary links (zero cramping at 360px) */}
        <div className="sm:hidden border-t border-[#f1f5f9] px-4 py-2 space-y-2">
          <div className="grid grid-cols-2 bg-[#eef2f6] p-1 rounded-xl border border-[#e2e8f0]">
            <button
              type="button"
              onClick={() => navigate('/arena')}
              className={`py-1.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                isArena ? 'bg-[#2d4363] text-white shadow-sm' : 'text-[#64748b]'
              }`}
            >
              PvP Games
            </button>
            <button
              type="button"
              onClick={() => navigate('/markets')}
              className={`py-1.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                !isArena ? 'bg-[#2d4363] text-white shadow-sm' : 'text-[#64748b]'
              }`}
            >
              Predictions
            </button>
          </div>
          <div className="flex items-center justify-between text-xs font-medium text-[#64748b]">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap ${pathname === item.to ? 'text-[#111827] font-semibold' : ''}`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Tablet compact secondary nav */}
        <div className="hidden sm:flex lg:hidden border-t border-[#f1f5f9] px-4 py-2 flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-[#64748b]">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`whitespace-nowrap ${pathname === item.to ? 'text-[#111827] font-semibold' : ''}`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </header>

      {/* Blurred-Backdrop Profile Popover (Image 2 style in BETTs brand) */}
      {profileOpen && user.connected && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[4px]"
          onClick={() => setProfileOpen(false)}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-20 flex justify-end">
            <div
              className="w-72 bg-white border border-[#e2e8f0] rounded-2xl shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* User Header */}
              <div className="p-4 flex items-center gap-3 border-b border-[#f1f5f9]">
                <div className="w-11 h-11 rounded-full bg-[#2d4363] text-white text-sm font-bold flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#111827] truncate">{user.handle}</div>
                  <div className="text-[11px] font-mono text-[#64748b] truncate">
                    sui:{user.address}
                  </div>
                </div>
              </div>

              {/* XP & Level Bar */}
              <div className="px-4 py-3 flex items-center justify-between text-xs border-b border-[#f1f5f9] bg-[#f8fafc]">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#111827]">
                  <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                  {xp} XP
                </span>
                <span className="text-[#64748b] font-medium">Level {level}</span>
              </div>

              {/* Menu Links */}
              <div className="p-2 space-y-0.5 text-[13px] font-medium text-[#111827]">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false)
                    navigate('/profile')
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#f1f5f9] transition cursor-pointer"
                >
                  <User className="w-4 h-4 text-[#64748b]" />
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false)
                    setWalletModalOpen(true)
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-[#f1f5f9] transition cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Wallet className="w-4 h-4 text-[#64748b]" />
                    Wallet
                  </span>
                  <span className="text-xs font-bold text-[#2d4363]">
                    ${user.testnetUsdcBalance.toFixed(2)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false)
                    setWalletModalOpen(true)
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#f1f5f9] transition cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-[#64748b]" />
                  Settings
                </button>

                <div className="flex items-center justify-between px-3 py-2.5 rounded-xl text-[#94a3b8] select-none">
                  <span className="flex items-center gap-3">
                    <ArrowLeftRight className="w-4 h-4" />
                    Transactions
                  </span>
                  <span className="text-[10px] font-bold tracking-wider uppercase bg-[#f1f5f9] text-[#64748b] px-2 py-0.5 rounded">
                    SOON
                  </span>
                </div>

                <div className="flex items-center justify-between px-3 py-2.5 rounded-xl text-[#94a3b8] select-none">
                  <span className="flex items-center gap-3">
                    <Ticket className="w-4 h-4" />
                    My bets
                  </span>
                  <span className="text-[10px] font-bold tracking-wider uppercase bg-[#f1f5f9] text-[#64748b] px-2 py-0.5 rounded">
                    SOON
                  </span>
                </div>
              </div>

              {/* Logout */}
              <div className="p-2 border-t border-[#f1f5f9]">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false)
                    disconnectUser()
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold text-red-600 hover:bg-red-50 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
