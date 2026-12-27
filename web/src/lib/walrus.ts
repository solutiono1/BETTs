import { pinWalrusViaServer } from './api'

const WALRUS_PUBLISHER = 'https://publisher.walrus-testnet.walrus.space'
const WALRUS_AGGREGATOR = 'https://aggregator.walrus-testnet.walrus.space'

export async function sha256Hex(payload: string): Promise<string> {
  const bytes = new TextEncoder().encode(payload)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export interface WalrusPublishResult {
  blobId: string
  rulesHash: string
  aggregatorUrl: string
  liveTestnet: boolean
}

/**
 * Anchors immutable room rules JSON onto Walrus Testnet via our backend proxy
 * (avoids browser CORS) with direct fallback & deterministic hash guarantee.
 */
export async function publishRulesToWalrus(rulesObj: Record<string, unknown>): Promise<WalrusPublishResult> {
  const serverPinned = await pinWalrusViaServer(rulesObj)
  if (serverPinned) return serverPinned

  const canonicalJson = JSON.stringify(rulesObj, null, 2)
  const rulesHash = `0x${await sha256Hex(canonicalJson)}`

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4500)
    const res = await fetch(`${WALRUS_PUBLISHER}/v1/blobs?epochs=1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: canonicalJson,
      signal: controller.signal,
    })
    clearTimeout(timer)

    if (res.ok) {
      const data = await res.json()
      const blobId: string | undefined =
        data?.newlyCreated?.blobObject?.blobId ?? data?.alreadyCertified?.blobId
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
    // Graceful fallback so hackathon demo stays 100% responsive even offline
  }

  const fallbackBlobId = `walrus_sim_${rulesHash.slice(2, 22)}`
  return {
    blobId: fallbackBlobId,
    rulesHash,
    aggregatorUrl: `${WALRUS_AGGREGATOR}/v1/blobs/${fallbackBlobId}`,
    liveTestnet: false,
  }
}

export function randomTxDigest(prefix = '0x'): string {
  const chars = '0123456789abcdef'
  let out = prefix
  for (let i = 0; i < 40; i++) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return out
}
