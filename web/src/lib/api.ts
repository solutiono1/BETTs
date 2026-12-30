export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000'

export async function fetchServerRooms() {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    const res = await fetch(`${API_BASE}/api/rooms`, { signal: controller.signal })
    clearTimeout(timer)
    if (res.ok) {
      const data = (await res.json()) as { rooms?: unknown[] }
      return Array.isArray(data.rooms) ? data.rooms : []
    }
  } catch {
    // offline fallback
  }
  return []
}

export interface DuplicateMatch {
  id: string
  question: string
  category: string
  inviteCode: string
  score: number
}

export interface ClerkApiResponse {
  ok: boolean
  blocked?: boolean
  safetyFlags?: string[]
  usedLLM?: boolean
  duplicateMatch?: DuplicateMatch | null
  llmDraft?: Record<string, unknown> | null
}

export async function callClerkDraftApi(
  intent: string,
  canonicalRooms: Array<{ id: string; question: string; category: string; inviteCode: string }>,
  userContext?: { handle: string; balanceUsdc: number; remainingDailyCapUsdc: number },
): Promise<ClerkApiResponse | null> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 9000)
    const res = await fetch(`${API_BASE}/api/clerk/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ intent, canonicalRooms, userContext }),
      signal: controller.signal,
    })
    clearTimeout(timer)
    return (await res.json()) as ClerkApiResponse
  } catch {
    return null
  }
}

export async function pinWalrusViaServer(payload: Record<string, unknown>) {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5500)
    const res = await fetch(`${API_BASE}/api/walrus/pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload }),
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (res.ok) return (await res.json()) as { blobId: string; rulesHash: string; aggregatorUrl: string; liveTestnet: boolean }
  } catch {
    // fallback handled by walrus.ts
  }
  return null
}

export async function syncRoomToServer(room: unknown) {
  try {
    await fetch(`${API_BASE}/api/rooms/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room }),
    })
  } catch {
    // non-blocking
  }
}

export async function sendTipToServer(roomId: string, from: string, to: string, amountUsdc: number, note: string) {
  try {
    await fetch(`${API_BASE}/api/rooms/${roomId}/tip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, amountUsdc, note }),
    })
  } catch {
    // non-blocking
  }
}

export interface OnChainResult {
  onChain: boolean
  txDigest?: string
  roomObjectId?: string
  userAddress?: string
  explorerTxUrl?: string
  explorerObjectUrl?: string
  explorerUrl?: string
  error?: string
}

export async function claimHandleOnChainApi(prefix: string): Promise<OnChainResult | null> {
  try {
    const res = await fetch(`${API_BASE}/api/handles/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix }),
    })
    if (res.ok) return (await res.json()) as OnChainResult
  } catch {
    // non-blocking
  }
  return null
}

export async function createRoomOnChainApi(params: {
  question: string
  category: string
  isPrivate: boolean
  rulesWalrusBlobId: string
  rulesHashHex: string
  deadlineMs: number
}): Promise<OnChainResult | null> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 9000)
    const res = await fetch(`${API_BASE}/api/sui/create-room`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (res.ok) return (await res.json()) as OnChainResult
  } catch {
    // non-blocking
  }
  return null
}

export async function placeBetOnChainApi(params: {
  roomObjectId: string
  side: 'YES' | 'NO'
  amountMist?: number
}): Promise<OnChainResult | null> {
  try {
    const res = await fetch(`${API_BASE}/api/sui/place-bet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    if (res.ok) return (await res.json()) as OnChainResult
  } catch {
    // non-blocking
  }
  return null
}

export async function anchorReceiptOnChainApi(params: {
  roomId: string
  outcome: string
  rulesWalrusBlobId: string
  rulesHashHex: string
}): Promise<OnChainResult | null> {
  try {
    const res = await fetch(`${API_BASE}/api/sui/anchor-receipt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    if (res.ok) return (await res.json()) as OnChainResult
  } catch {
    // non-blocking
  }
  return null
}
