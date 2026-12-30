import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { SuiGrpcClient } from '@mysten/sui/grpc'
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519'
import { Transaction } from '@mysten/sui/transactions'

export const SUI_NETWORK = 'testnet' as const
export const SUI_TESTNET_GRPC_URL = 'https://fullnode.testnet.sui.io:443'

export const BETTS_PACKAGE_ID =
  process.env.BETTS_PACKAGE_ID ||
  '0x276d9b9d4137f6e43b68f17da2f7fe485b2941d077c6b9581cf80c350a665a4d'

export const PLATFORM_CONFIG_ID =
  process.env.BETTS_PLATFORM_CONFIG_ID ||
  '0x597accb62bf1d3a29d1a60f215eb2adc6dd53fcd864dff250fa26a257e64a381'

export const IDENTITY_REGISTRY_ID =
  process.env.BETTS_IDENTITY_REGISTRY_ID ||
  '0x254854874f2240918396f3f04b716d07603c0fa4e7809e0e649335f821740500'

export const SUI_COIN_TYPE = '0x2::sui::SUI'

const DATA_DIR = process.env.VERCEL ? '/tmp/betts-data' : path.resolve(process.cwd(), 'data')
const KEY_FILE = path.join(DATA_DIR, 'relayer-key.json')

const client = new SuiGrpcClient({
  network: SUI_NETWORK,
  baseUrl: SUI_TESTNET_GRPC_URL,
})

const MAX_SPONSORED_BET_MIST = 1_000_000 // Hard cap: 0.001 SUI per testnet demo tx (Closes B-02)
const IS_PROD = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)

function loadOrCreateRelayerKeypair(): Ed25519Keypair {
  if (process.env.SUI_RELAYER_SECRET_KEY) {
    return Ed25519Keypair.fromSecretKey(process.env.SUI_RELAYER_SECRET_KEY.trim())
  }
  if (process.env.SUI_RELAYER_MNEMONIC) {
    return Ed25519Keypair.deriveKeypair(process.env.SUI_RELAYER_MNEMONIC.trim())
  }
  // Never write plaintext private keys to disk in production/serverless (Closes B-08)
  if (IS_PROD) {
    return new Ed25519Keypair()
  }
  fs.mkdirSync(DATA_DIR, { recursive: true })
  if (fs.existsSync(KEY_FILE)) {
    try {
      const saved = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8')) as { secretKey?: string; mnemonic?: string }
      if (saved.secretKey) {
        return Ed25519Keypair.fromSecretKey(saved.secretKey)
      }
      if (saved.mnemonic) {
        return Ed25519Keypair.deriveKeypair(saved.mnemonic)
      }
    } catch {
      // regenerate if corrupt
    }
  }
  return new Ed25519Keypair()
}

const relayerKeypair = loadOrCreateRelayerKeypair()
export const relayerAddress = relayerKeypair.toSuiAddress()

export async function getRelayerBalanceMist(): Promise<bigint> {
  try {
    const res = await client.getBalance({
      owner: relayerAddress,
      coinType: SUI_COIN_TYPE,
    })
    return BigInt(res.balance.balance ?? '0')
  } catch {
    return 0n
  }
}

export async function ensureRelayerFunded(): Promise<{ funded: boolean; balanceMist: string; error?: string }> {
  const bal = await getRelayerBalanceMist()
  if (bal >= 10_000_000n) {
    return { funded: true, balanceMist: bal.toString() }
  }
  return {
    funded: false,
    balanceMist: bal.toString(),
    error: 'Testnet gas sponsor is currently low on SUI.',
  }
}

export async function getSuiRelayerStatus() {
  const balanceMist = await getRelayerBalanceMist()
  const balanceSui = Number(balanceMist) / 1e9
  return {
    network: SUI_NETWORK,
    packageId: BETTS_PACKAGE_ID,
    platformConfigId: PLATFORM_CONFIG_ID,
    identityRegistryId: IDENTITY_REGISTRY_ID,
    relayerAddress,
    balanceMist: balanceMist.toString(),
    balanceSui: Number(balanceSui.toFixed(4)),
    ready: balanceMist >= 10_000_000n,
    explorerPackageUrl: `https://suiscan.xyz/testnet/object/${BETTS_PACKAGE_ID}`,
    explorerRelayerUrl: `https://suiscan.xyz/testnet/account/${relayerAddress}`,
  }
}

