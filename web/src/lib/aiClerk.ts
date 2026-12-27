import type { AIDraftResult, RoomCategory, ResolutionTier } from '../types/betts'

const NGN_PER_USDC = 1600

/**
 * AI Room Clerk: turns messy group-chat banter into locked, unambiguous
 * prediction room terms (question, sides, stake/odds, deadline, source, void rules).
 * AI drafts & flags ambiguity — it NEVER acts as sole judge on subjective bets.
 */
export function draftRoomFromBanter(rawInput: string): AIDraftResult {
  const text = rawInput.trim()
  const lower = text.toLowerCase()
  const ambiguityWarnings: string[] = []
  let fundingNote: string | undefined

  // 1. Parse stake amount ($ or ₦ / NGN)
  let suggestedStakeUsdc = 10
  const nairaMatch = text.match(/(?:₦|ngn\s?|naira\s?)([\d,]+(?:\.\d+)?)(k)?/i)
  const usdMatch = text.match(/(?:\$|usdc\s?)([\d,]+(?:\.\d+)?)(k)?/i)

  if (nairaMatch) {
    const base = parseFloat(nairaMatch[1].replace(/,/g, '')) * (nairaMatch[2] ? 1000 : 1)
    suggestedStakeUsdc = Math.max(1, Math.round((base / NGN_PER_USDC) * 100) / 100)
    fundingNote = `Converted ₦${base.toLocaleString()} ≈ $${suggestedStakeUsdc.toFixed(2)} Testnet USDC (indicative rate ₦${NGN_PER_USDC}/USDC). Agent never auto-debits bank accounts — explicit confirmation required.`
  } else if (usdMatch) {
    const base = parseFloat(usdMatch[1].replace(/,/g, '')) * (usdMatch[2] ? 1000 : 1)
    suggestedStakeUsdc = Math.max(1, Math.min(500, base))
  } else {
    ambiguityWarnings.push('No stake amount detected — defaulted to $10.00 USDC. Confirm exact stake before locking.')
  }

  // 2. Parse unequal odds if mentioned (e.g. "2 to 1", "3:1")
  let suggestedOddsLabel = '1:1 Equal Stakes'
  const oddsMatch = lower.match(/(\d+)\s*(?:to|:)\s*(\d+)/)
  if (oddsMatch) {
    suggestedOddsLabel = `${oddsMatch[1]}:${oddsMatch[2]} Custom Unequal Odds`
  }

  // 3. Detect category & resolution tier
  let category: RoomCategory = 'Friend Rooms'
  let resolutionTier: ResolutionTier = 'Evidence + 24h Dispute Window'
  let resolutionSource = 'Named group resolver + screenshot/link evidence with 24h dispute window'
  let voidRules = 'Room voids with 0% fee and 100% automatic refund if counterparty does not fund before deadline or event is cancelled.'

  if (/say|mention|keynote|speech|transcript|word/i.test(lower)) {
    category = 'Mentions'
    resolutionTier = 'Objective Oracle / API'
    resolutionSource = 'Official livestream/keynote transcript (exact case-insensitive phrase match within scheduled window).'
    voidRules = 'Event cancelled or no official transcript published within 48h voids with 0% fee and 100% refund.'
  } else if (/attention|mindshare|trending|viral|views|subscribers/i.test(lower)) {
    category = 'Attention'
    resolutionTier = 'Objective Oracle / API'
    resolutionSource = 'BETTs Attention Index v1 (unique authors weighted TWAP over final 2h window; Testnet Demo Snapshot).'
    voidRules = 'Proven bot-brigade anomaly or API outage voids with 0% fee and 100% automatic refund.'
  } else if (/ship|gym|study|exam|deliver|launch|commit|streak/i.test(lower)) {
    category = 'Accountability'
    resolutionTier = 'Evidence + 24h Dispute Window'
    resolutionSource = 'Public proof link (GitHub commit, timestamped photo, or demo URL) verified by group resolver + 24h dispute window.'
    voidRules = 'Mutual agreement void refunds 100% of stakes with 0% fee.'
  } else if (/arsenal|chelsea|madrid|barca|man city|united|liverpool|match|goal|premier league|champions league|nba|nfl|world cup|france|nigeria|super eagles/i.test(lower)) {
    category = 'Sports'
    resolutionTier = 'Objective Oracle / API'
    resolutionSource = 'Official FIFA / Premier League / ESPN final full-time box score (90 min + stoppage time; excludes penalties unless stated).'
    voidRules = 'If the fixture is postponed more than 48 hours or abandoned without an official result, all locked stakes refund 100% with 0% fee.'
  } else if (/lofi|yeti/i.test(lower)) {
    category = '$LOFI'
    resolutionTier = 'Objective Oracle / API'
    resolutionSource = 'Sui DexScreener / DeepBook & Pyth TWAP snapshot at exact UTC deadline.'
    voidRules = 'If price feed is unavailable for >15 minutes at deadline, fallback to CoinGecko UTC close or void with 0% fee.'
  } else if (/sui|tvl|deepbook|walrus/i.test(lower)) {
    category = 'Sui'
    resolutionTier = 'Objective Oracle / API'
    resolutionSource = 'DefiLlama Sui TVL / Pyth Network official feed verified at exact UTC deadline.'
    voidRules = 'If oracle data is disputed within 24 hours, Arbitrator reviews DefiLlama historical snapshot; unresolvable rooms refund 100%.'
  } else if (/btc|bitcoin|eth|sol|crypto|price|hit \$|flip/i.test(lower)) {
    category = 'Crypto'
    resolutionTier = 'Objective Oracle / API'
    resolutionSource = 'Pyth Network / CoinGecko spot price feed checked at exact deadline (UTC).'
    voidRules = 'Wick vs close rule: must touch target price on Pyth/Binance spot before UTC deadline; otherwise NO wins. Exchange outage voids room (0% fee).'
  } else {
    ambiguityWarnings.push('Subjective or private friend claim detected — AI will NOT act as sole judge. Assigned a Named Group Resolver + 24h Evidence & Dispute Window.')
  }

  // 4. Clean up the question
  let cleaned = text
    .replace(/^(bet\s*(me|you)?|i\s*bet(\s*you)?|let'?s\s*bet(\s*on)?)\s*/i, '')
    .replace(/(?:₦|ngn\s?|naira\s?|\$|usdc\s?)[\d,]+(?:\.\d+)?k?\s*(?:that\s*)?/gi, '')
    .replace(/\b(\d+\s*(?:to|:)\s*\d+)\s*odds?\b/gi, '')
    .trim()

  if (!cleaned) {
    cleaned = 'Will the agreed outcome happen before the deadline'
  }
  const startsWithAux = /^(Will|Does|Is|Are|Can|Did)\s/i.test(cleaned)
  if (!startsWithAux) {
    cleaned = `Will ${cleaned}`
  } else {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
  }
  if (!cleaned.endsWith('?')) {
    cleaned = `${cleaned}?`
  }

  // 5. Check deadline ambiguity
  const defaultDeadline = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
  if (!/tonight|today|tomorrow|friday|sunday|q[1-4]|202[6-9]|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{1,2}\/\d{1,2}/i.test(lower)) {
    ambiguityWarnings.push('No explicit deadline or timezone detected — defaulted to 72 hours from now (Africa/Lagos WAT). Confirm exact cutoff before locking.')
  }

  return {
    question: cleaned,
    category,
    isPrivate: true,
    yesLabel: 'YES',
    noLabel: 'NO',
    suggestedStakeUsdc,
    suggestedOddsLabel,
    deadlineIso: defaultDeadline.toISOString().slice(0, 16),
    timezone: 'Africa/Lagos (WAT, UTC+1)',
    resolutionTier,
    resolutionSource,
    voidRules,
    ambiguityWarnings,
    fundingNote,
  }
}
