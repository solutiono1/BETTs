export type RoomCategory =
  | 'Friend Rooms'
  | 'Sports'
  | 'Crypto'
  | 'Sui'
  | '$LOFI'
  | 'Mentions'
  | 'Attention'
  | 'Accountability'

export type RoomStatus = 'OPEN' | 'PROPOSED' | 'DISPUTED' | 'SETTLED' | 'VOIDED'

export type ResolutionTier =
  | 'Objective Oracle / API'
  | 'Mutual Friend Agreement'
  | 'Named Group Resolver'
  | 'Evidence + 24h Dispute Window'

export interface StakeEntry {
  id: string
  playerHandle: string
  playerAddress: string
  side: 'YES' | 'NO'
  amountUsdc: number
  timestamp: string
  txDigest: string
}

export interface RoomMessage {
  id: string
  sender: string
  text: string
  timestamp: string
  isSystem?: boolean
}

export interface TrustReceipt {
  roomId: string
  rulesWalrusBlobId: string
  rulesHash: string
  evidenceWalrusBlobId?: string
  escrowTxDigest: string
  payoutTxDigest: string
  finalOutcome: 'YES' | 'NO' | 'VOID'
  totalPotUsdc: number
  rakeBps: number
  rakeUsdc: number
  platformShareUsdc: number
  creatorRewardUsdc: number
  cashbackUsdc: number
  disputeReserveUsdc: number
  netDistributableUsdc: number
  resolverUsed: string
  settledAt: string
}

export interface Room {
  id: string
  question: string
  category: RoomCategory
  isPrivate: boolean
  inviteCode: string
  creatorHandle: string
  resolverHandle: string
  resolutionTier: ResolutionTier
  resolutionSource: string
  voidRules: string
  deadlineIso: string
  timezone: string
  minStakeUsdc: number
  suggestedOddsLabel?: string
  rakeBps: number // 50 = 0.5% private, 100 = 1.0% public
  yesPoolUsdc: number
  noPoolUsdc: number
  status: RoomStatus
  proposedOutcome?: 'YES' | 'NO'
  evidenceSummary?: string
  evidenceWalrusBlobId?: string
  disputeReason?: string
  disputeChallenger?: string
  rulesWalrusBlobId: string
  rulesHash: string
  escrowObjectId: string
  canonicalParentId?: string
  bannerTheme: 'sui' | 'lofi' | 'worldcup' | 'sports' | 'crypto' | 'friend' | 'mentions' | 'attention' | 'accountability'
  stakes: StakeEntry[]
  messages: RoomMessage[]
  receipt?: TrustReceipt
}

export interface ResponsibleLimits {
  dailyStakeCapUsdc: number
  stakedTodayUsdc: number
  coolingOffUntilIso?: string
  selfExcluded: boolean
}

export interface XpClaimEntry {
  id: string
  label: string
  dateLabel: string
  amount: number
}

export interface UserProfile {
  connected: boolean
  authMethod: 'Google (zkLogin)' | 'Email (zkLogin)' | 'Telegram' | null
  handle: string // e.g. solution.betts.sui
  handleClaimed: boolean // once claimed, locked forever & globally unique
  email: string
  avatarDataUrl?: string
  address: string
  testnetUsdcBalance: number
  xp: number
  level: number
  streakDays: number
  bestStreakDays: number
  lastDailyClaimDate?: string // YYYY-MM-DD
  xpHistory: XpClaimEntry[]
  gamesPlayed: number
  totalWageredUsdc: number
  cashbackEarnedUsdc: number
  creatorEarningsUsdc: number
  sponsoredGasEnabled: boolean
  limits: ResponsibleLimits
}

export interface AIDraftResult {
  question: string
  category: RoomCategory
  isPrivate: boolean
  yesLabel: string
  noLabel: string
  suggestedStakeUsdc: number
  suggestedOddsLabel: string
  deadlineIso: string
  timezone: string
  resolutionTier: ResolutionTier
  resolutionSource: string
  voidRules: string
  ambiguityWarnings: string[]
  fundingNote?: string
}

export interface DepositQuote {
  id: string
  sourceChain: 'Solana' | 'Base' | 'Tron' | 'Robinhood Chain' | 'Nigeria Bank (NGN Partner)'
  sourceAsset: string
  inputAmount: number
  receiveUsdc: number
  bridgeFeeUsdc: number
  etaSeconds: number
  minAmount: number
  routeName: string
  depositAddress: string
  expiresAt: string
  warning: string
}