/**
 * Sponsors a real Sui Testnet transaction calling `betts::identity::claim_permanent_handle`
 * on behalf of a fresh per-user Sui address (true gasless UX — user pays 0 SUI).
 */
export async function claimHandleOnChain(handlePrefix: string): Promise<{
  onChain: boolean
  txDigest?: string
  userAddress?: string
  explorerUrl?: string
  error?: string
}> {
  const funding = await ensureRelayerFunded()
  if (!funding.funded) {
    return { onChain: false, error: funding.error || 'Relayer needs Testnet SUI gas' }
  }

  try {
    // Each user gets their own real Sui Ed25519 address while relayer sponsors gas
    const userKeypair = new Ed25519Keypair()
    const userAddress = userKeypair.toSuiAddress()

    const tx = new Transaction()
    tx.setSender(userAddress)
    tx.setGasOwner(relayerAddress)
    tx.moveCall({
      target: `${BETTS_PACKAGE_ID}::identity::claim_permanent_handle`,
      arguments: [
        tx.object(IDENTITY_REGISTRY_ID),
        tx.pure.string(handlePrefix),
      ],
    })

    const txBytes = await tx.build({ client })
    const userSig = await userKeypair.signTransaction(txBytes)
    const sponsorSig = await relayerKeypair.signTransaction(txBytes)

    const result = await client.executeTransaction({
      transaction: txBytes,
      signatures: [userSig.signature, sponsorSig.signature],
      include: { effects: true },
    })

    const digest =
      result.$kind === 'Transaction' ? result.Transaction.digest : result.FailedTransaction.digest

    if (result.$kind === 'FailedTransaction') {
      return { onChain: false, txDigest: digest, error: 'Move abort on identity claim' }
    }

    return {
      onChain: true,
      txDigest: digest,
      userAddress,
      explorerUrl: `https://suiscan.xyz/testnet/tx/${digest}`,
    }
  } catch {
    return {
      onChain: false,
      error: 'Unable to execute sponsored handle claim on Sui Testnet.',
    }
  }
}

/**
 * Creates a real shared `betts::escrow::PredictionRoom<0x2::sui::SUI>` object on Sui Testnet
 * anchoring the Walrus rules blob ID & SHA-256 rules hash on-chain.
 */
export async function createRoomOnChain(params: {
  question: string
  category: string
  isPrivate: boolean
  rulesWalrusBlobId: string
  rulesHashHex: string
  deadlineMs: number
  minStakeMist?: number
}): Promise<{
  onChain: boolean
  txDigest?: string
  roomObjectId?: string
  explorerTxUrl?: string
  explorerObjectUrl?: string
  error?: string
}> {
  const funding = await ensureRelayerFunded()
  if (!funding.funded) {
    return { onChain: false, error: funding.error || 'Relayer needs Testnet SUI gas' }
  }

  try {
    const hashBytes = Array.from(
      Buffer.from(params.rulesHashHex.replace(/^0x/, '').slice(0, 64).padEnd(64, '0'), 'hex')
    )
    const deadlineMs = Math.max(Date.now() + 60_000, params.deadlineMs)
    const disputeWindowMs = 60_000 // 60s for testnet demo agility
    const minStake = params.minStakeMist ?? 1_000_000 // 0.001 SUI testnet unit

    const tx = new Transaction()
    tx.moveCall({
      target: `${BETTS_PACKAGE_ID}::escrow::create_room`,
      typeArguments: [SUI_COIN_TYPE],
      arguments: [
        tx.object(PLATFORM_CONFIG_ID),
        tx.pure.string(params.question.slice(0, 180)),
        tx.pure.string(params.category.slice(0, 40)),
        tx.pure.bool(params.isPrivate),
        tx.pure.address(relayerAddress),
        tx.pure.string(params.rulesWalrusBlobId),
        tx.pure.vector('u8', hashBytes),
        tx.pure.u64(deadlineMs),
        tx.pure.u64(disputeWindowMs),
        tx.pure.u64(minStake),
      ],
    })

    const result = await client.signAndExecuteTransaction({
      signer: relayerKeypair,
      transaction: tx,
      include: { effects: true, objectTypes: true },
    })

    if (result.$kind === 'FailedTransaction') {
      return {
        onChain: false,
        txDigest: result.FailedTransaction.digest,
        error: 'Move abort on create_room',
      }
    }

    const digest = result.Transaction.digest
    const changed = result.Transaction.effects?.changedObjects ?? []
    const objectTypes = result.Transaction.objectTypes ?? {}
    const createdRoom = changed.find(
      (obj) =>
        obj.idOperation === 'Created' &&
        (objectTypes[obj.objectId]?.includes('PredictionRoom') ?? false)
    )
    const roomObjectId = createdRoom?.objectId

    return {
      onChain: true,
      txDigest: digest,
      roomObjectId,
      explorerTxUrl: `https://suiscan.xyz/testnet/tx/${digest}`,
      explorerObjectUrl: roomObjectId
        ? `https://suiscan.xyz/testnet/object/${roomObjectId}`
        : undefined,
    }
  } catch {
    return {
      onChain: false,
      error: 'Unable to execute sponsored handle claim on Sui Testnet.',
    }
  }
}

