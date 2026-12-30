import crypto from 'node:crypto'

export interface SealEnvelope {
  policyId: string
  roomCode: string
  playerHandle: string
  ciphertextHex: string
  ivHex: string
  authTagHex: string
  commitmentHash: string
  movePolicyTarget: string
  locked: boolean
  createdAt: string
}

// Closes B-04: no hardcoded public master secret in production
const IS_PROD = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)
const SEAL_ROOT_SECRET =
  process.env.SEAL_DEMO_SECRET ||
  (IS_PROD ? crypto.randomBytes(32).toString('hex') : crypto.randomBytes(32).toString('hex'))

const roomLockState = new Map<string, boolean>()
const roomLockTokens = new Map<string, string>()
const envelopesByRoom = new Map<string, SealEnvelope[]>()

function derivePolicyKey(policyId: string): Buffer {
  // HKDF-SHA256 key derivation (Closes B-04)
  return Buffer.from(
    crypto.hkdfSync('sha256', Buffer.from(SEAL_ROOT_SECRET, 'utf8'), Buffer.from(policyId, 'utf8'), Buffer.from('betts-seal-v2'), 32)
  )
}

export function encryptSealedPick(params: {
  roomCode: string
  playerHandle: string
  secretPick: string
}): { ok: true; envelope: SealEnvelope; lockToken: string } | { ok: false; error: string } {
  const roomCode = params.roomCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
  if (!roomCode) return { ok: false, error: 'Invalid roomCode.' }
  if (roomLockState.get(roomCode)) {
    return { ok: false, error: 'Room is already locked; no further encrypted picks accepted.' }
  }

  let lockToken = roomLockTokens.get(roomCode)
  if (!lockToken) {
    lockToken = crypto.randomBytes(16).toString('hex')
    roomLockTokens.set(roomCode, lockToken)
  }

  const policyId = `0x${crypto.createHash('sha256').update(`betts:seal:${roomCode}`).digest('hex').slice(0, 32)}`
  const key = derivePolicyKey(policyId)
  const iv = crypto.randomBytes(12)
  const aad = Buffer.from(`${policyId}:${roomCode}:${params.playerHandle}`, 'utf8')

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(aad)
  const encrypted = Buffer.concat([cipher.update(params.secretPick.slice(0, 128), 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()

  // Full 256-bit commitment binding all envelope parameters
  const commitmentHash = `0x${crypto
    .createHash('sha256')
    .update(`${policyId}:${params.playerHandle}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`)
    .digest('hex')}`

  const env: SealEnvelope = {
    policyId,
    roomCode,
    playerHandle: params.playerHandle,
    ciphertextHex: encrypted.toString('hex'),
    ivHex: iv.toString('hex'),
    authTagHex: authTag.toString('hex'),
    commitmentHash,
    movePolicyTarget: 'betts::seal_policy::seal_approve',
    locked: false,
    createdAt: new Date().toISOString(),
  }

  const list = envelopesByRoom.get(roomCode) ?? []
  if (list.length >= 20) {
    return { ok: false, error: 'Room pick capacity reached.' }
  }
  list.push(env)
  envelopesByRoom.set(roomCode, list)
  return { ok: true, envelope: env, lockToken }
}

export function lockSealedRoom(
  roomCodeRaw: string,
  providedLockToken: string,
): { ok: boolean; roomCode: string; locked?: boolean; picksCount?: number; error?: string } {
  const roomCode = roomCodeRaw.toUpperCase()
  const expectedToken = roomLockTokens.get(roomCode)
  if (!expectedToken || !providedLockToken) {
    return { ok: false, roomCode, error: 'Missing or invalid room lock authorization token.' }
  }
  const a = Buffer.from(expectedToken, 'utf8')
  const b = Buffer.from(providedLockToken, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, roomCode, error: 'Unauthorized room lock attempt.' }
  }

  roomLockState.set(roomCode, true)
  const list = envelopesByRoom.get(roomCode) ?? []
  for (const env of list) {
    env.locked = true
  }
  return { ok: true, roomCode, locked: true, picksCount: list.length }
}

/**
 * Evaluates the Sui Seal `seal_approve` rule: refuses decryption while room is OPEN,
 * verifies AES-GCM AAD inside try/catch, and releases picks only once locked.
 */
export function decryptSealedRoomPicks(roomCodeRaw: string): {
  approved: boolean
  error?: string
  picks?: Array<{ playerHandle: string; plaintextPick: string; commitmentHash: string; policyId: string }>
} {
  const roomCode = roomCodeRaw.toUpperCase()
  if (!roomLockState.get(roomCode)) {
    return {
      approved: false,
      error: 'Move abort ENoAccessRoomStillOpen (1): Seal key servers block decryption until room locks.',
    }
  }

  const list = envelopesByRoom.get(roomCode) ?? []
  try {
    const decrypted = list.map((env) => {
      const key = derivePolicyKey(env.policyId)
      const aad = Buffer.from(`${env.policyId}:${env.roomCode}:${env.playerHandle}`, 'utf8')
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(env.ivHex, 'hex'))
      decipher.setAAD(aad)
      decipher.setAuthTag(Buffer.from(env.authTagHex, 'hex'))
      const plain = Buffer.concat([
        decipher.update(Buffer.from(env.ciphertextHex, 'hex')),
        decipher.final(),
      ]).toString('utf8')
      return {
        playerHandle: env.playerHandle,
        plaintextPick: plain,
        commitmentHash: env.commitmentHash,
        policyId: env.policyId,
      }
    })
    return { approved: true, picks: decrypted }
  } catch {
    return { approved: false, error: 'Ciphertext authentication tag verification failed.' }
  }
}
