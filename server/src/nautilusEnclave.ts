import crypto from 'node:crypto'

// Deterministic Ed25519 enclave key when NAUTILUS_ENCLAVE_SEED is configured (Closes B-07 cold-start rotation)
function initEnclaveKeypair() {
  const seed = process.env.NAUTILUS_ENCLAVE_SEED
  if (seed && seed.length >= 16) {
    const seed32 = crypto.createHash('sha256').update(seed).digest()
    // Build PKCS8 Ed25519 DER prefix (16 bytes) + 32-byte raw seed
    const pkcs8Prefix = Buffer.from('302e020100300506032b657004220420', 'hex')
    const privateKey = crypto.createPrivateKey({
      key: Buffer.concat([pkcs8Prefix, seed32]),
      format: 'der',
      type: 'pkcs8',
    })
    const publicKey = crypto.createPublicKey(privateKey)
    return { publicKey, privateKey }
  }
  return crypto.generateKeyPairSync('ed25519')
}

const { publicKey, privateKey } = initEnclaveKeypair()
const rawPubKeyDer = publicKey.export({ type: 'spki', format: 'der' })
const ENCLAVE_PUBKEY_HEX = `0x${rawPubKeyDer.subarray(rawPubKeyDer.length - 32).toString('hex')}`
const ENCLAVE_PCR0_HASH = `0x${crypto
  .createHash('sha384')
  .update('betts-nautilus-testnet-worker-v2.0.0:sui-testnet')
  .digest('hex')}`

export interface NautilusAttestation {
  eventId: string
  category: string
  question: string
  outcome: 'YES' | 'NO' | 'VOID'
  sourceUrl: string
  observedValue: string
  timestampMs: number
  payloadJson: string
  enclavePubKeyHex: string
  pcr0Hash: string
  signatureHex: string
  signatureVerified: boolean
  attestationMode: 'testnet-ed25519-worker'
  moveVerifierTarget: string
}

export function getEnclaveInfo() {
  return {
    enclavePubKeyHex: ENCLAVE_PUBKEY_HEX,
    pcr0Hash: ENCLAVE_PCR0_HASH,
    attestationMode: 'testnet-ed25519-worker',
    runtime: 'Testnet Ed25519 Verifiable Oracle Worker (AWS Nitro Enclave PCR0 attestation scheduled for Mainnet)',
    moveVerifierTarget: 'betts::nautilus_oracle::verify_and_record_outcome',
  }
}

function sanitizeHttpsUrl(raw?: string): string | null {
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

async function fetchLiveCryptoPrice(symbol: 'bitcoin' | 'sui' | 'ethereum'): Promise<number | null> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${symbol}&vs_currencies=usd`,
      { signal: controller.signal }
    )
    clearTimeout(timer)
    if (!res.ok) return null
    const data = (await res.json()) as Record<string, { usd?: number }>
    return typeof data[symbol]?.usd === 'number' ? data[symbol].usd! : null
  } catch {
    return null
  }
}

function parseDollarTarget(question: string): number | null {
  const m = question.match(/\$([0-9]+(?:\.[0-9]+)?)(k|K)?/)
  if (!m) return null
  const base = Number(m[1])
  if (!Number.isFinite(base)) return null
  return m[2] ? base * 1000 : base
}

/**
 * Closes B-03: NEVER accepts caller-supplied `proposedOutcome`.
 * Deterministically evaluates live external feeds against structured market criteria,
 * and fails closed (`ok: false`) if upstream data cannot be independently verified.
 */
export async function generateNautilusAttestation(params: {
  eventId: string
  question: string
  category: string
  sourceUrl?: string
}): Promise<{ ok: true; attestation: NautilusAttestation } | { ok: false; error: string }> {
  const qLower = params.question.toLowerCase()
  const safeCustomUrl = sanitizeHttpsUrl(params.sourceUrl)

  let observedValue = ''
  let sourceUrl = ''
  let outcome: 'YES' | 'NO' | 'VOID' | null = null

  if (qLower.includes('sui') && (qLower.includes('$') || qLower.includes('price') || qLower.includes('break'))) {
    const price = await fetchLiveCryptoPrice('sui')
    if (price === null) {
      return { ok: false, error: 'Upstream CoinGecko SUI feed unavailable — oracle failed closed.' }
    }
    const target = parseDollarTarget(params.question) ?? 5
    outcome = price >= target ? 'YES' : 'NO'
    sourceUrl = 'https://api.coingecko.com/api/v3/simple/price?ids=sui&vs_currencies=usd'
    observedValue = `SUI spot $${price.toFixed(3)} vs target $${target} → ${outcome}`
  } else if (qLower.includes('btc') || qLower.includes('bitcoin')) {
    const price = await fetchLiveCryptoPrice('bitcoin')
    if (price === null) {
      return { ok: false, error: 'Upstream CoinGecko BTC feed unavailable — oracle failed closed.' }
    }
    const target = parseDollarTarget(params.question) ?? 100_000
    outcome = price >= target ? 'YES' : 'NO'
    sourceUrl = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd'
    observedValue = `BTC spot $${price.toLocaleString()} vs target $${target.toLocaleString()} → ${outcome}`
  } else if (qLower.includes('eth') || qLower.includes('ethereum')) {
    const price = await fetchLiveCryptoPrice('ethereum')
    if (price === null) {
      return { ok: false, error: 'Upstream CoinGecko ETH feed unavailable — oracle failed closed.' }
    }
    const target = parseDollarTarget(params.question) ?? 4_000
    outcome = price >= target ? 'YES' : 'NO'
    sourceUrl = 'https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd'
    observedValue = `ETH spot $${price.toLocaleString()} vs target $${target.toLocaleString()} → ${outcome}`
  } else {
    // Non-price subjective/sports/mentions rooms require a verified external feed adapter (fail closed instead of fabricating YES)
    return {
      ok: false,
      error: `No automated oracle feed adapter configured for "${params.category}" yet — use named resolver + 24h dispute window (oracle failed closed).`,
    }
  }

  const timestampMs = Date.now()
  const payloadObj = {
    intent: 1,
    event_id: params.eventId,
    outcome,
    observed_value: observedValue,
    source_url: safeCustomUrl || sourceUrl,
    timestamp_ms: timestampMs,
    pcr0: ENCLAVE_PCR0_HASH,
  }
  const payloadJson = JSON.stringify(payloadObj)
  const payloadBytes = Buffer.from(payloadJson, 'utf8')

  const sigBuf = crypto.sign(null, payloadBytes, privateKey)
  const signatureVerified = crypto.verify(null, payloadBytes, publicKey, sigBuf)

  return {
    ok: true,
    attestation: {
      eventId: params.eventId,
      category: params.category,
      question: params.question,
      outcome,
      sourceUrl: safeCustomUrl || sourceUrl,
      observedValue,
      timestampMs,
      payloadJson,
      enclavePubKeyHex: ENCLAVE_PUBKEY_HEX,
      pcr0Hash: ENCLAVE_PCR0_HASH,
      signatureHex: `0x${sigBuf.toString('hex')}`,
      signatureVerified,
      attestationMode: 'testnet-ed25519-worker',
      moveVerifierTarget: 'betts::nautilus_oracle::verify_and_record_outcome',
    },
  }
}
