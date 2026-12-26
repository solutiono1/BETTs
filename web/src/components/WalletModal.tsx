import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Mail,
  Send,
  Shield,
  Sparkles,
  X,
} from 'lucide-react'
import { useBetts } from '../context/BettsContext'

export function WalletModal() {
  const {
    user,
    claimedHandles,
    walletModalOpen,
    authModalMode,
    setWalletModalOpen,
    openAuthModal,
    signInWithProvider,
    withdrawUsdc,
    disconnectUser,
    claimTestnetUsdcFaucet,
    updateResponsibleLimits,
  } = useBetts()

  const [mode, setMode] = useState<'signin' | 'signup'>(authModalMode)
  const [walletTab, setWalletTab] = useState<'wallet' | 'withdraw' | 'limits'>('wallet')
  const [handleInput, setHandleInput] = useState('')
  const [emailInput, setEmailInput] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)

  // Withdraw state
  const [payoutAddr, setPayoutAddr] = useState('0x7a219f8c...91bc')
  const [editingAddr, setEditingAddr] = useState(false)
  const [withdrawAmt, setWithdrawAmt] = useState('10.00')
  const [receiveAsset, setReceiveAsset] = useState<'USDC' | 'SUI'>('USDC')
  const [withdrawMsg, setWithdrawMsg] = useState<{ ok: boolean; text: string } | null>(null)

  // Limits & Copy state
  const [capInput, setCapInput] = useState(String(user.limits.dailyStakeCapUsdc))
  const [faucetToast, setFaucetToast] = useState(false)
  const [copiedAddr, setCopiedAddr] = useState(false)

  useEffect(() => {
    setMode(authModalMode)
    setAuthError(null)
  }, [authModalMode, walletModalOpen])

  if (!walletModalOpen) return null

  const cleanCandidate = handleInput.toLowerCase().replace(/[^a-z0-9]/g, '')
  const handleTaken = mode === 'signup' && cleanCandidate.length >= 3 && claimedHandles.includes(cleanCandidate)
  const initials = (user.handle.split('.')[0] || 'BT').slice(0, 2).toUpperCase()

  const handleProviderAuth = (provider: 'Google (zkLogin)' | 'Email (zkLogin)' | 'Telegram') => {
    setAuthError(null)
    const chosen = mode === 'signup' ? handleInput : ''
    const res = signInWithProvider(provider, chosen)
    if (!res.ok) {
      setAuthError(res.error ?? 'Could not sign in.')
    }
  }

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const inferred = mode === 'signup' ? handleInput : ''
    const res = signInWithProvider('Email (zkLogin)', inferred)
    if (!res.ok) setAuthError(res.error ?? 'Could not sign in.')
  }

  const handleFaucet = () => {
    claimTestnetUsdcFaucet()
    setFaucetToast(true)
    setTimeout(() => setFaucetToast(false), 2200)
  }

  const handleCopyAddress = () => {
    navigator.clipboard?.writeText(user.address)
    setCopiedAddr(true)
    setTimeout(() => setCopiedAddr(false), 1800)
  }

  const handleWithdraw = () => {
    const res = withdrawUsdc(parseFloat(withdrawAmt) || 0, payoutAddr)
    if (!res.ok) {
      setWithdrawMsg({ ok: false, text: res.error ?? 'Withdrawal failed.' })
    } else {
      setWithdrawMsg({ ok: true, text: `Sent $${(parseFloat(withdrawAmt) || 0).toFixed(2)} as ${receiveAsset} (Tx ${res.txDigest?.slice(0, 14)}...)` })
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[4px] flex items-center justify-center p-4"
      onClick={() => setWalletModalOpen(false)}
    >
      <div
        className="bg-white w-full max-w-[420px] border border-[#e2e8f0] rounded-2xl shadow-2xl p-6 relative max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => setWalletModalOpen(false)}
          className="absolute top-4 right-4 text-[#94a3b8] hover:text-[#111827] p-1 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {!user.connected ? (
          <div>
            <div className="flex items-center gap-2.5">
              <img src="/betts-logo.png" alt="BETTs" className="w-9 h-9 object-contain" />
              <div>
                <h2 className="text-lg font-bold text-[#111827] leading-tight">
                  {mode === 'signup' ? 'Create your BETTs account' : 'Welcome back to BETTs'}
                </h2>
                <p className="text-[11.5px] text-[#64748b]">
                  No wallet extensions. Instant $0 gas Sui account.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 bg-[#f1f5f9] p-1 rounded-xl mt-5">
              <button
                type="button"
                onClick={() => {
                  setMode('signin')
                  openAuthModal('signin')
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#64748b] hover:text-[#111827]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup')
                  openAuthModal('signup')
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#64748b] hover:text-[#111827]'
                }`}
              >
                Sign up
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-1.5">
                    Claim permanent username (one-time)
                  </label>
                  <div className="flex items-center border border-[#cbd5e1] rounded-xl bg-[#f8fafc] focus-within:border-[#2d4363] px-3">
                    <input
                      value={handleInput}
                      onChange={(e) => {
                        setHandleInput(e.target.value)
                        setAuthError(null)
                      }}
                      className="w-full py-2.5 text-sm bg-transparent outline-none text-[#111827]"
                      placeholder="yourname"
                    />
                    <span className="text-xs font-semibold text-[#64748b] whitespace-nowrap">
                      .betts.sui
                    </span>
                  </div>
                  {handleTaken ? (
                    <p className="text-[11px] text-red-600 mt-1 font-medium">
                      "{cleanCandidate}.betts.sui" is already taken. Try another name.
                    </p>
                  ) : cleanCandidate.length >= 3 ? (
                    <p className="text-[11px] text-emerald-700 mt-1 font-medium">
                      ✓ {cleanCandidate}.betts.sui is available (locked permanently on claim).
                    </p>
                  ) : (
                    <p className="text-[11px] text-[#64748b] mt-1">
                      Can only be claimed once and cannot be changed or reused.
                    </p>
                  )}
                </div>
              )}

              {authError && (
                <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={handleTaken}
                onClick={() => handleProviderAuth('Google (zkLogin)')}
                className="w-full bg-[#2d4363] hover:bg-[#23354f] text-white py-3 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2.5 shadow-sm transition disabled:opacity-50 cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                  <path d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.71 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.1 14.69 3.2 12.17 3.2 7.12 3.2 3.04 7.28 3.04 12.5s4.08 9.3 9.13 9.3c5.27 0 8.77-3.71 8.77-8.93 0-.6-.06-1.06-.14-1.77z" />
                </svg>
                {mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}
              </button>

              <button
                type="button"
                disabled={handleTaken}
                onClick={() => handleProviderAuth('Telegram')}
                className="w-full border border-[#cbd5e1] hover:border-[#111827] py-2.5 px-4 rounded-xl text-sm font-semibold text-[#111827] hover:bg-[#f8fafc] flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4 text-[#2d4363]" />
                {mode === 'signup' ? 'Sign up with Telegram' : 'Continue with Telegram'}
              </button>

              <div className="flex items-center gap-3 text-[11px] text-[#94a3b8]">
                <div className="h-px flex-1 bg-[#e2e8f0]" />
                <span>or with email</span>
                <div className="h-px flex-1 bg-[#e2e8f0]" />
              </div>

              <form onSubmit={handleEmailSubmit} className="flex gap-2">
                <div className="flex-1 flex items-center border border-[#cbd5e1] rounded-xl bg-[#f8fafc] px-3">
                  <Mail className="w-4 h-4 text-[#94a3b8] mr-2 shrink-0" />
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full py-2.5 text-sm bg-transparent outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={handleTaken}
                  className="px-4 py-2.5 bg-[#111827] hover:bg-[#1f2937] text-white text-xs font-semibold rounded-xl whitespace-nowrap disabled:opacity-50 cursor-pointer"
                >
                  {mode === 'signup' ? 'Join' : 'Sign in'}
                </button>
              </form>

              <div className="bg-[#f8fafc] border border-[#e8edf3] rounded-xl p-3 text-[11px] text-[#64748b] flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-[#2d4363] shrink-0 mt-0.5" />
                <span>
                  Powered invisibly by <strong>Sui zkLogin + Sponsored Gas</strong>. New accounts start with{' '}
                  <strong>$250.00 free Testnet USDC</strong>.
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Header matching Image 3 & 4 */}
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#111827]">Wallet</h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                sui testnet
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#2d4363] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#111827] truncate">{user.handle}</div>
                <div className="text-[11px] font-mono text-[#64748b] truncate">sui:{user.address}</div>
              </div>
            </div>

            {/* Tabs: Wallet | Withdraw | Limits */}
            <div className="grid grid-cols-3 bg-[#f1f5f9] p-1 rounded-xl">
              {(['wallet', 'withdraw', 'limits'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setWalletTab(tab)}
                  className={`py-2 text-xs font-semibold rounded-lg capitalize transition cursor-pointer ${
                    walletTab === tab
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#64748b] hover:text-[#111827]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {walletTab === 'wallet' && (
              <div className="space-y-3.5">
                <div className="bg-[#f8fafc] border border-[#e8edf3] rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                      Balance
                    </div>
                    <div className="text-2xl font-bold text-[#111827] mt-0.5">
                      ${user.testnetUsdcBalance.toFixed(2)}{' '}
                      <span className="text-xs font-semibold text-[#64748b]">USDC</span>
                    </div>
                  </div>
                  <button
                    onClick={handleFaucet}
                    className="btn-yes px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    +$100 Free
                  </button>
                </div>

                {faucetToast && (
                  <div className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> +$100.00 Testnet USDC credited.
                  </div>
                )}

                <div className="bg-[#f8fafc] border border-[#e8edf3] rounded-xl p-4 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                    Sui Deposit Address
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-white border border-[#e2e8f0] rounded-lg px-3 py-2">
                    <span className="text-xs font-mono text-[#2d4363] truncate">{user.address}</span>
                    <button
                      onClick={handleCopyAddress}
                      className="text-xs font-semibold text-[#111827] hover:text-[#2d4363] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedAddr ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedAddr ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {['Solana CCTP', 'Base CCTP', 'Tron USDT', 'USDG', 'NGN Bank'].map((rail) => (
                      <Link
                        key={rail}
                        to="/deposit"
                        onClick={() => setWalletModalOpen(false)}
                        className="text-[10.5px] font-semibold px-2.5 py-1 rounded-md bg-white border border-[#e2e8f0] text-[#475569] hover:border-[#2d4363] hover:text-[#2d4363]"
                      >
                        {rail}
                      </Link>
                    ))}
                  </div>
                  <Link
                    to="/deposit"
                    onClick={() => setWalletModalOpen(false)}
                    className="w-full btn-wallet py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 mt-1"
                  >
                    Cross-Chain / On-Ramp Quote
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}

            {walletTab === 'withdraw' && (
              <div className="space-y-4">
                <div className="bg-[#f8fafc] border border-[#e8edf3] rounded-xl p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                      Payout Destination
                    </div>
                    {editingAddr ? (
                      <input
                        value={payoutAddr}
                        onChange={(e) => setPayoutAddr(e.target.value)}
                        className="w-full mt-1 text-xs font-mono border border-[#cbd5e1] rounded px-2 py-1 bg-white"
                      />
                    ) : (
                      <div className="text-xs font-mono text-[#111827] truncate mt-0.5">{payoutAddr}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingAddr((v) => !v)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-[#e2e8f0] text-[#111827] cursor-pointer"
                  >
                    {editingAddr ? 'Done' : 'Change'}
                  </button>
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#64748b] mb-1.5">
                    Amount (USDC)
                  </label>
                  <div className="flex items-center border border-[#cbd5e1] rounded-xl bg-[#f8fafc] px-3.5">
                    <input
                      type="number"
                      min={1}
                      value={withdrawAmt}
                      onChange={(e) => setWithdrawAmt(e.target.value)}
                      className="w-full py-2.5 text-sm font-semibold bg-transparent outline-none"
                    />
                    <span className="text-xs font-bold text-[#64748b]">USDC</span>
                  </div>
                </div>

                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748b] mb-1.5">
                    Receive As
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['USDC', 'SUI'] as const).map((asset) => (
                      <button
                        key={asset}
                        type="button"
                        onClick={() => setReceiveAsset(asset)}
                        className={`py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          receiveAsset === asset
                            ? 'bg-[#2d4363] text-white border-[#2d4363]'
                            : 'bg-[#f8fafc] text-[#475569] border-[#e2e8f0]'
                        }`}
                      >
                        {asset} (Sui)
                      </button>
                    ))}
                  </div>
                </div>

                {withdrawMsg && (
                  <div
                    className={`text-xs p-2.5 rounded-lg border ${
                      withdrawMsg.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {withdrawMsg.text}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleWithdraw}
                  className="w-full bg-[#2d4363] hover:bg-[#23354f] text-white py-3 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Withdraw in {receiveAsset}
                </button>
                <div className="text-[11px] text-center text-[#64748b]">
                  Fee: $0.00 (Sponsored Gas) · Minimum: $1.00 USDC
                </div>
              </div>
            )}

            {walletTab === 'limits' && (
              <div className="border border-[#e2e8f0] rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2d4363]">
                  <Shield className="w-4 h-4" />
                  Responsible Play Limits
                </div>
                <div className="text-xs text-[#64748b]">
                  Staked today: <strong className="text-[#111827]">${user.limits.stakedTodayUsdc.toFixed(2)}</strong> / $
                  {user.limits.dailyStakeCapUsdc} daily cap
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={5}
                    max={500}
                    value={capInput}
                    onChange={(e) => setCapInput(e.target.value)}
                    className="w-28 border border-[#cbd5e1] rounded-lg px-2.5 py-1.5 text-sm bg-[#f8fafc]"
                  />
                  <button
                    onClick={() => updateResponsibleLimits(Number(capInput) || 150, user.limits.selfExcluded)}
                    className="border border-[#111827] rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-[#111827] hover:text-white transition cursor-pointer"
                  >
                    Update Cap
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() => updateResponsibleLimits(user.limits.dailyStakeCapUsdc, false, 24)}
                    className="text-xs border border-amber-500 text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5 font-medium cursor-pointer"
                  >
                    24h Cooling-Off
                  </button>
                  <button
                    onClick={() => updateResponsibleLimits(user.limits.dailyStakeCapUsdc, !user.limits.selfExcluded)}
                    className={`text-xs px-2.5 py-1.5 rounded-lg font-medium border cursor-pointer ${
                      user.limits.selfExcluded
                        ? 'bg-red-600 text-white border-red-600'
                        : 'border-red-300 text-red-700 bg-red-50'
                    }`}
                  >
                    {user.limits.selfExcluded ? 'Self-Exclusion Active (Undo)' : 'Enable Self-Exclusion'}
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-[#f1f5f9]">
              <button
                onClick={disconnectUser}
                className="text-xs font-semibold text-[#64748b] hover:text-red-600 px-3 py-1.5 rounded-lg border border-[#e2e8f0] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
