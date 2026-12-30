import crypto from 'node:crypto'

const WALRUS_PUBLISHER = 'https://publisher.walrus-testnet.walrus.space'
const WALRUS_AGGREGATOR = 'https://aggregator.walrus-testnet.walrus.space'

export function sha256Hex(payload: string): string {
  return `0x${crypto.createHash('sha256').update(payload).digest('hex')}`
}

export async function pinJsonToWalrus(obj: Record<string, unknown>) {
  const canonicalJson = JSON.stringify(obj, null, 2)
  const rulesHash = sha256Hex(canonicalJson)

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const res = await fetch(`${WALRUS_PUBLISHER}/v1/blobs?epochs=1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: canonicalJson,
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (res.ok) {
      const data = (await res.json()) as {
        newlyCreated?: { blobObject?: { blobId?: string } }
        alreadyCertified?: { blobId?: string }
      }
      const blobId = data?.newlyCreated?.blobObject?.blobId ?? data?.alreadyCertified?.blobId
      if (blobId) {
        return {
          blobId,
          rulesHash,
          aggregatorUrl: `${WALRUS_AGGREGATOR}/v1/blobs/${blobId}`,
          liveTestnet: true,
        }
      }
    }
  } catch {
    // Graceful fallback if public testnet publisher is rate-limited
  }

  const blobId = `walrus_${rulesHash.slice(2, 22)}`
  return {
    blobId,
    rulesHash,
    aggregatorUrl: `${WALRUS_AGGREGATOR}/v1/blobs/${blobId}`,
    liveTestnet: false,
  }
}

export function checkSafetyPolicy(text: string): string[] {
  const flags: string[] = []
  const lower = text.toLowerCase()
  if (/\b(kill|suicide|self[- ]?harm|hurt|assassinate|bomb)\b/i.test(lower)) {
    flags.push('PROHIBITED: Markets involving violence or self-harm are strictly blocked.')
  }
  if (/\b(doxx|harass|minor|underage|child|kid)\b/i.test(lower)) {
    flags.push('PROHIBITED: Markets involving minors or harassment/doxxing are strictly blocked.')
  }
  if (/\b(my own exam|cheat|steal|illegal)\b/i.test(lower)) {
    flags.push('PROHIBITED: Illegal acts or academic cheating cannot be listed.')
  }
  return flags
}

export function findCanonicalDuplicate(
  query: string,
  canonicalRooms: Array<{ id?: unknown; question?: unknown; category?: unknown; inviteCode?: unknown }>,
) {
  const stopWords = new Set(['will', 'the', 'before', 'after', 'this', 'that', 'with', 'from', 'bet', 'me', 'usdc'])
  const tokens = query
    .slice(0, 500)
    .toLowerCase()
    .replace(/[^a-z0-9\s$]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w))

  if (tokens.length === 0) return null

  let best: { id: string; question: string; category: string; inviteCode: string; score: number } | null = null
  for (const room of canonicalRooms.slice(0, 100)) {
    if (!room || typeof room.question !== 'string' || typeof room.id !== 'string') continue
    const rLower = room.question.toLowerCase()
    const hits = tokens.filter((t) => rLower.includes(t)).length
    const score = hits / Math.max(2, tokens.length)
    if (hits >= 2 && score >= 0.45 && (!best || score > best.score)) {
      best = {
        id: room.id,
        question: room.question,
        category: typeof room.category === 'string' ? room.category : 'Custom',
        inviteCode: typeof room.inviteCode === 'string' ? room.inviteCode : '',
        score,
      }
    }
  }
  return best
}

export interface ClerkUserContext {
  handle?: string
  balanceUsdc?: number
  remainingDailyCapUsdc?: number
}

export async function draftWithOptionalLLM(
  rawIntent: string,
  userCtx?: ClerkUserContext,
): Promise<Record<string, unknown> | null> {
  const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY
  if (!apiKey) return null

  const endpoint = process.env.OPENROUTER_API_KEY
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.openai.com/api/v1/chat/completions'
  const model = process.env.LLM_MODEL || (process.env.OPENROUTER_API_KEY ? 'openai/gpt-4o-mini' : 'gpt-4o-mini')

  const ctxLine = userCtx?.handle
    ? ` Signed-in user: ${userCtx.handle}, available Testnet USDC balance: $${Number(userCtx.balanceUsdc ?? 0).toFixed(2)}, remaining daily Responsible Play cap: $${Number(userCtx.remainingDailyCapUsdc ?? 100).toFixed(2)}. If suggestedStakeUsdc exceeds their balance or remaining daily cap, include a clear warning in ambiguityWarnings.`
    : ''

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are BETTs AI Room Clerk. Convert messy friend bet banter into a strict JSON object with keys: question, category (one of: Friend Rooms, Sports, Crypto, Sui, $LOFI, Mentions, Attention, Accountability), suggestedStakeUsdc (number), suggestedOddsLabel, resolutionTier (Objective Oracle / API | Mutual Friend Agreement | Named Group Resolver | Evidence + 24h Dispute Window), resolutionSource, voidRules, ambiguityWarnings (string[]). Never act as sole judge on subjective bets.' +
              ctxLine,
          },
          { role: 'user', content: rawIntent.slice(0, 500) },
        ],
      }),
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (!res.ok) return null
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> }
    const content = data?.choices?.[0]?.message?.content
    if (!content) return null
    return JSON.parse(content) as Record<string, unknown>
  } catch {
    return null
  }
}