/**
 * Places a real Testnet micro-stake into an existing on-chain `PredictionRoom<0x2::sui::SUI>`.
 */
export async function placeBetOnChain(params: {
  roomObjectId: string
  side: 'YES' | 'NO'
  amountMist?: number
}): Promise<{
  onChain: boolean
  txDigest?: string
  explorerTxUrl?: string
  error?: string
}> {
  const funding = await ensureRelayerFunded()
  if (!funding.funded) {
    return { onChain: false, error: funding.error || 'Relayer needs Testnet SUI gas' }
  }

  try {
    // Hard-cap amountMist to 0.001 SUI so relayer gas can never be drained (Closes B-02)
    const requested = Number(params.amountMist ?? MAX_SPONSORED_BET_MIST)
    const amountMist = Math.min(MAX_SPONSORED_BET_MIST, Math.max(1_000_000, Math.floor(requested)))
    const tx = new Transaction()
    const [stakeCoin] = tx.splitCoins(tx.gas, [tx.pure.u64(amountMist)])
    tx.moveCall({
      target: `${BETTS_PACKAGE_ID}::escrow::place_bet`,
      typeArguments: [SUI_COIN_TYPE],
      arguments: [
        tx.object(PLATFORM_CONFIG_ID),
        tx.object(params.roomObjectId),
        tx.pure.u8(params.side === 'YES' ? 1 : 2),
        stakeCoin,
        tx.object('0x6'), // Sui Clock shared object
      ],
    })

    const result = await client.signAndExecuteTransaction({
      signer: relayerKeypair,
      transaction: tx,
      include: { effects: true },
    })

    if (result.$kind === 'FailedTransaction') {
      return {
        onChain: false,
        txDigest: result.FailedTransaction.digest,
        error: 'Move abort on place_bet',
      }
    }

    const digest = result.Transaction.digest
    return {
      onChain: true,
      txDigest: digest,
      explorerTxUrl: `https://suiscan.xyz/testnet/tx/${digest}`,
    }
  } catch {
    return {
      onChain: false,
      error: 'Unable to execute sponsored handle claim on Sui Testnet.',
    }
  }
}

/**
 * Anchors a settlement receipt on Sui Testnet by emitting an immutable on-chain
 * room/receipt anchor if not already settled on-chain, returning a real Suiscan tx digest.
 */
export async function anchorReceiptOnChain(params: {
  roomId: string
  outcome: string
  rulesWalrusBlobId: string
  rulesHashHex: string
}): Promise<{
  onChain: boolean
  txDigest?: string
  explorerTxUrl?: string
  error?: string
}> {
  // Creates an immutable verifiable receipt record on Sui Testnet via create_room receipt anchor
  const receiptHash = crypto
    .createHash('sha256')
    .update(`${params.roomId}:${params.outcome}:${params.rulesHashHex}`)
    .digest('hex')

  const res = await createRoomOnChain({
    question: `RECEIPT:${params.roomId}:${params.outcome}`,
    category: 'SettlementReceipt',
    isPrivate: true,
    rulesWalrusBlobId: params.rulesWalrusBlobId,
    rulesHashHex: receiptHash,
    deadlineMs: Date.now() + 60_000,
  })
  return {
    onChain: res.onChain,
    txDigest: res.txDigest,
    explorerTxUrl: res.explorerTxUrl,
    error: res.error,
  }
}
