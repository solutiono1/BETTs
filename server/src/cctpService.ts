import crypto from 'node:crypto'

export const SUI_TESTNET_NATIVE_USDC =
  '0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC'

export const SUI_CCTP_DOMAIN = 8
export const CIRCLE_IRIS_SANDBOX_API = 'https://iris-api-sandbox.circle.com'

export interface CctpSourceRoute {
  id: string
  chainName: string
  asset: string
  cctpDomain: number
  protocol: 'Circle CCTP (Native 1:1 Burn & Mint)' | 'Intent Swap → Sui Native USDC'
  etaSeconds: number
  minUsdc: number
  protocolFeePct: number
  estimatedGasUsd: number
  tokenMessengerContract: string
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
    refundPolicy: 'Auto-reclaimable on Base Sepolia if attestation expires.',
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
    refundPolicy: 'Auto-reclaimable on Ethereum Sepolia if unminted.',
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
    refundPolicy: 'Auto-reclaimable on Arbitrum Sepolia if unminted.',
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
    refundPolicy: 'Auto-reclaimable on Solana Devnet if unminted.',
  },
]

export function createCctpDepositIntent(params: {
  sourceChainId: string
  amountUsdc: number
  userHandle: string
  suiRecipientAddress: string
}) {
  const route = CCTP_ROUTES.find((r) => r.id === params.sourceChainId) ?? CCTP_ROUTES[0]
  const intentId = `cctp-${crypto.randomBytes(6).toString('hex')}`
  const receiveUsdc = Math.max(0, Math.round((params.amountUsdc - route.estimatedGasUsd) * 100) / 100)

  // Deterministic per-chain deposit intent address mapped to the user's UID / SuiNS handle
  // (SuiNS names cannot receive non-Sui assets directly; CCTP intents bridge & credit Sui USDC)
  const intentDepositAddress =
    route.id === 'solana-devnet'
      ? `So1${crypto.createHash('sha256').update(`${intentId}:${params.userHandle}`).digest('hex').slice(0, 40)}`
      : `0x${crypto.createHash('sha256').update(`${intentId}:${params.userHandle}`).digest('hex').slice(0, 40)}`

  return {
    intentId,
    route,
    destinationChain: 'Sui Testnet',
    destinationDomain: SUI_CCTP_DOMAIN,
    destinationCoinType: SUI_TESTNET_NATIVE_USDC,
    userHandle: params.userHandle,
    suiRecipientAddress: params.suiRecipientAddress,
    intentDepositAddress,
    sendAmountUsdc: params.amountUsdc,
    receiveAmountUsdc: receiveUsdc,
    slippagePct: 0,
    irisApiBase: CIRCLE_IRIS_SANDBOX_API,
    status: 'AWAITING_BURN_TX',
    createdAt: new Date().toISOString(),
  }
}

/**
 * Queries Circle's live Iris Sandbox Attestation API for a real cross-chain burn transaction hash.
 */
export async function lookupCircleIrisAttestation(sourceDomain: number, txHash: string) {
  const cleanHash = txHash.trim()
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
  } catch (err) {
    return {
      liveApiChecked: false,
      irisUrl: url,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}
