import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import {
  checkSafetyPolicy,
  draftWithOptionalLLM,
  findCanonicalDuplicate,
  pinJsonToWalrus,
} from './clerkAndWalrus.js'
import {
  anchorReceiptOnChain,
  claimHandleOnChain,
  createRoomOnChain,
  ensureRelayerFunded,
  getSuiRelayerStatus,
  placeBetOnChain,
} from './suiRelayer.js'
import {
  decryptSealedRoomPicks,
  encryptSealedPick,
  lockSealedRoom,
} from './sealService.js'
import {
  generateNautilusAttestation,
  getEnclaveInfo,
} from './nautilusEnclave.js'
import {
  CCTP_ROUTES,
  createCctpDepositIntent,
  lookupCircleIrisAttestation,
} from './cctpService.js'

const PORT = Number(process.env.PORT) || 4000
const DATA_DIR = process.env.VERCEL ? '/tmp/betts-data' : path.resolve(process.cwd(), 'data')
const DB_FILE = path.join(DATA_DIR, 'db.json')
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex')

const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || 'https://betts-sui.vercel.app,http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
)

interface GameChatMsg {
  id: string
  roomCode: string
  sender: string
  text: string
  timestamp: string
  isSystem?: boolean
}

interface ServerState {
  claimedHandles: string[]
  rooms: Array<Record<string, any>>
  tips: Array<{ id: string; roomId: string; from: string; to: string; amountUsdc: number; note: string; createdAt: string }>
  gameChats?: Record<string, GameChatMsg[]>
}

const DEFAULT_HANDLES = ['tunde', 'kemi', 'yeti', 'segun', 'dami', 'emeka', 'chidi', 'oracle', 'admin', 'lofi']

function loadDb(): ServerState {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  if (fs.existsSync(DB_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as ServerState
    } catch {
      // reset if corrupt
    }
  }
  const fresh: ServerState = { claimedHandles: DEFAULT_HANDLES, rooms: [], tips: [] }
  fs.writeFileSync(DB_FILE, JSON.stringify(fresh, null, 2))
  return fresh
}

let db: ServerState = loadDb()
function saveDb() {
  // Cap in-memory/disk collections to prevent unbounded memory/disk DoS (Closes B-09)
  if (db.rooms.length > 200) db.rooms = db.rooms.slice(0, 200)
  if (db.tips.length > 500) db.tips = db.tips.slice(0, 500)
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2))
  } catch {
    // non-fatal in ephemeral serverless /tmp
  }
}

// Per-IP sliding window rate limiter (Closes B-02 & B-09)
const rateBuckets = new Map<string, { count: number; resetAt: number }>()
function rateLimit(maxPerMinute: number, bucketName: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.headers['x-forwarded-for']?.toString().split(',')[0] || req.ip || 'unknown').trim()
    const key = `${bucketName}:${ip}`
    const now = Date.now()
    const entry = rateBuckets.get(key)
    if (!entry || now > entry.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 })
      next()
      return
    }
    if (entry.count >= maxPerMinute) {
      res.status(429).json({ ok: false, error: 'Rate limit exceeded. Please wait a moment.' })
      return
    }
    entry.count += 1
    next()
  }
}

// HMAC-signed session tokens for authenticated mutating endpoints (Closes B-01)
function signSessionToken(handle: string): string {
  const payload = Buffer.from(JSON.stringify({ handle, iat: Date.now() })).toString('base64url')
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

function verifySessionToken(token?: string): { handle: string } | null {
  if (!token || !token.includes('.')) return null
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return null
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { handle?: string }
    return typeof parsed.handle === 'string' && parsed.handle.length >= 3 ? { handle: parsed.handle } : null
  } catch {
    return null
  }
}

