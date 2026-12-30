import crypto from 'node:crypto'

export const SUI_TESTNET_NATIVE_USDC =
  '0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC'

export const SUI_CCTP_DOMAIN = 8
export const ALLOWED_CCTP_DOMAINS = new Set([0, 3, 5, 6, 8])
export const CIRCLE_IRIS_SANDBOX_API = 'https://iris-api-sandbox.circle.com'

export interface CctpSourceRoute {
  id: string
  chainName: string
  asset: string
  cctpDomain: number
  protocol: 'Circle CCTP (Native 1:1 Burn & Mint)'
  etaSeconds: number
  minUsdc: number
  protocolFeePct: number
  estimatedGasUsd: number
  tokenMessengerContract: string
  usdcTokenContract: string
  refundPolicy: string
}

export const CCTP_ROUTES: CctpSourceRoute[] = [
  {
    id: 'base-sepolia',
    chainName: 'Base Sepolia',
    asset: 'USDC',
    cctpDomain: 6,
    protocol: 'Circle CCTP (Native 1:1 Burn & Mint)',
    etaSeconds: 18,
    minUsdc: 1,
    protocolFeePct: 0,
    estimatedGasUsd: 0.02,
    tokenMessengerContract: '0x9f3B8679c73C2Fef8b59B4f3444d4e156fb70AA5',
    usdcTokenContract: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
    refundPolicy: 'Non-custodial: user signs depositForBurn directly on Circle TokenMessenger.',
  },
  {
    id: 'eth-sepolia',
    chainName: 'Ethereum Sepolia',
    asset: 'USDC',
    cctpDomain: 0,
    protocol: 'Circle CCTP (Native 1:1 Burn & Mint)',
    etaSeconds: 25,
    minUsdc: 2,
    protocolFeePct: 0,
    estimatedGasUsd: 0.18,
    tokenMessengerContract: '0x9f3B8679c73C2Fef8b59B4f3444d4e156fb70AA5',
    usdcTokenContract: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
    refundPolicy: 'Non-custodial: user signs depositForBurn directly on Circle TokenMessenger.',
  },
  {
    id: 'arbitrum-sepolia',
    chainName: 'Arbitrum Sepolia',
    asset: 'USDC',
    cctpDomain: 3,
    protocol: 'Circle CCTP (Native 1:1 Burn & Mint)',
    etaSeconds: 15,
    minUsdc: 1,
    protocolFeePct: 0,
    estimatedGasUsd: 0.03,
    tokenMessengerContract: '0x9f3B8679c73C2Fef8b59B4f3444d4e156fb70AA5',
    usdcTokenContract: '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d',
    refundPolicy: 'Non-custodial: user signs depositForBurn directly on Circle TokenMessenger.',
  },
  {
    id: 'solana-devnet',
    chainName: 'Solana Devnet',
    asset: 'USDC',
    cctpDomain: 5,
    protocol: 'Circle CCTP (Native 1:1 Burn & Mint)',
    etaSeconds: 20,
    minUsdc: 1,
    protocolFeePct: 0,
    estimatedGasUsd: 0.01,
    tokenMessengerContract: 'CCTPiPYPc6AsJuwueEnWgSgucamXDZwBd53dQ11YiKX3',
    usdcTokenContract: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
    refundPolicy: 'Non-custodial: user signs depositForBurn directly on Circle TokenMessenger.',
  },
]

/**
 * Closes B-05: NEVER fabricates synthetic unspendable SHA-256 deposit addresses.
 * Returns the real Circle TokenMessenger contract + depositForBurn call parameters
 * so the user's source wallet executes a non-custodial burn directly to their Sui address.
 */
export function createCctpDepositIntent(params: {
  sourceChainId: string
  amountUsdc: number
  userHandle: string
  suiRecipientAddress: string
}) {
  const route = CCTP_ROUTES.find((r) => r.id === params.sourceChainId) ?? CCTP_ROUTES[0]
  const intentId = `cctp-${crypto.randomBytes(6).toString('hex')}`
  const receiveUsdc = Math.max(0, Math.round((params.amountUsdc - route.estimatedGasUsd) * 100) / 100)
  const amountBaseUnits = Math.round(params.amountUsdc * 1_000_000).toString()

  return {
    intentId,
    route,
    destinationChain: 'Sui Testnet',
    destinationDomain: SUI_CCTP_DOMAIN,
    destinationCoinType: SUI_TESTNET_NATIVE_USDC,
    userHandle: params.userHandle,
    suiRecipientAddress: params.suiRecipientAddress,
    // Real Circle TokenMessenger contract — NEVER a synthetic hash address
    depositMethod: 'TokenMessenger.depositForBurn',
    tokenMessengerContract: route.tokenMessengerContract,
    depositForBurnParams: {
      amountBaseUnits,
      destinationDomain: SUI_CCTP_DOMAIN,
      mintRecipient: params.suiRecipientAddress,
      burnToken: route.usdcTokenContract,
    },
    sendAmountUsdc: params.amountUsdc,
    receiveAmountUsdc: receiveUsdc,
    slippagePct: 0,
    irisApiBase: CIRCLE_IRIS_SANDBOX_API,
    status: 'READY_FOR_DEPOSIT_FOR_BURN',
    createdAt: new Date().toISOString(),
  }
}

/**
 * Closes B-13: strict integer domain allowlist + txHash format check before querying Circle Iris.
 */
export async function lookupCircleIrisAttestation(sourceDomain: number, txHash: string) {
  if (!Number.isInteger(sourceDomain) || !ALLOWED_CCTP_DOMAINS.has(sourceDomain)) {
    return {
      liveApiChecked: false,
      error: 'Invalid CCTP source domain. Allowed testnet domains: 0, 3, 5, 6, 8.',
    }
  }
  const cleanHash = txHash.trim()
  const isValidHexTx = /^0x[a-fA-F0-9]{64}$/.test(cleanHash)
  const isValidSolTx = /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(cleanHash)
  if (!isValidHexTx && !isValidSolTx) {
    return {
      liveApiChecked: false,
      error: 'Invalid transaction hash format (expected 0x + 64 hex chars or Solana Base58 signature).',
    }
  }

  const url = `${CIRCLE_IRIS_SANDBOX_API}/v2/messages/${sourceDomain}?transactionHash=${encodeURIComponent(cleanHash)}`
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const res = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)
    const data = await res.json().catch(() => null)
    return {
      liveApiChecked: true,
      httpStatus: res.status,
      irisUrl: url,
      messages: (data as { messages?: unknown[] } | null)?.messages ?? [],
      raw: data,
    }
  } catch {
    return {
      liveApiChecked: false,
      irisUrl: url,
      error: 'Circle Iris Sandbox API temporarily unreachable.',
    }
  }
}
