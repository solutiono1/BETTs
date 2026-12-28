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

// Per-room threshold master key derived deterministically for Testnet Seal policy simulation
// (In Mainnet production, Mysten Seal Key Servers hold Shamir shares and dry-run `betts::seal_policy::seal_approve`)
const SEAL_ROOT_SECRET =
  process.env.SEAL_DEMO_SECRET || 'betts-sui-seal-testnet-policy-v1-key-material'

const roomLockState = new Map<string, boolean>()
const envelopesByRoom = new Map<string, SealEnvelope[]>()

function derivePolicyKey(policyId: string): Buffer {
  return crypto.createHash('sha256').update(`${SEAL_ROOT_SECRET}:${policyId}`).digest()
}

export function encryptSealedPick(params: {
  roomCode: string
  playerHandle: string
  secretPick: string
}): SealEnvelope {
  const roomCode = params.roomCode.toUpperCase()
  const policyId = `0x${crypto.createHash('sha256').update(`betts:seal:${roomCode}`).digest('hex').slice(0, 32)}`
  const key = derivePolicyKey(policyId)
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(params.secretPick, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()

  const commitmentHash = `0x${crypto
    .createHash('sha256')
    .update(`${policyId}:${encrypted.toString('hex')}`)
    .digest('hex')
    .slice(0, 24)}`

  const env: SealEnvelope = {
    policyId,
    roomCode,
    playerHandle: params.playerHandle,
    ciphertextHex: encrypted.toString('hex'),
    ivHex: iv.toString('hex'),
    authTagHex: authTag.toString('hex'),
    commitmentHash,
    movePolicyTarget: 'betts::seal_policy::seal_approve',
    locked: roomLockState.get(roomCode) ?? false,
    createdAt: new Date().toISOString(),
  }

  const list = envelopesByRoom.get(roomCode) ?? []
  list.push(env)
  envelopesByRoom.set(roomCode, list)
  return env
}

export function lockSealedRoom(roomCodeRaw: string): { roomCode: string; locked: boolean; picksCount: number } {
  const roomCode = roomCodeRaw.toUpperCase()
  roomLockState.set(roomCode, true)
  const list = envelopesByRoom.get(roomCode) ?? []
  for (const env of list) {
    env.locked = true
  }
  return { roomCode, locked: true, picksCount: list.length }
}

/**
 * Evaluates the Sui Seal `seal_approve` rule: refuses decryption while room is OPEN,
 * and automatically releases decrypted picks once `locked === true` (zero reveal-griefing).
 */
export function decryptSealedRoomPicks(roomCodeRaw: string): {
  approved: boolean
  error?: string
  picks?: Array<{ playerHandle: string; plaintextPick: string; commitmentHash: string; policyId: string }>
} {
  const roomCode = roomCodeRaw.toUpperCase()
  const isLocked = roomLockState.get(roomCode) ?? false
  if (!isLocked) {
    return {
      approved: false,
      error: 'Move abort ENoAccessRoomStillOpen (1): Seal key servers block decryption until room locks.',
    }
  }

  const list = envelopesByRoom.get(roomCode) ?? []
  const decrypted = list.map((env) => {
    const key = derivePolicyKey(env.policyId)
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(env.ivHex, 'hex'))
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
}
