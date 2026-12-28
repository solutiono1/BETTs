import { useEffect, useState } from 'react'
import { Check, Copy, Gift, MessageSquare, Send } from 'lucide-react'
import { useBetts } from '../context/BettsContext'
import { API_BASE } from '../lib/api'

interface ChatMsg {
  id: string
  roomCode: string
  sender: string
  text: string
  timestamp: string
  isSystem?: boolean
}

interface GameRoomChatProps {
  roomCode: string
  gameName: string
  opponentHandle?: string
}

export function GameRoomChat({ roomCode, gameName, opponentHandle = 'tunde.betts.sui' }: GameRoomChatProps) {
  const { user, openAuthModal, adjustGameBalance } = useBetts()
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'sys-init',
      roomCode,
      sender: 'BETTs Escrow',
      text: `${gameName} room ${roomCode} live. Share code to play & banter in real time.`,
      timestamp: 'Live',
      isSystem: true,
    },
  ])
  const [input, setInput] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    fetch(`${API_BASE}/api/games/${roomCode}/chat`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { messages?: ChatMsg[] } | null) => {
        if (!active || !data?.messages?.length) return
        setMessages((prev) => [prev[0], ...data.messages!])
      })
      .catch(() => {})

    let es: EventSource | null = null
    try {
      es = new EventSource(`${API_BASE}/api/stream`)
      es.addEventListener('game_chat', (evt) => {
        try {
          const msg = JSON.parse((evt as MessageEvent).data) as ChatMsg
          if (msg.roomCode !== roomCode) return
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
        } catch {
          // ignore
        }
      })
    } catch {
      // ignore offline
    }
    return () => {
      active = false
      es?.close()
    }
  }, [roomCode])

  const sendMessage = async (textOverride?: string, isSystem = false) => {
    const clean = (textOverride ?? input).trim()
    if (!clean) return
    if (!user.connected && !isSystem) {
      openAuthModal('signup')
      return
    }
    if (!textOverride) setInput('')

    const localMsg: ChatMsg = {
      id: `local-${Date.now()}`,
      roomCode,
      sender: isSystem ? 'BETTs Gift (0% Fee)' : user.handle,
      text: clean,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isSystem,
    }

    try {
      const res = await fetch(`${API_BASE}/api/games/${roomCode}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender: localMsg.sender, text: clean, isSystem }),
      })
      if (!res.ok) {
        setMessages((prev) => [...prev, localMsg])
      }
    } catch {
      setMessages((prev) => [...prev, localMsg])
    }
  }

  const handleTip = () => {
    const res = adjustGameBalance(-1, 15)
    if (!res.ok) return
    void sendMessage(`${user.handle} tipped $1.00 USDC (0% fee) to ${opponentHandle} · GG!`, true)
  }

  const copyCode = () => {
    navigator.clipboard?.writeText(roomCode).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="border border-[#e2e8f0] rounded-2xl bg-white flex flex-col h-[380px] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#e8edf3] flex items-center justify-between gap-2 bg-[#f8fafc]">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#111827]">
          <MessageSquare className="w-3.5 h-3.5 text-[#2d4363]" />
          Room Chat
          <span className="w-2 h-2 rounded-full bg-emerald-500 ml-0.5" title="Live SSE sync" />
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={copyCode}
            className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold bg-white border border-[#cbd5e1] px-2 py-1 rounded-lg text-[#334155] hover:border-[#2d4363] cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            {roomCode}
          </button>
          <button
            type="button"
            onClick={handleTip}
            className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 px-2 py-1 rounded-lg hover:bg-emerald-100 cursor-pointer"
          >
            <Gift className="w-3 h-3" />
            Tip $1
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`px-3 py-2 rounded-xl ${
              m.isSystem
                ? 'bg-[#f1f5f9] text-[#475569] border border-[#e2e8f0]'
                : m.sender === user.handle
                  ? 'bg-[#2d4363] text-white ml-6'
                  : 'bg-[#f8fafc] text-[#111827] border border-[#e8edf3] mr-6'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] opacity-75 mb-0.5 font-semibold">
              <span>{m.sender}</span>
              <span>{m.timestamp}</span>
            </div>
            <div className="leading-snug">{m.text}</div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          void sendMessage()
        }}
        className="p-2.5 border-t border-[#e8edf3] flex items-center gap-2 bg-white"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Talk trash or call rematch..."
          className="flex-1 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-xs text-[#111827] outline-none focus:border-[#2d4363]"
        />
        <button
          type="submit"
          className="w-8 h-8 rounded-xl bg-[#2d4363] text-white flex items-center justify-center hover:opacity-90 cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  )
}
