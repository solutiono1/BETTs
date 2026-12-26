import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Lock, Sparkles } from 'lucide-react'
import { Navbar } from '../components/Navbar'
import { useBetts } from '../context/BettsContext'
import { draftRoomFromBanter } from '../lib/aiClerk'
import type { AIDraftResult, ResolutionTier, RoomCategory } from '../types/betts'

const EXAMPLE_PROMPTS = [
  'Bet me ₦16,000 Arsenal bottle the league match tonight',
  'Bet me $25 2 to 1 SUI breaks $10 before Q3 2027',
  'Bet me $10 Chidi shows up late to our 9am lecture Friday',
]

export function CreateRoomPage() {
  const navigate = useNavigate()
  const { createRoomFromDraft, user, setWalletModalOpen } = useBetts()

  const [banter, setBanter] = useState('')
  const [draft, setDraft] = useState<AIDraftResult | null>(null)
  const [initialSide, setInitialSide] = useState<'YES' | 'NO'>('YES')
  const [lockOpeningStake, setLockOpeningStake] = useState(true)
  const [publishing, setPublishing] = useState(false)

  const handleDraft = (input?: string) => {
    const source = input ?? banter
    if (!source.trim()) return
    setBanter(source)
    setDraft(draftRoomFromBanter(source))
  }

  const handlePublish = async () => {
    if (!draft) return
    if (lockOpeningStake && !user.connected) {
      setWalletModalOpen(true)
      return
    }
    setPublishing(true)
    const created = await createRoomFromDraft(
      draft,
      lockOpeningStake ? initialSide : undefined,
      lockOpeningStake ? draft.suggestedStakeUsdc : undefined,
    )
    setPublishing(false)
    navigate(`/room/${created.id}`)
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pt-10 pb-20">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2d4363] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          AI Room Clerk · Referee Assistant
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] mt-1">
          Turn any group-chat argument into a fair, funded room.
        </h1>
        <p className="text-sm text-[#64748b] mt-2">
          Paste messy friend banter below. The AI Clerk drafts locked rules, flags ambiguity, and suggests a resolution source — it never acts as sole judge on subjective bets.
        </p>

        {/* Banter Input */}
        <div className="mt-6 betts-card p-6">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-2">
            Paste the argument or bet
          </label>
          <textarea
            rows={3}
            value={banter}
            onChange={(e) => setBanter(e.target.value)}
            placeholder='e.g. "Bet me ₦16,000 Arsenal bottle it tonight" or "Bet me $20 2:1 BTC hits $150k"'
            className="w-full bg-[#f8fafc] border border-[#e2e8f0] p-3.5 text-sm text-[#111827] outline-none focus:border-[#2d4363]"
          />

          <div className="flex flex-wrap gap-2 mt-3">
            {EXAMPLE_PROMPTS.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => handleDraft(ex)}
                className="text-[11px] px-3 py-1.5 border border-[#e2e8f0] text-[#475569] hover:border-[#2d4363] hover:text-[#2d4363] transition cursor-pointer"
              >
                {ex}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleDraft()}
            className="mt-4 btn-wallet px-6 py-3 text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Draft Clean Room Terms
          </button>
        </div>

        {/* Structured Draft Editor */}
        {draft && (
          <div className="mt-8 betts-card p-6 space-y-5 border-[#2d4363]/40">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#111827]">Review & Lock Room Terms</h2>
              <span className="text-[11px] font-semibold px-2.5 py-1 bg-[#f1f5f9] text-[#2d4363]">
                {draft.isPrivate ? 'Private Room · 0.5% Promo Rake' : 'Public Room · 1.0% Rake'}
              </span>
            </div>

            {draft.fundingNote && (
              <div className="text-xs bg-blue-50 border border-blue-200 text-[#1e3a8a] p-3">
                <strong>Funding Clerk Note:</strong> {draft.fundingNote}
              </div>
            )}

            {draft.ambiguityWarnings.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <AlertTriangle className="w-4 h-4" />
                  AI Clerk Ambiguity Flags (Review before locking)
                </div>
                {draft.ambiguityWarnings.map((w, idx) => (
                  <p key={idx} className="text-xs text-amber-900/90">
                    • {w}
                  </p>
                ))}
              </div>
            )}

            <div className="space-y-4 text-sm">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-1">
                  Clean Question
                </label>
                <input
                  value={draft.question}
                  onChange={(e) => setDraft({ ...draft, question: e.target.value })}
                  className="w-full border border-[#cbd5e1] px-3.5 py-2.5 bg-[#f8fafc] font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-1">
                    Category
                  </label>
                  <select
                    value={draft.category}
                    onChange={(e) => setDraft({ ...draft, category: e.target.value as RoomCategory })}
                    className="w-full border border-[#cbd5e1] px-3 py-2.5 bg-[#f8fafc]"
                  >
                    {(['Friend Rooms', 'Sports', 'World Cup', '$LOFI', 'Sui', 'Crypto'] as RoomCategory[]).map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-1">
                    Suggested Stake (USDC)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={draft.suggestedStakeUsdc}
                    onChange={(e) =>
                      setDraft({ ...draft, suggestedStakeUsdc: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full border border-[#cbd5e1] px-3 py-2.5 bg-[#f8fafc]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-1">
                    Room Visibility
                  </label>
                  <select
                    value={draft.isPrivate ? 'private' : 'public'}
                    onChange={(e) => setDraft({ ...draft, isPrivate: e.target.value === 'private' })}
                    className="w-full border border-[#cbd5e1] px-3 py-2.5 bg-[#f8fafc]"
                  >
                    <option value="private">Private Friend Room (0.5% rake)</option>
                    <option value="public">Public Market Room (1.0% rake)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-1">
                    Deadline ({draft.timezone})
                  </label>
                  <input
                    type="datetime-local"
                    value={draft.deadlineIso}
                    onChange={(e) => setDraft({ ...draft, deadlineIso: e.target.value })}
                    className="w-full border border-[#cbd5e1] px-3 py-2.5 bg-[#f8fafc]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-1">
                    Resolution Tier
                  </label>
                  <select
                    value={draft.resolutionTier}
                    onChange={(e) =>
                      setDraft({ ...draft, resolutionTier: e.target.value as ResolutionTier })
                    }
                    className="w-full border border-[#cbd5e1] px-3 py-2.5 bg-[#f8fafc]"
                  >
                    <option value="Objective Oracle / API">Objective Oracle / API</option>
                    <option value="Mutual Friend Agreement">Mutual Friend Agreement</option>
                    <option value="Named Group Resolver">Named Group Resolver</option>
                    <option value="Evidence + 24h Dispute Window">Evidence + 24h Dispute Window</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-1">
                  Resolution Source (Locked on Walrus)
                </label>
                <textarea
                  rows={2}
                  value={draft.resolutionSource}
                  onChange={(e) => setDraft({ ...draft, resolutionSource: e.target.value })}
                  className="w-full border border-[#cbd5e1] px-3 py-2 bg-[#f8fafc] text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748b] mb-1">
                  Void Rules (0% Rake, 100% Refund)
                </label>
                <textarea
                  rows={2}
                  value={draft.voidRules}
                  onChange={(e) => setDraft({ ...draft, voidRules: e.target.value })}
                  className="w-full border border-[#cbd5e1] px-3 py-2 bg-[#f8fafc] text-xs"
                />
              </div>
            </div>

            {/* Optional Creator Opening Stake */}
            <div className="border-t border-[#e8edf3] pt-4 space-y-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer">
                <input
                  type="checkbox"
                  checked={lockOpeningStake}
                  onChange={(e) => setLockOpeningStake(e.target.checked)}
                />
                Lock my opening stake (${draft.suggestedStakeUsdc.toFixed(2)} Testnet USDC) when creating room
              </label>

              {lockOpeningStake && (
                <div className="grid grid-cols-2 gap-3 max-w-xs">
                  <button
                    type="button"
                    onClick={() => setInitialSide('YES')}
                    className={`py-2 text-xs font-semibold cursor-pointer ${
                      initialSide === 'YES' ? 'btn-yes-active border-[1.5px] border-[#2d4363]' : 'btn-yes'
                    }`}
                  >
                    Lock YES
                  </button>
                  <button
                    type="button"
                    onClick={() => setInitialSide('NO')}
                    className={`py-2 text-xs font-semibold cursor-pointer ${
                      initialSide === 'NO' ? 'btn-no-active border-[1.5px] border-[#111827]' : 'btn-no'
                    }`}
                  >
                    Lock NO
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={publishing}
              onClick={handlePublish}
              className="w-full btn-wallet py-3.5 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {publishing ? (
                'Anchoring Rules on Walrus & Deploying Escrow...'
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Lock Rules on Walrus & Create Room
                </>
              )}
            </button>

            <div className="text-[11px] text-[#64748b] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Host earns 20% of pot rake when settled · 0% fee on voided rooms.
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
