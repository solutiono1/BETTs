import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeftRight,
  Bell,
  CheckCircle2,
  Gift,
  Link2,
  Lock,
  LogOut,
  Settings,
  Shield,
  Star,
  TrendingUp,
  Upload,
  User,
  Users,
  Wallet,
} from 'lucide-react'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'

export function ProfilePage() {
  const {
    user,
    claimedHandles,
    openAuthModal,
    claimPermanentHandle,
    updateProfileMeta,
    disconnectUser,
    setWalletModalOpen,
  } = useBetts()

  const [nameInput, setNameInput] = useState(
    user.handleClaimed ? user.handle.replace('.betts.sui', '') : '',
  )
  const [emailInput, setEmailInput] = useState(user.email || '')
  const [nameFeedback, setNameFeedback] = useState<{ ok: boolean; msg: string } | null>(null)
  const [emailSaved, setEmailSaved] = useState(false)

  const initials = (user.handle.split('.')[0] || 'BT').slice(0, 2).toUpperCase()
  const xp = user.xp ?? 0
  const level = user.level ?? 1
  const cleanCandidate = nameInput.toLowerCase().replace(/[^a-z0-9]/g, '')
  const isTaken = !user.handleClaimed && cleanCandidate.length >= 3 && claimedHandles.includes(cleanCandidate)

  const handleClaimName = () => {
    const res = claimPermanentHandle(nameInput)
    if (!res.ok) {
      setNameFeedback({ ok: false, msg: res.error ?? 'Could not claim name.' })
    } else {
      setNameFeedback({ ok: true, msg: 'Handle locked to your account & submitted to Sui Testnet identity registry.' })
    }
  }

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const allowed = ['image/png', 'image/jpeg', 'image/webp']
    if (!file || !allowed.includes(file.type) || file.size > 512 * 1024) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        updateProfileMeta(undefined, reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleSaveEmail = () => {
    updateProfileMeta(emailInput.trim())
    setEmailSaved(true)
    setTimeout(() => setEmailSaved(false), 2200)
  }

  if (!user.connected) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main className="max-w-lg mx-auto px-5 py-20 text-center space-y-4">
          <img src="/betts-logo.png" alt="BETTs" className="w-16 h-16 mx-auto object-contain" />
          <h1 className="text-2xl font-bold text-[#111827]">Sign in to view your BETTs profile</h1>
          <p className="text-sm text-[#64748b]">
            Claim your permanent <code>.betts.sui</code> username, manage deposits, and track your PvP stats.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => openAuthModal('signin')}
              className="px-5 py-2.5 text-sm font-semibold bg-[#f1f5f9] rounded-xl cursor-pointer"
            >
              Sign in
            </button>
            <button
              onClick={() => openAuthModal('signup')}
              className="px-5 py-2.5 text-sm font-semibold bg-[#2d4363] text-white rounded-xl cursor-pointer"
            >
              Sign up
            </button>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-8 pt-8 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Sidebar (3 cols) — Image 1 reference in BETTs light editorial style */}
          <aside className="lg:col-span-3 space-y-4">
            <div className="bg-white border border-[#e8edf3] rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-3">
                {user.avatarDataUrl ? (
                  <img
                    src={user.avatarDataUrl}
                    alt={user.handle}
                    className="w-11 h-11 rounded-xl object-cover"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-[#2d4363] text-white font-bold text-sm flex items-center justify-center">
                    {initials}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#111827] truncate">{user.handle}</div>
                  <div className="text-xs text-[#64748b]">Level {level} · Challenger</div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="h-1.5 w-full bg-[#eef2f6] rounded-full overflow-hidden">
                  <div className="h-full bg-[#2d4363] rounded-full" style={{ width: `${Math.min(100, (xp % 500) / 5)}%` }} />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#64748b]">
                  <span>{Math.min(100, Math.round((xp % 500) / 5))}%</span>
                  <span className="font-semibold text-[#111827]">Level {level}</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#e8edf3] rounded-2xl p-2 space-y-0.5 text-xs font-medium shadow-xs">
              <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#eef2f6] text-[#2d4363] font-semibold">
                <User className="w-4 h-4" />
                Profile
              </div>
              <button
                onClick={() => setWalletModalOpen(true)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[#475569] hover:bg-[#f8fafc] cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                Responsible Limits
              </button>
              <button
                onClick={() => setWalletModalOpen(true)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[#475569] hover:bg-[#f8fafc] cursor-pointer"
              >
                <Wallet className="w-4 h-4" />
                Wallet & Deposit
              </button>
              {[
                { icon: Bell, label: 'Inbox' },
                { icon: Users, label: 'Affiliates' },
                { icon: Shield, label: 'Privacy' },
                { icon: Link2, label: 'Connections' },
                { icon: ArrowLeftRight, label: 'Transactions' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl text-[#94a3b8] select-none"
                >
                  <span className="flex items-center gap-2.5">
                    <item.icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  <span className="text-[9.5px] font-bold uppercase bg-[#f1f5f9] text-[#64748b] px-1.5 py-0.5 rounded">
                    SOON
                  </span>
                </div>
              ))}

              <div className="pt-1 mt-1 border-t border-[#f1f5f9]">
                <button
                  onClick={disconnectUser}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-red-600 hover:bg-red-50 font-semibold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Log out
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#e8edf3] rounded-2xl px-4 py-3 flex items-center gap-2 text-xs font-semibold text-[#111827] shadow-xs">
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
              {xp} XP earned
            </div>
          </aside>

          {/* Right Main Content (9 cols) */}
          <div className="lg:col-span-9 space-y-5">
            <div>
              <h1 className="text-2xl font-bold text-[#111827]">Profile</h1>
              <p className="text-xs text-[#64748b] mt-0.5">
                Manage your permanent SuiNS identity, recovery email, and PvP stats across BETTs.
              </p>
            </div>

            {/* Avatar Card */}
            <div className="bg-white border border-[#e8edf3] rounded-2xl p-5 space-y-3 shadow-xs">
              <div className="text-xs font-bold text-[#111827]">Avatar</div>
              <div className="flex flex-wrap items-center gap-4">
                {user.avatarDataUrl ? (
                  <img
                    src={user.avatarDataUrl}
                    alt="Avatar"
                    className="w-14 h-14 rounded-xl object-cover border border-[#e2e8f0]"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#f1f5f9] border border-[#e2e8f0] flex items-center justify-center text-[#64748b]">
                    <User className="w-6 h-6" />
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="inline-flex items-center gap-2 bg-[#2d4363] hover:bg-[#23354f] text-white text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer transition">
                    <Upload className="w-3.5 h-3.5" />
                    Upload
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </label>
                  <p className="text-[11px] text-[#64748b]">
                    PNG, JPG, GIF, WebP · Max 2 MB
                  </p>
                </div>
              </div>
            </div>

            {/* Permanent SuiNS Subname Card — One-Time Unique Claim Rule */}
            <div className="bg-white border border-[#e8edf3] rounded-2xl p-5 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#111827]">
                  Your SuiNS Identity (<code>.betts.sui</code>)
                </div>
                {user.handleClaimed ? (
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <Lock className="w-3 h-3" />
                    Claimed & Locked Forever
                  </span>
                ) : (
                  <span className="text-[10.5px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                    One-time permanent claim
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div
                  className={`flex-1 flex items-center border rounded-xl px-3.5 ${
                    user.handleClaimed
                      ? 'bg-[#f8fafc] border-[#e2e8f0] text-[#475569]'
                      : 'bg-white border-[#cbd5e1] focus-within:border-[#2d4363]'
                  }`}
                >
                  <input
                    value={user.handleClaimed ? user.handle.replace('.betts.sui', '') : nameInput}
                    disabled={user.handleClaimed}
                    onChange={(e) => {
                      setNameInput(e.target.value)
                      setNameFeedback(null)
                    }}
                    placeholder="choose-unique-name"
                    className="w-full py-2.5 text-sm bg-transparent outline-none disabled:cursor-not-allowed"
                  />
                  <span className="text-xs font-semibold text-[#64748b] whitespace-nowrap">
                    .betts.sui
                  </span>
                </div>

                <button
                  type="button"
                  disabled={user.handleClaimed || isTaken || cleanCandidate.length < 3}
                  onClick={handleClaimName}
                  className="px-5 py-2.5 rounded-xl bg-[#2d4363] hover:bg-[#23354f] text-white text-xs font-semibold whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  {user.handleClaimed ? 'Locked' : 'Claim Forever'}
                </button>
              </div>

              {isTaken && (
                <div className="text-xs text-red-600 font-medium">
                  "{cleanCandidate}.betts.sui" is already claimed by another player and cannot be reused.
                </div>
              )}

              {nameFeedback && (
                <div
                  className={`text-xs font-medium ${
                    nameFeedback.ok ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {nameFeedback.msg}
                </div>
              )}

              <p className="text-[11px] text-[#64748b]">
                Each account can claim <strong>only one</strong> <code>.betts.sui</code> name. Once claimed, it cannot be changed or reused by anyone else. Identity only — never send Solana/Tron assets directly to a SuiNS name.
              </p>
            </div>

            {/* Email Card */}
            <div className="bg-white border border-[#e8edf3] rounded-2xl p-5 space-y-3 shadow-xs">
              <div className="text-xs font-bold text-[#111827]">Email address</div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="you@example.com"
                  className="flex-1 border border-[#cbd5e1] rounded-xl px-3.5 py-2.5 text-sm bg-[#f8fafc] outline-none focus:border-[#2d4363]"
                />
                <button
                  type="button"
                  onClick={handleSaveEmail}
                  className="px-5 py-2.5 rounded-xl bg-[#2d4363] hover:bg-[#23354f] text-white text-xs font-semibold cursor-pointer transition"
                >
                  Save
                </button>
              </div>
              {emailSaved ? (
                <div className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Saved for account recovery & dispute notifications.
                </div>
              ) : (
                <p className="text-[11px] text-[#64748b]">
                  Used for account recovery, dispute window alerts, and important updates only.
                </p>
              )}
            </div>

            {/* Statistics Row (4 cards) */}
            <div className="space-y-3 pt-1">
              <h2 className="text-sm font-bold text-[#111827]">Statistics</h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white border border-[#e8edf3] rounded-2xl p-4 shadow-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                    Rooms & Games
                  </div>
                  <div className="text-xl font-bold text-[#111827] mt-1.5">
                    {user.gamesPlayed ?? 2}
                  </div>
                </div>
                <div className="bg-white border border-[#e8edf3] rounded-2xl p-4 shadow-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                    Total Staked
                  </div>
                  <div className="text-xl font-bold text-[#111827] mt-1.5">
                    ${(user.totalWageredUsdc ?? 20).toFixed(2)}
                  </div>
                </div>
                <div className="bg-white border border-[#e8edf3] rounded-2xl p-4 shadow-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                    Staked Today
                  </div>
                  <div className="text-xl font-bold text-[#111827] mt-1.5">
                    ${user.limits.stakedTodayUsdc.toFixed(2)}
                  </div>
                </div>
                <div className="bg-white border border-[#e8edf3] rounded-2xl p-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                      Rake + Host Rebate
                    </span>
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <div className="text-xl font-bold text-emerald-700 mt-1.5">
                    +${(user.cashbackEarnedUsdc + user.creatorEarningsUsdc).toFixed(2)}
                  </div>
                </div>
              </div>
            </div>

            {/* Tips Sent & Favorites (Image 2 reference) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-[#e8edf3] rounded-2xl p-5 shadow-xs">
                <h3 className="text-sm font-bold text-[#111827]">Tips Sent</h3>
                <div className="py-8 text-center space-y-2">
                  <div className="w-10 h-10 mx-auto rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Gift className="w-5 h-5" />
                  </div>
                  <p className="text-xs text-[#64748b]">You haven&apos;t sent any room tips yet.</p>
                </div>
              </div>

              <div className="bg-white border border-[#e8edf3] rounded-2xl p-5 shadow-xs">
                <h3 className="text-sm font-bold text-[#111827]">Your Favorites</h3>
                <div className="py-8 text-center space-y-2">
                  <div className="w-10 h-10 mx-auto rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
                    <Star className="w-5 h-5" />
                  </div>
                  <p className="text-xs text-[#64748b]">You haven&apos;t favorited any games or rooms yet.</p>
                  <Link
                    to="/arena"
                    className="inline-block text-xs font-semibold text-[#2d4363] hover:underline"
                  >
                    Browse PvP Games →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
