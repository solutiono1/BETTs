export interface StakePreview {
  riskUsdc: number
  projectedPotUsdc: number
  rakeBps: number
  rakeUsdc: number
  projectedWinUsdc: number
  netProfitUsdc: number
  refundIfVoidUsdc: number
  platformShareUsdc: number
  creatorShareUsdc: number
  cashbackShareUsdc: number
  disputeReserveUsdc: number
}

/**
 * Transparent dollar preview shown before any player locks stake.
 * Matches BETTs fee rules: 1.0% public / 0.5% private pot rake, 0% on void.
 * Rake split: 50% platform / 20% creator-host / 20% player cashback / 10% dispute reserve.
 */
export function calculateStakePreview(
  side: 'YES' | 'NO',
  amountUsdc: number,
  currentYesPool: number,
  currentNoPool: number,
  rakeBps: number,
): StakePreview {
  const safeAmount = Math.max(0, Number.isFinite(amountUsdc) ? amountUsdc : 0)
  const nextYes = currentYesPool + (side === 'YES' ? safeAmount : 0)
  const nextNo = currentNoPool + (side === 'NO' ? safeAmount : 0)

  // If counterparty hasn't funded yet, preview an equal-stake 1v1 match
  const oppositePool = side === 'YES' ? nextNo : nextYes
  const effectiveOpposite = oppositePool > 0 ? oppositePool : safeAmount
  const mySideTotal = side === 'YES' ? nextYes : nextNo
  const projectedPotUsdc = mySideTotal + effectiveOpposite

  const rakeUsdc = round2((projectedPotUsdc * rakeBps) / 10_000)
  const netPot = Math.max(0, projectedPotUsdc - rakeUsdc)

  const myShare = mySideTotal > 0 ? safeAmount / mySideTotal : 0
  const projectedWinUsdc = round2(netPot * myShare)
  const netProfitUsdc = round2(Math.max(0, projectedWinUsdc - safeAmount))

  const platformShareUsdc = round2(rakeUsdc * 0.5)
  const creatorShareUsdc = round2(rakeUsdc * 0.2)
  const cashbackShareUsdc = round2(rakeUsdc * 0.2)
  const disputeReserveUsdc = round2(
    Math.max(0, rakeUsdc - platformShareUsdc - creatorShareUsdc - cashbackShareUsdc),
  )

  return {
    riskUsdc: round2(safeAmount),
    projectedPotUsdc: round2(projectedPotUsdc),
    rakeBps,
    rakeUsdc,
    projectedWinUsdc,
    netProfitUsdc,
    refundIfVoidUsdc: round2(safeAmount),
    platformShareUsdc,
    creatorShareUsdc,
    cashbackShareUsdc,
    disputeReserveUsdc,
  }
}

export function getSidePercentages(yesPool: number, noPool: number): { yesPct: number; noPct: number } {
  const total = yesPool + noPool
  if (total <= 0) return { yesPct: 50, noPct: 50 }
  const yesPct = Math.round((yesPool / total) * 100)
  return { yesPct, noPct: 100 - yesPct }
}

export function formatUsdc(amount: number): string {
  if (amount >= 1000) {
    return `$${(amount / 1000).toFixed(1)}K`
  }
  return `$${amount.toFixed(2)}`
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}
