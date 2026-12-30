import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowUp, Headphones, Lock, Sparkles, X } from 'lucide-react'
import { useBetts } from '../context/BettsContext'
import { draftRoomFromBanter } from '../lib/aiClerk'
import { callClerkDraftApi, type DuplicateMatch } from '../lib/api'
import type { AIDraftResult } from '../types/betts'

interface ChatItem {
  id: string
  role: 'user' | 'bot'
  text: string
  draft?: AIDraftResult
  duplicate?: DuplicateMatch | null
  blocked?: boolean
  usedLLM?: boolean
}

export function FloatingClerkChat() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, rooms, createRoomFromDraft, openAuthModal } = useBetts()

  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'clerk' | 'support'>('clerk')
  const [email, setEmail] = useState(user.email || '')
  const [input, setInput] = useState('')
  const [drafting, setDrafting] = useState(false)
  const [creating, setCreating] = useState(false)

  const defaultClerkGreeting = (handle: string): ChatItem[] => [
    {
      id: 'c-1',
      role: 'bot',
      text: `Hey ${handle} — drop any bet with your friends (e.g. "Bet me $10 Arsenal win tonight") and I will draft clean, locked rules.`,
    },
  ]

  const storageKey = user.connected ? `betts_clerk_chat_${user.handle}` : ''

  const [clerkMsgs, setClerkMsgs] = useState<ChatItem[]>(() => {
    if (!user.connected) return defaultClerkGreeting('there')
    try {
      const saved = localStorage.getItem(`betts_clerk_chat_${user.handle}`)
      if (saved) return JSON.parse(saved) as ChatItem[]
    } catch {
      // ignore
    }
    return defaultClerkGreeting(user.handle)
  })

  // Reload per-account chat thread whenever active user account changes
  useEffect(() => {
    if (!user.connected) {
      setClerkMsgs(defaultClerkGreeting('there'))
      return
    }
    try {
      const saved = localStorage.getItem(`betts_clerk_chat_${user.handle}`)
      if (saved) {
        setClerkMsgs(JSON.parse(saved) as ChatItem[])
        return
      }
    } catch {
      // ignore
    }
    setClerkMsgs(defaultClerkGreeting(user.handle))
  }, [user.connected, user.handle])

  // Persist per-account chat history locally
  useEffect(() => {
    if (!storageKey) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(clerkMsgs.slice(-40)))
    } catch {
      // ignore
    }
  }, [storageKey, clerkMsgs])

  const [supportMsgs, setSupportMsgs] = useState<ChatItem[]>([
    {
      id: 's-1',
      role: 'bot',
      text: 'BETTs Care here. Ask about deposits, disputes, SuiNS names, or payouts.',
    },
  ])

  // Keep landing hero clean and avoid duplicating on /create
  if (pathname === '/' || pathname === '/create') return null

  const activeMsgs = tab === 'clerk' ? clerkMsgs : supportMsgs

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text || drafting) return
    setInput('')

    if (tab === 'clerk') {
      if (!user.connected) {
        openAuthModal('signup')
        return
      }
      const userMsg: ChatItem = { id: `u-${Date.now()}`, role: 'user', text }
      setClerkMsgs((prev) => [...prev, userMsg])
      setDrafting(true)

      const canonical = rooms
        .filter((r) => !r.isPrivate)
        .map((r) => ({ id: r.id, question: r.question, category: r.category, inviteCode: r.inviteCode }))

      const remainingCap = Math.max(0, user.limits.dailyStakeCapUsdc - user.limits.stakedTodayUsdc)
      const serverRes = await callClerkDraftApi(text, canonical, {
        handle: user.handle,
        balanceUsdc: user.testnetUsdcBalance,
        remainingDailyCapUsdc: remainingCap,
      })
      if (serverRes?.blocked && serverRes.safetyFlags?.length) {
        setClerkMsgs((prev) => [
          ...prev,
          {
            id: `b-${Date.now() + 1}`,
            role: 'bot',
            text: serverRes.safetyFlags!.join(' '),
            blocked: true,
          },
        ])
        setDrafting(false)
        return
      }

      const baseDraft = draftRoomFromBanter(text)
      const mergedDraft: AIDraftResult =
        serverRes?.llmDraft && typeof serverRes.llmDraft.question === 'string'
          ? { ...baseDraft, ...(serverRes.llmDraft as Partial<AIDraftResult>) }
          : baseDraft

      const capWarnings: string[] = []
      if (mergedDraft.suggestedStakeUsdc > user.testnetUsdcBalance) {
        capWarnings.push(`Warning: $${mergedDraft.suggestedStakeUsdc} exceeds your $${user.testnetUsdcBalance.toFixed(2)} balance.`)
      }
      if (mergedDraft.suggestedStakeUsdc > remainingCap) {
        capWarnings.push(`Warning: exceeds your $${remainingCap.toFixed(2)} remaining daily cap.`)
      }
      const warnSuffix = capWarnings.length ? ` · ${capWarnings.join(' ')}` : ''

      setClerkMsgs((prev) => [
        ...prev,
        {
          id: `b-${Date.now() + 1}`,
          role: 'bot',
          text: `Drafted${serverRes?.usedLLM ? ' (Live LLM)' : ''}: "${mergedDraft.question}" · $${mergedDraft.suggestedStakeUsdc} USDC · ${mergedDraft.resolutionTier}. Void: ${mergedDraft.voidRules}${warnSuffix}`,
          draft: mergedDraft,
          duplicate: serverRes?.duplicateMatch ?? null,
          usedLLM: Boolean(serverRes?.usedLLM),
        },
      ])
      setDrafting(false)
    } else {
      const lower = text.toLowerCase()
      let reply = 'Got it — a BETTs specialist will follow up shortly. For disputes, open the room and tap Raise Dispute.'
      if (/deposit|fund|usdc|ngn|solana|tron/i.test(lower)) {
        reply = 'Tap the Wallet icon top-right → Cross-Chain / On-Ramp to get a live quote in native Sui USDC.'
      } else if (/name|suins|username/i.test(lower)) {
        reply = 'Each account claims one permanent .betts.sui name in Profile. Once claimed, it cannot be changed or reused.'
      } else if (/fee|rake|payout|void/i.test(lower)) {
        reply = 'Private rooms: 0.5% rake · Public: 1% · Pocket Dice: 0% · Voided rooms refund 100%.'
      }
      setSupportMsgs((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text },
        { id: `b-${Date.now() + 1}`, role: 'bot', text: reply },
      ])
    }
  }

  const handleLaunchDraft = async (draft: AIDraftResult) => {
    setCreating(true)
    const room = await createRoomFromDraft(draft)
    setCreating(false)
    setOpen(false)
    navigate(`/room/${room.id}`)
  }

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Clerk & Support"
          className="w-13 h-13 rounded-2xl bg-[#2d4363] hover:bg-[#23354f] text-white shadow-xl flex items-center justify-center transition hover:scale-105 cursor-pointer"
        >
          {/* Image 1 speech bubble with 3 dots */}
          <svg viewBox="0 0 28 28" fill="none" className="w-7 h-7">
            <path
              d="M14 4C8.48 4 4 7.86 4 12.6C4 14.95 5.1 17.07 6.9 18.62L5.6 23.2L10.35 21.1C11.5 21.43 12.73 21.6 14 21.6C19.52 21.6 24 17.74 24 13C24 8.26 19.52 4 14 4Z"
              fill="currentColor"
            />
            <circle cx="10" cy="12.8" r="1.4" fill="#2d4363" />
            <circle cx="14" cy="12.8" r="1.4" fill="#2d4363" />
            <circle cx="18" cy="12.8" r="1.4" fill="#2d4363" />
          </svg>
        </button>
      ) : (
        <div className="w-[340px] sm:w-[370px] h-[500px] max-h-[82vh] bg-white border border-[#e2e8f0] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header with seamless AI Clerk ↔ Support switcher (Image 2 inspired) */}
          <div className="px-4 py-3 border-b border-[#edf1f6] flex items-center justify-between gap-2 bg-[#f8fafc]">
            <div className="flex items-center gap-2">
              <img src="/betts-logo.png" alt="BETTs" className="w-6 h-6 object-contain" />
              <div className="inline-flex bg-[#e2e8f0]/80 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setTab('clerk')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                    tab === 'clerk' ? 'bg-[#2d4363] text-white shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  AI Clerk
                </button>
                <button
                  type="button"
                  onClick={() => setTab('support')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                    tab === 'support' ? 'bg-[#2d4363] text-white shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  <Headphones className="w-3 h-3" />
                  Care
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[#94a3b8] hover:text-[#111827] p-1 cursor-pointer"
              aria-label="Close chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
            {tab === 'clerk' && !user.connected ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-3">
                <div className="w-10 h-10 rounded-2xl bg-[#f1f5f9] text-[#2d4363] flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="text-sm font-bold text-[#111827]">Personal AI Room Clerk</div>
                <p className="text-xs text-[#64748b]">
                  Sign in to unlock your private per-account AI Clerk thread, rule drafting, and Walrus room locking.
                </p>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="btn-wallet px-5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Sign in / Sign up Free
                </button>
              </div>
            ) : (
              activeMsgs.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#2d4363] text-white'
                      : m.blocked
                        ? 'bg-red-50 border border-red-200 text-red-800 font-semibold'
                        : 'bg-[#f1f5f9] text-[#111827]'
                  }`}
                >
                  {m.text}
                </div>
                {m.duplicate && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      navigate(`/room/${m.duplicate!.id}`)
                    }}
                    className="mt-1.5 px-3 py-1 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold hover:bg-amber-100 cursor-pointer"
                  >
                    Similar public market exists → Open {m.duplicate.inviteCode || 'Pool'}
                  </button>
                )}
                {m.draft && (
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => handleLaunchDraft(m.draft!)}
                    className="mt-1.5 px-3.5 py-1.5 rounded-xl bg-[#111827] hover:bg-[#2d4363] text-white text-[11px] font-semibold transition cursor-pointer"
                  >
                    {creating ? 'Locking on Walrus...' : 'Lock Rules & Open Room →'}
                  </button>
                )}
              </div>
            ))
            )}
          </div>

          {/* Composer matching Image 2 (optional email row in Care + message input + circular up arrow) */}
          <form onSubmit={handleSend} className="p-3 border-t border-[#edf1f6] bg-white">
            <div className="border border-[#cbd5e1] focus-within:border-[#2d4363] rounded-2xl overflow-hidden bg-[#f8fafc]">
              {tab === 'support' && !user.connected && (
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="w-full px-3.5 py-2 text-xs bg-transparent border-b border-[#e2e8f0] outline-none text-[#111827]"
                />
              )}
              <div className="flex items-center gap-2 px-3 py-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={tab === 'clerk' ? 'Bet me $10 Arsenal win...' : 'Message BETTs Care...'}
                  className="flex-1 text-xs bg-transparent outline-none text-[#111827]"
                />
                <button
                  type="submit"
                  aria-label="Send"
                  className="w-7 h-7 rounded-full bg-[#2d4363] hover:bg-[#111827] text-white flex items-center justify-center shrink-0 transition cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
