import { CheckCircle2, Zap } from 'lucide-react'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'

export function XpPage() {
  const { user, openAuthModal, claimDailyXp } = useBetts()

  const xp = user.xp ?? 0
  const level = user.level ?? Math.floor(xp / 500) + 1
  const streak = user.streakDays ?? 0
  const best = user.bestStreakDays ?? 0
  const xpInLevel = xp % 500
  const xpToNext = 500 - xpInLevel
  const progressPct = Math.min(100, Math.round((xpInLevel / 500) * 100))

  const today = new Date().toISOString().slice(0, 10)
  const claimedToday = user.lastDailyClaimDate === today
  const todayReward = 100 + Math.min(claimedToday ? Math.max(0, streak - 1) : streak, 6) * 25
  const history = user.xpHistory ?? []

  const handleClaim = () => {
    if (!user.connected) {
      openAuthModal('signup')
      return
    }
    claimDailyXp()
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 sm:px-6 pt-10 pb-20 space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">XP</h1>
          <p className="text-xs text-[#64748b] mt-1">
            Claim once a day to keep your streak and level up.
          </p>
        </div>

        {/* Level & Streak Card */}
        <div className="bg-white border border-[#e8edf3] rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748b]">
                Level
              </div>
              <div className="text-3xl font-bold text-[#111827] mt-0.5">{level}</div>
            </div>

            <div className="flex items-center gap-6 text-right">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">XP</div>
                <div className="text-sm font-bold text-[#111827] mt-0.5">{xp}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Streak</div>
                <div className="text-sm font-bold text-[#111827] mt-0.5">{streak}d</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Best</div>
                <div className="text-sm font-bold text-[#111827] mt-0.5">{best}d</div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#64748b]">
              <span>{xpInLevel} / 500 XP</span>
              <span>{xpToNext} XP to next level</span>
            </div>
            <div className="h-2 w-full bg-[#eef2f6] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2d4363] rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Daily Check-In Card */}
        <div className="bg-white border border-[#e8edf3] rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748b]">
                Daily Check-In
              </div>
              <h2 className="text-lg font-bold text-[#111827] mt-0.5">Claim your XP</h2>
              <p className="text-xs text-[#64748b] mt-0.5">
                One claim per day (UTC). Keep the streak alive for bigger rewards.
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-amber-500 fill-amber-400" />
            </div>
          </div>

          <div className="bg-[#f8fafc] border border-[#e8edf3] rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Today&apos;s Reward
              </div>
              <div className="text-xl font-bold text-[#111827] mt-0.5">
                +{todayReward} <span className="text-xs font-semibold text-[#64748b]">XP</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Streak</div>
              <div className="text-lg font-bold text-[#111827] mt-0.5">
                {streak} <span className="text-xs font-medium text-[#64748b]">day{streak === 1 ? '' : 's'}</span>
              </div>
            </div>
          </div>

          {claimedToday ? (
            <div className="space-y-2">
              <div className="w-full py-3 px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Claimed today
                </span>
                <span className="text-[11px] font-mono text-emerald-700">Next claim tomorrow (UTC)</span>
              </div>
              <p className="text-xs font-medium text-emerald-700">
                +{todayReward} XP claimed. See you tomorrow!
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleClaim}
              className="w-full py-3 rounded-xl bg-[#2d4363] hover:bg-[#23354f] text-white text-xs font-bold shadow-sm transition cursor-pointer"
            >
              Claim +{todayReward} XP
            </button>
          )}
        </div>

        {/* Recent Claims */}
        <div className="bg-white border border-[#e8edf3] rounded-2xl p-6 space-y-3 shadow-xs">
          <h3 className="text-sm font-bold text-[#111827]">Recent claims</h3>
          {history.length === 0 ? (
            <p className="text-xs text-[#64748b]">No claims yet. Claim your first daily XP above.</p>
          ) : (
            <div className="space-y-2.5">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between py-2 border-b border-[#f1f5f9] last:border-none"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#111827]">{item.label}</div>
                    <div className="text-[11px] text-[#64748b]">{item.dateLabel}</div>
                  </div>
                  <span className="text-xs font-bold text-emerald-700">+{item.amount} XP</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