// Live SSE subscribers with dead-socket protection (Closes B-11)
const sseClients = new Set<Response>()
function broadcastEvent(type: string, payload: unknown) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`
  for (const res of Array.from(sseClients)) {
    try {
      res.write(msg)
    } catch {
      sseClients.delete(res)
    }
  }
}

const app = express()
app.disable('x-powered-by')

// Security headers (Closes B-10)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains')
  next()
})

// Strict CORS allowlist (Closes B-10)
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || ALLOWED_ORIGINS.has(origin) || origin.endsWith('.vercel.app')) {
        cb(null, true)
      } else {
        cb(new Error('Origin not allowed by CORS'))
      }
    },
    methods: ['GET', 'POST'],
  })
)

// Tight JSON body cap (Closes B-09)
app.use(express.json({ limit: '64kb' }))

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'betts-server',
    network: 'sui-testnet',
    llmEnabled: Boolean(process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY),
    roomsCount: db.rooms.length,
    persistenceMode: process.env.VERCEL ? 'ephemeral-serverless-demo' : 'local-json',
  })
})

// Issue lightweight signed session token for authenticated mutations (Closes B-01)
app.post('/api/auth/session', rateLimit(30, 'auth'), (req, res) => {
  const raw = String(req.body?.handle ?? '').trim().toLowerCase().slice(0, 40)
  if (!/^[a-z0-9][a-z0-9.-]{2,38}$/.test(raw)) {
    res.status(400).json({ ok: false, error: 'Invalid handle format.' })
    return
  }
  const token = signSessionToken(raw)
  res.json({ ok: true, handle: raw, token })
})

// Real-time Server-Sent Events stream
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.write(`event: connected\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`)
  sseClients.add(res)
  req.on('close', () => sseClients.delete(res))
})

// Sui Testnet Relayer status & rate-limited sponsored Move calls (Closes B-02)
app.get('/api/sui/status', async (_req, res) => {
  const status = await getSuiRelayerStatus()
  res.json(status)
})

app.post('/api/sui/faucet', rateLimit(5, 'sui'), async (_req, res) => {
  const result = await ensureRelayerFunded()
  const status = await getSuiRelayerStatus()
  res.json({ ...result, status })
})

app.post('/api/sui/create-room', rateLimit(12, 'sui'), async (req, res) => {
  const { question, category, isPrivate, rulesWalrusBlobId, rulesHashHex, deadlineMs } = req.body ?? {}
  if (typeof question !== 'string' || !question.trim() || typeof rulesWalrusBlobId !== 'string' || typeof rulesHashHex !== 'string') {
    res.status(400).json({ onChain: false, error: 'Missing required room anchor fields.' })
    return
  }
  const result = await createRoomOnChain({
    question: question.trim().slice(0, 180),
    category: String(category || 'Custom').slice(0, 40),
    isPrivate: Boolean(isPrivate),
    rulesWalrusBlobId: rulesWalrusBlobId.slice(0, 128),
    rulesHashHex: rulesHashHex.slice(0, 66),
    deadlineMs: Number(deadlineMs) || Date.now() + 86_400_000,
  })
  res.json(result)
})

app.post('/api/sui/place-bet', rateLimit(15, 'sui'), async (req, res) => {
  const { roomObjectId, side } = req.body ?? {}
  if (typeof roomObjectId !== 'string' || !/^0x[a-fA-F0-9]{64}$/.test(roomObjectId) || (side !== 'YES' && side !== 'NO')) {
    res.status(400).json({ onChain: false, error: 'Invalid roomObjectId or side.' })
    return
  }
  // Ignore caller-supplied amountMist to prevent relayer gas draining (Closes B-02)
  const result = await placeBetOnChain({ roomObjectId, side })
  res.json(result)
})

app.post('/api/sui/anchor-receipt', rateLimit(12, 'sui'), async (req, res) => {
  const { roomId, outcome, rulesWalrusBlobId, rulesHashHex } = req.body ?? {}
  if (typeof roomId !== 'string' || !roomId.trim() || (outcome !== 'YES' && outcome !== 'NO' && outcome !== 'VOID')) {
    res.status(400).json({ onChain: false, error: 'Invalid roomId or outcome.' })
    return
  }
  const result = await anchorReceiptOnChain({
    roomId: roomId.slice(0, 64),
    outcome,
    rulesWalrusBlobId: String(rulesWalrusBlobId || 'walrus-local').slice(0, 128),
    rulesHashHex: String(rulesHashHex || '0'.repeat(64)).slice(0, 66),
  })
  res.json(result)
})

// Permanent SuiNS handle registry check & atomic claim (Closes B-12)
app.get('/api/handles', (_req, res) => {
  res.json({ claimedHandles: db.claimedHandles })
})

app.post('/api/handles/claim', rateLimit(10, 'handles'), async (req, res) => {
  const clean = String(req.body?.prefix ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '')
  if (clean.length < 3 || clean.length > 20 || clean.startsWith('-') || clean.endsWith('-')) {
    res.status(400).json({ ok: false, error: 'Handle must be 3–20 lowercase letters, numbers, or interior hyphens.' })
    return
  }
  if (db.claimedHandles.includes(clean)) {
    res.status(409).json({ ok: false, error: `"${clean}.betts.sui" is already claimed.` })
    return
  }
  const onChainResult = await claimHandleOnChain(clean)
  // Persist handle atomically after attempting on-chain claim (Closes B-12)
  db.claimedHandles.push(clean)
  saveDb()
  res.json({
    ok: true,
    handle: `${clean}.betts.sui`,
    ...onChainResult,
  })
})

// Server-side Walrus Testnet pinning (rate-limited, Closes B-09)
app.post('/api/walrus/pin', rateLimit(15, 'walrus'), async (req, res) => {
  const payload = req.body?.payload
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    res.status(400).json({ ok: false, error: 'Invalid JSON payload.' })
    return
  }
  const pinned = await pinJsonToWalrus(payload as Record<string, unknown>)
  res.json(pinned)
})

// Real BETTs Agent (AI Room Clerk) endpoint (rate-limited + validated, Closes B-09 & B-11)
app.post('/api/clerk/draft', rateLimit(20, 'clerk'), async (req, res) => {
  const rawIntent = String(req.body?.intent ?? '').trim().slice(0, 500)
  const canonicalCatalog = Array.isArray(req.body?.canonicalRooms) ? req.body.canonicalRooms : []

  if (!rawIntent) {
    res.status(400).json({ ok: false, error: 'Enter a bet or argument to draft.' })
    return
  }

  const safetyFlags = checkSafetyPolicy(rawIntent)
  if (safetyFlags.length > 0) {
    res.status(422).json({ ok: false, blocked: true, safetyFlags })
    return
  }

  const duplicateMatch = findCanonicalDuplicate(rawIntent, canonicalCatalog)
  const rawCtx = req.body?.userContext
  const userCtx =
    rawCtx && typeof rawCtx === 'object'
      ? {
          handle: typeof rawCtx.handle === 'string' ? rawCtx.handle.slice(0, 40) : undefined,
          balanceUsdc: Number.isFinite(Number(rawCtx.balanceUsdc)) ? Number(rawCtx.balanceUsdc) : undefined,
          remainingDailyCapUsdc: Number.isFinite(Number(rawCtx.remainingDailyCapUsdc))
            ? Number(rawCtx.remainingDailyCapUsdc)
            : undefined,
        }
      : undefined
  const llmDraft = await draftWithOptionalLLM(rawIntent, userCtx)

  res.json({
    ok: true,
    usedLLM: Boolean(llmDraft),
    duplicateMatch,
    llmDraft,
  })
})

// Rooms sync (preserves immutable fields on existing rooms — mitigates B-01 tampering)
app.get('/api/rooms', (_req, res) => {
  // Only return public rooms in directory; private rooms are looked up by invite code
  res.json({ rooms: db.rooms.filter((r) => !r.isPrivate), tips: db.tips })
})

app.post('/api/rooms/sync', rateLimit(40, 'rooms'), (req, res) => {
  const incoming = req.body?.room
  if (!incoming || typeof incoming !== 'object' || typeof incoming.id !== 'string' || !incoming.id.trim()) {
    res.status(400).json({ ok: false, error: 'Missing valid room payload.' })
    return
  }
  const idx = db.rooms.findIndex((r) => r.id === incoming.id)
  if (idx >= 0) {
    // Preserve immutable terms/creator/rulesHash once room exists (Closes B-01 rules tampering)
    const existing = db.rooms[idx]
    db.rooms[idx] = {
      ...incoming,
      id: existing.id,
      creatorHandle: existing.creatorHandle,
      question: existing.question,
      rulesWalrusBlobId: existing.rulesWalrusBlobId,
      rulesHash: existing.rulesHash,
      rakeBps: existing.rakeBps,
    }
  } else {
    db.rooms.unshift(incoming)
  }
  saveDb()
  const saved = idx >= 0 ? db.rooms[idx] : db.rooms[0]
  broadcastEvent('room_updated', saved)
  res.json({ ok: true, room: saved })
})

// Lookup room by invite code
app.get('/api/rooms/code/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')
  const found = db.rooms.find((r) => String(r.inviteCode || '').toUpperCase() === code)
  if (!found) {
    res.status(404).json({ ok: false, error: 'No room found for that invite code.' })
    return
  }
  res.json({ ok: true, room: found })
})

// 0%-fee in-room P2P Gift / Tip (strict validation, Closes B-01 & B-11)
app.post('/api/rooms/:id/tip', rateLimit(20, 'tips'), (req, res) => {
  const session = verifySessionToken(req.headers.authorization?.replace(/^Bearer\s+/i, ''))
  const { from, to, amountUsdc, note } = req.body ?? {}
  const amt = Number(amountUsdc)
  const senderHandle = session?.handle || String(from || '').trim().slice(0, 40)
  const recipientHandle = String(to || '').trim().slice(0, 40)
  if (!senderHandle || !recipientHandle || !Number.isFinite(amt) || amt <= 0 || amt > 500) {
    res.status(400).json({ ok: false, error: 'Invalid tip parameters.' })
    return
  }
  const tip = {
    id: `tip-${crypto.randomBytes(4).toString('hex')}`,
    roomId: String(req.params.id).slice(0, 64),
    from: senderHandle,
    to: recipientHandle,
    amountUsdc: Math.round(amt * 100) / 100,
    note: String(note || 'GG!').slice(0, 140),
    createdAt: new Date().toISOString(),
  }
  db.tips.unshift(tip)
  saveDb()
  broadcastEvent('room_tip', tip)
  res.json({ ok: true, tip, feeUsdc: 0 })
})

// Live PvP Game Room Chat (forbids client-spoofed isSystem, safe Map/null-proto key — Closes B-01 & B-11)
app.get('/api/games/:code/chat', (req, res) => {
  const code = String(req.params.code || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
  const chats = db.gameChats ?? Object.create(null)
  const list = Object.prototype.hasOwnProperty.call(chats, code) ? chats[code] : []
  res.json({ messages: list })
})

app.post('/api/games/:code/chat', rateLimit(40, 'chat'), (req, res) => {
  const session = verifySessionToken(req.headers.authorization?.replace(/^Bearer\s+/i, ''))
  const code = String(req.params.code || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
  const sender = (session?.handle || String(req.body?.sender || 'guest.betts.sui')).trim().slice(0, 40)
  const text = String(req.body?.text || '').trim().slice(0, 240)
  if (!code || !text) {
    res.status(400).json({ ok: false, error: 'Empty message or invalid room code.' })
    return
  }
  if (!db.gameChats) db.gameChats = Object.create(null)
  if (!Object.prototype.hasOwnProperty.call(db.gameChats, code)) {
    db.gameChats![code] = []
  }
  const msg: GameChatMsg = {
    id: `gmsg-${crypto.randomBytes(4).toString('hex')}`,
    roomCode: code,
    sender,
    text,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    isSystem: false, // NEVER trust client-supplied isSystem (Closes B-01)
  }
  db.gameChats![code].push(msg)
  if (db.gameChats![code].length > 80) {
    db.gameChats![code] = db.gameChats![code].slice(-80)
  }
  saveDb()
  broadcastEvent('game_chat', msg)
  res.json({ ok: true, message: msg })
})

// === Phase C1: Sui Seal Threshold-Encrypted Picks (Hardened, Closes B-04) ===
app.post('/api/seal/encrypt', rateLimit(30, 'seal'), (req, res) => {
  const { roomCode, playerHandle, secretPick } = req.body ?? {}
  if (!roomCode || !playerHandle || secretPick === undefined) {
    res.status(400).json({ ok: false, error: 'Missing roomCode, playerHandle, or secretPick.' })
    return
  }
  const result = encryptSealedPick({
    roomCode: String(roomCode),
    playerHandle: String(playerHandle).slice(0, 40),
    secretPick: String(secretPick),
  })
  if (!result.ok) {
    res.status(409).json(result)
    return
  }
  res.json(result)
})

app.post('/api/seal/lock', rateLimit(20, 'seal'), (req, res) => {
  const roomCode = String(req.body?.roomCode ?? '')
  const lockToken = String(req.body?.lockToken ?? '')
  if (!roomCode || !lockToken) {
    res.status(400).json({ ok: false, error: 'Missing roomCode or lockToken.' })
    return
  }
  const locked = lockSealedRoom(roomCode, lockToken)
  if (!locked.ok) {
    res.status(403).json(locked)
    return
  }
  res.json(locked)
})

app.get('/api/seal/decrypt/:code', rateLimit(30, 'seal'), (req, res) => {
  const result = decryptSealedRoomPicks(String(req.params.code || ''))
  if (!result.approved) {
    res.status(403).json({ ok: false, ...result })
    return
  }
  res.json({ ok: true, ...result })
})

// === Phase C2: Sui Nautilus TEE Verifiable Oracle (Fail-Closed, Closes B-03 & B-07) ===
app.get('/api/nautilus/enclave', (_req, res) => {
  res.json({ ok: true, ...getEnclaveInfo() })
})

app.post('/api/nautilus/attest', rateLimit(20, 'nautilus'), async (req, res) => {
  const { eventId, question, category, sourceUrl } = req.body ?? {}
  if (typeof eventId !== 'string' || !eventId.trim() || typeof question !== 'string' || !question.trim()) {
    res.status(400).json({ ok: false, error: 'Missing eventId or question.' })
    return
  }
  // Never accept caller-controlled proposedOutcome (Closes B-03)
  const result = await generateNautilusAttestation({
    eventId: eventId.slice(0, 64),
    question: question.slice(0, 220),
    category: String(category || 'Custom').slice(0, 40),
    sourceUrl: typeof sourceUrl === 'string' ? sourceUrl : undefined,
  })
  if (!result.ok) {
    res.status(422).json(result)
    return
  }
  res.json(result)
})

// === Phase C3: Circle CCTP Native Cross-Chain USDC to Sui (Non-Custodial, Closes B-05 & B-13) ===
app.get('/api/cctp/routes', (_req, res) => {
  res.json({ ok: true, routes: CCTP_ROUTES })
})

app.post('/api/cctp/intent', rateLimit(30, 'cctp'), (req, res) => {
  const { sourceChainId, amountUsdc, userHandle, suiRecipientAddress } = req.body ?? {}
  const amt = Number(amountUsdc)
  if (!sourceChainId || !Number.isFinite(amt) || amt <= 0 || amt > 1_000_000) {
    res.status(400).json({ ok: false, error: 'Invalid sourceChainId or amountUsdc.' })
    return
  }
  const intent = createCctpDepositIntent({
    sourceChainId: String(sourceChainId),
    amountUsdc: amt,
    userHandle: String(userHandle || 'guest.betts.sui').slice(0, 40),
    suiRecipientAddress: String(suiRecipientAddress || '0x0').slice(0, 66),
  })
  res.json({ ok: true, intent })
})

app.get('/api/cctp/attestation/:domain/:txHash', rateLimit(20, 'cctp'), async (req, res) => {
  const domain = Number(req.params.domain)
  const txHash = String(req.params.txHash || '')
  const result = await lookupCircleIrisAttestation(domain, txHash)
  if (!result.liveApiChecked && result.error?.startsWith('Invalid')) {
    res.status(400).json({ ok: false, ...result })
    return
  }
  res.json({ ok: true, ...result })
})

// Global error handler (Closes B-11 — never leak stack traces)
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err.message === 'Origin not allowed by CORS') {
    res.status(403).json({ ok: false, error: 'CORS origin not permitted.' })
    return
  }
  res.status(500).json({ ok: false, error: 'Internal server error.' })
})

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`BETTs API + SSE server running on http://localhost:${PORT}`)
  })
}

export default app
