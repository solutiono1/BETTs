import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import cors from 'cors'
import express, { type Response } from 'express'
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
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2))
}

// Live SSE subscribers for real-time room chat & stake updates
const sseClients = new Set<Response>()
function broadcastEvent(type: string, payload: unknown) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`
  for (const res of sseClients) {
    res.write(msg)
  }
}

const app = express()
app.use(cors())
app.use(express.json({ limit: '2mb' }))

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'betts-server',
    network: 'sui-testnet',
    llmEnabled: Boolean(process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY),
    roomsCount: db.rooms.length,
  })
})

// Real-time Server-Sent Events stream (Toops-style live updates)
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.write(`event: connected\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`)
  sseClients.add(res)
  req.on('close', () => sseClients.delete(res))
})

// Sui Testnet Relayer status & auto-faucet
app.get('/api/sui/status', async (_req, res) => {
  const status = await getSuiRelayerStatus()
  res.json(status)
})

app.post('/api/sui/faucet', async (_req, res) => {
  const result = await ensureRelayerFunded()
  const status = await getSuiRelayerStatus()
  res.json({ ...result, status })
})

app.post('/api/sui/create-room', async (req, res) => {
  const { question, category, isPrivate, rulesWalrusBlobId, rulesHashHex, deadlineMs } = req.body ?? {}
  if (!question || !rulesWalrusBlobId || !rulesHashHex) {
    res.status(400).json({ onChain: false, error: 'Missing required room anchor fields.' })
    return
  }
  const result = await createRoomOnChain({
    question: String(question),
    category: String(category || 'Custom'),
    isPrivate: Boolean(isPrivate),
    rulesWalrusBlobId: String(rulesWalrusBlobId),
    rulesHashHex: String(rulesHashHex),
    deadlineMs: Number(deadlineMs) || Date.now() + 86_400_000,
  })
  res.json(result)
})

app.post('/api/sui/place-bet', async (req, res) => {
  const { roomObjectId, side, amountMist } = req.body ?? {}
  if (!roomObjectId || (side !== 'YES' && side !== 'NO')) {
    res.status(400).json({ onChain: false, error: 'Missing roomObjectId or side.' })
    return
  }
  const result = await placeBetOnChain({
    roomObjectId: String(roomObjectId),
    side,
    amountMist: amountMist ? Number(amountMist) : undefined,
  })
  res.json(result)
})

app.post('/api/sui/anchor-receipt', async (req, res) => {
  const { roomId, outcome, rulesWalrusBlobId, rulesHashHex } = req.body ?? {}
  if (!roomId || !outcome) {
    res.status(400).json({ onChain: false, error: 'Missing roomId or outcome.' })
    return
  }
  const result = await anchorReceiptOnChain({
    roomId: String(roomId),
    outcome: String(outcome),
    rulesWalrusBlobId: String(rulesWalrusBlobId || 'walrus-local'),
    rulesHashHex: String(rulesHashHex || '0'.repeat(64)),
  })
  res.json(result)
})

// Permanent SuiNS handle registry check & claim (sponsored Sui Testnet Move call)
app.get('/api/handles', (_req, res) => {
  res.json({ claimedHandles: db.claimedHandles })
})

app.post('/api/handles/claim', async (req, res) => {
  const clean = String(req.body?.prefix ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  if (clean.length < 3 || clean.length > 20) {
    res.status(400).json({ ok: false, error: 'Handle must be 3–20 lowercase letters/numbers.' })
    return
  }
  if (db.claimedHandles.includes(clean)) {
    res.status(409).json({ ok: false, error: `"${clean}.betts.sui" is already claimed.` })
    return
  }
  db.claimedHandles.push(clean)
  saveDb()
  const onChainResult = await claimHandleOnChain(clean)
  res.json({
    ok: true,
    handle: `${clean}.betts.sui`,
    ...onChainResult,
  })
})

// Server-side Walrus Testnet pinning (avoids browser CORS issues)
app.post('/api/walrus/pin', async (req, res) => {
  const payload = req.body?.payload ?? {}
  const pinned = await pinJsonToWalrus(payload)
  res.json(pinned)
})

// Real BETTs Agent (AI Room Clerk) endpoint: safety screen + canonical duplicate check + LLM/fallback draft
app.post('/api/clerk/draft', async (req, res) => {
  const rawIntent = String(req.body?.intent ?? '').trim()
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
  const llmDraft = await draftWithOptionalLLM(rawIntent)

  res.json({
    ok: true,
    usedLLM: Boolean(llmDraft),
    duplicateMatch,
    llmDraft,
  })
})

// Sync / persist rooms & chat messages across sessions
app.get('/api/rooms', (_req, res) => {
  res.json({ rooms: db.rooms, tips: db.tips })
})

app.post('/api/rooms/sync', (req, res) => {
  const room = req.body?.room
  if (!room?.id) {
    res.status(400).json({ ok: false, error: 'Missing room payload.' })
    return
  }
  const idx = db.rooms.findIndex((r) => r.id === room.id)
  if (idx >= 0) db.rooms[idx] = room
  else db.rooms.unshift(room)
  saveDb()
  broadcastEvent('room_updated', room)
  res.json({ ok: true, room })
})

// Lookup room by invite code
app.get('/api/rooms/code/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase()
  const found = db.rooms.find((r) => String(r.inviteCode || '').toUpperCase() === code)
  if (!found) {
    res.status(404).json({ ok: false, error: 'No room found for that invite code.' })
    return
  }
  res.json({ ok: true, room: found })
})

// 0%-fee in-room P2P Gift / Tip
app.post('/api/rooms/:id/tip', (req, res) => {
  const { from, to, amountUsdc, note } = req.body ?? {}
  const amt = Number(amountUsdc)
  if (!from || !to || !Number.isFinite(amt) || amt <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid tip parameters.' })
    return
  }
  const tip = {
    id: `tip-${crypto.randomBytes(4).toString('hex')}`,
    roomId: req.params.id,
    from: String(from),
    to: String(to),
    amountUsdc: Math.round(amt * 100) / 100,
    note: String(note || 'GG!'),
    createdAt: new Date().toISOString(),
  }
  db.tips.unshift(tip)
  saveDb()
  broadcastEvent('room_tip', tip)
  res.json({ ok: true, tip, feeUsdc: 0 })
})

// Live PvP Game Room Chat (SSE multi-tab sync — "Chat everywhere")
app.get('/api/games/:code/chat', (req, res) => {
  const code = String(req.params.code || '').toUpperCase()
  const list = db.gameChats?.[code] ?? []
  res.json({ messages: list })
})

app.post('/api/games/:code/chat', (req, res) => {
  const code = String(req.params.code || '').toUpperCase()
  const sender = String(req.body?.sender || 'guest.betts.sui')
  const text = String(req.body?.text || '').trim().slice(0, 280)
  const isSystem = Boolean(req.body?.isSystem)
  if (!text) {
    res.status(400).json({ ok: false, error: 'Empty message.' })
    return
  }
  if (!db.gameChats) db.gameChats = {}
  if (!db.gameChats[code]) db.gameChats[code] = []
  const msg: GameChatMsg = {
    id: `gmsg-${crypto.randomBytes(4).toString('hex')}`,
    roomCode: code,
    sender,
    text,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    isSystem,
  }
  db.gameChats[code].push(msg)
  if (db.gameChats[code].length > 80) {
    db.gameChats[code] = db.gameChats[code].slice(-80)
  }
  saveDb()
  broadcastEvent('game_chat', msg)
  res.json({ ok: true, message: msg })
})

// === Phase C1: Sui Seal Threshold-Encrypted Picks ===
app.post('/api/seal/encrypt', (req, res) => {
  const { roomCode, playerHandle, secretPick } = req.body ?? {}
  if (!roomCode || !playerHandle || secretPick === undefined) {
    res.status(400).json({ ok: false, error: 'Missing roomCode, playerHandle, or secretPick.' })
    return
  }
  const envelope = encryptSealedPick({
    roomCode: String(roomCode),
    playerHandle: String(playerHandle),
    secretPick: String(secretPick),
  })
  res.json({ ok: true, envelope })
})

app.post('/api/seal/lock', (req, res) => {
  const roomCode = String(req.body?.roomCode ?? '')
  if (!roomCode) {
    res.status(400).json({ ok: false, error: 'Missing roomCode.' })
    return
  }
  const locked = lockSealedRoom(roomCode)
  res.json({ ok: true, ...locked })
})

app.get('/api/seal/decrypt/:code', (req, res) => {
  const result = decryptSealedRoomPicks(req.params.code)
  if (!result.approved) {
    res.status(403).json({ ok: false, ...result })
    return
  }
  res.json({ ok: true, ...result })
})

// === Phase C2: Sui Nautilus TEE Verifiable Off-Chain Referee Oracle ===
app.get('/api/nautilus/enclave', (_req, res) => {
  res.json({ ok: true, ...getEnclaveInfo() })
})

app.post('/api/nautilus/attest', async (req, res) => {
  const { eventId, question, category, sourceUrl, proposedOutcome } = req.body ?? {}
  if (!eventId || !question) {
    res.status(400).json({ ok: false, error: 'Missing eventId or question.' })
    return
  }
  const attestation = await generateNautilusAttestation({
    eventId: String(eventId),
    question: String(question),
    category: String(category || 'Custom'),
    sourceUrl: sourceUrl ? String(sourceUrl) : undefined,
    proposedOutcome:
      proposedOutcome === 'YES' || proposedOutcome === 'NO' || proposedOutcome === 'VOID'
        ? proposedOutcome
        : undefined,
  })
  res.json({ ok: true, attestation })
})

// === Phase C3: Circle CCTP Native Cross-Chain USDC to Sui ===
app.get('/api/cctp/routes', (_req, res) => {
  res.json({ ok: true, routes: CCTP_ROUTES })
})

app.post('/api/cctp/intent', (req, res) => {
  const { sourceChainId, amountUsdc, userHandle, suiRecipientAddress } = req.body ?? {}
  const amt = Number(amountUsdc)
  if (!sourceChainId || !Number.isFinite(amt) || amt <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid sourceChainId or amountUsdc.' })
    return
  }
  const intent = createCctpDepositIntent({
    sourceChainId: String(sourceChainId),
    amountUsdc: amt,
    userHandle: String(userHandle || 'guest.betts.sui'),
    suiRecipientAddress: String(suiRecipientAddress || '0x0'),
  })
  res.json({ ok: true, intent })
})

app.get('/api/cctp/attestation/:domain/:txHash', async (req, res) => {
  const domain = Number(req.params.domain)
  const txHash = String(req.params.txHash || '')
  if (!Number.isFinite(domain) || !txHash) {
    res.status(400).json({ ok: false, error: 'Invalid domain or txHash.' })
    return
  }
  const result = await lookupCircleIrisAttestation(domain, txHash)
  res.json({ ok: true, ...result })
})

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`BETTs API + SSE server running on http://localhost:${PORT}`)
  })
}

export default app
