import React, { createContext, useContext, useEffect, useState } from 'react'
import { SEED_ROOMS } from '../data/seedRooms'
import {
  API_BASE,
  anchorReceiptOnChainApi,
  claimHandleOnChainApi,
  createRoomOnChainApi,
  fetchServerRooms,
  placeBetOnChainApi,
  sendTipToServer,
  syncRoomToServer,
} from '../lib/api'
import { publishRulesToWalrus, randomTxDigest } from '../lib/walrus'
import type {
  AIDraftResult,
  Room,
  TrustReceipt,
  UserProfile,
} from '../types/betts'

const STORAGE_ROOMS_KEY = 'betts_rooms_v1'
const STORAGE_USER_KEY = 'betts_user_v1'
const STORAGE_HANDLES_KEY = 'betts_claimed_handles_v1'

const SEED_CLAIMED_HANDLES = [
  'tunde',
  'kemi',
  'yeti',
  'segun',
  'dami',
  'emeka',
  'chidi',
  'oracle',
  'admin',
  'lofi',
]

const DEFAULT_USER: UserProfile = {
  connected: false,
  authMethod: null,
  handle: 'guest.betts.sui',
  handleClaimed: false,
  email: '',
  address: '0x0000...0000',
  testnetUsdcBalance: 250,
  xp: 0,
  level: 1,
  streakDays: 0,
  bestStreakDays: 0,
  xpHistory: [],
  gamesPlayed: 2,
  totalWageredUsdc: 20,
  cashbackEarnedUsdc: 1.4,
  creatorEarningsUsdc: 2.8,
  sponsoredGasEnabled: true,
  limits: {
    dailyStakeCapUsdc: 150,
    stakedTodayUsdc: 20,
    selfExcluded: false,
  },
}

interface BettsContextValue {
  rooms: Room[]
  user: UserProfile
  claimedHandles: string[]
  walletModalOpen: boolean
  authModalMode: 'signin' | 'signup'
  setWalletModalOpen: (open: boolean) => void
  openAuthModal: (mode: 'signin' | 'signup') => void
  signInWithProvider: (provider: 'Google (zkLogin)' | 'Email (zkLogin)' | 'Telegram', handlePrefix?: string) => { ok: boolean; error?: string }
  claimPermanentHandle: (prefix: string) => { ok: boolean; error?: string }
  updateProfileMeta: (email?: string, avatarDataUrl?: string) => void
  withdrawUsdc: (amount: number, destination: string) => { ok: boolean; error?: string; txDigest?: string }
  claimDailyXp: () => { ok: boolean; reward?: number }
  disconnectUser: () => void
  claimTestnetUsdcFaucet: () => void
  updateResponsibleLimits: (dailyCap: number, selfExcluded: boolean, coolingOffHours?: number) => void
  placeBetInRoom: (roomId: string, side: 'YES' | 'NO', amountUsdc: number) => { ok: boolean; error?: string; txDigest?: string }
  createRoomFromDraft: (draft: AIDraftResult, initialSide?: 'YES' | 'NO', initialStake?: number) => Promise<Room>
  createPrivateFromTemplate: (canonicalRoomId: string) => Promise<Room | null>
  sendRoomMessage: (roomId: string, text: string) => void
  sendRoomTip: (roomId: string, toHandle: string, amountUsdc: number, note?: string) => { ok: boolean; error?: string }
  proposeResolution: (roomId: string, outcome: 'YES' | 'NO', evidenceSummary: string) => Promise<void>
  raiseDispute: (roomId: string, reason: string) => void
  finalizeOrArbitrate: (roomId: string, outcome: 'YES' | 'NO' | 'VOID', resolverLabel: string) => TrustReceipt | null
  rematchRoom: (sourceRoomId: string) => Promise<Room | null>
  adjustGameBalance: (deltaUsdc: number, xpGain?: number) => { ok: boolean; error?: string }
}

const BettsContext = createContext<BettsContextValue | null>(null)

function generateValidTestnetSuiAddress(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return '0x' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function BettsProvider({ children }: { children: React.ReactNode }) {
  const [rooms, setRooms] = useState<Room[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ROOMS_KEY)
      if (saved) return JSON.parse(saved)
    } catch {
      // ignore
    }
    return SEED_ROOMS
  })

  const [user, setUser] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_USER_KEY)
      if (saved) return JSON.parse(saved)
    } catch {
      // ignore
    }
    return DEFAULT_USER
  })

  const [claimedHandles, setClaimedHandles] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_HANDLES_KEY)
      if (saved) return JSON.parse(saved)
    } catch {
      // ignore
    }
    return SEED_CLAIMED_HANDLES
  })

  const [walletModalOpen, setWalletModalOpen] = useState(false)
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signup')

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HANDLES_KEY, JSON.stringify(claimedHandles))
    } catch {
      // ignore
    }
  }, [claimedHandles])

  // Real-time multi-tab / multi-browser SSE sync + initial server hydration
  useEffect(() => {
    let active = true
    void fetchServerRooms().then((serverRooms) => {
      if (!active || serverRooms.length === 0) return
      setRooms((prev) => {
        const map = new Map<string, Room>()
        for (const r of prev) map.set(r.id, r)
        for (const sr of serverRooms as Room[]) {
          if (sr?.id) map.set(sr.id, sr)
        }
        return Array.from(map.values())
      })
    })

    let es: EventSource | null = null
    try {
      es = new EventSource(`${API_BASE}/api/stream`)
      es.addEventListener('room_updated', (evt) => {
        try {
          const incoming = JSON.parse((evt as MessageEvent).data) as Room
          if (!incoming?.id) return
          setRooms((prev) => {
            const exists = prev.some((r) => r.id === incoming.id)
            return exists
              ? prev.map((r) => (r.id === incoming.id ? incoming : r))
              : [incoming, ...prev]
          })
        } catch {
          // ignore malformed SSE frame
        }
      })
    } catch {
      // ignore if SSE unavailable
    }

    // Multi-tab localStorage balance/state sync (Closes FE-07)
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_USER_KEY && e.newValue) {
        try {
          setUser(JSON.parse(e.newValue))
        } catch {
          // ignore
        }
      }
      if (e.key === STORAGE_ROOMS_KEY && e.newValue) {
        try {
          setRooms(JSON.parse(e.newValue))
        } catch {
          // ignore
        }
      }
    }
    window.addEventListener('storage', onStorage)

    return () => {
      active = false
      es?.close()
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const openAuthModal = (mode: 'signin' | 'signup') => {
    setAuthModalMode(mode)
    setWalletModalOpen(true)
  }

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ROOMS_KEY, JSON.stringify(rooms))
    } catch {
      // ignore
    }
  }, [rooms])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user))
    } catch {
      // ignore
    }
  }, [user])

  const signInWithProvider = (
    provider: 'Google (zkLogin)' | 'Email (zkLogin)' | 'Telegram',
    handlePrefix = '',
  ): { ok: boolean; error?: string } => {
    const clean = handlePrefix.toLowerCase().replace(/[^a-z0-9]/g, '')
    // If signing up with a brand-new handle, enforce uniqueness & permanent lock
    if (clean && !user.handleClaimed) {
      if (clean.length < 3) {
        return { ok: false, error: 'SuiNS username must be at least 3 characters.' }
      }
      if (claimedHandles.includes(clean)) {
        return { ok: false, error: `"${clean}.betts.sui" is already claimed by another account.` }
      }
      setClaimedHandles((prev) => [...prev, clean])
      const validAddr = generateValidTestnetSuiAddress()
      setUser((prev) => ({
        ...prev,
        connected: true,
        authMethod: provider,
        handle: `${clean}.betts.sui`,
        handleClaimed: true,
        address: prev.address.startsWith('0x') && prev.address.length === 66 ? prev.address : validAddr,
        sponsoredGasEnabled: true,
      }))
      void claimHandleOnChainApi(clean).then((res) => {
        if (res?.onChain && res.userAddress) {
          setUser((prev) => ({ ...prev, address: res.userAddress! }))
        }
      })
      setWalletModalOpen(false)
      return { ok: true }
    }

    const validAddr = generateValidTestnetSuiAddress()
    setUser((prev) => ({
      ...prev,
      connected: true,
      authMethod: provider,
      address: prev.address.startsWith('0x') && prev.address.length === 66 ? prev.address : validAddr,
      sponsoredGasEnabled: true,
    }))
    setWalletModalOpen(false)
    return { ok: true }
  }

  const claimPermanentHandle = (prefix: string): { ok: boolean; error?: string } => {
    if (user.handleClaimed) {
      return { ok: false, error: 'Your SuiNS name is permanently locked and cannot be changed.' }
    }
    const clean = prefix.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (clean.length < 3) {
      return { ok: false, error: 'Username must be at least 3 lowercase letters or numbers.' }
    }
    if (claimedHandles.includes(clean)) {
      return { ok: false, error: `"${clean}.betts.sui" is already claimed and cannot be reused.` }
    }
    setClaimedHandles((prev) => [...prev, clean])
    setUser((prev) => ({
      ...prev,
      handle: `${clean}.betts.sui`,
      handleClaimed: true,
    }))
    void claimHandleOnChainApi(clean).then((res) => {
      if (res?.onChain && res.userAddress) {
        setUser((prev) => ({ ...prev, address: res.userAddress! }))
      }
    })
    return { ok: true }
  }

  const updateProfileMeta = (email?: string, avatarDataUrl?: string) => {
    setUser((prev) => ({
      ...prev,
      email: email !== undefined ? email : prev.email,
      avatarDataUrl: avatarDataUrl !== undefined ? avatarDataUrl : prev.avatarDataUrl,
    }))
  }

  const withdrawUsdc = (amount: number, destination: string) => {
    if (!destination.trim()) {
      return { ok: false, error: 'Enter a valid payout address or SuiNS name.' }
    }
    if (!Number.isFinite(amount) || amount < 1) {
      return { ok: false, error: 'Minimum withdrawal is $1.00 USDC.' }
    }
    if (amount > user.testnetUsdcBalance) {
      return { ok: false, error: 'Amount exceeds your available balance.' }
    }
    const txDigest = randomTxDigest()
    setUser((prev) => ({
      ...prev,
      testnetUsdcBalance: Math.round((prev.testnetUsdcBalance - amount) * 100) / 100,
    }))
    return { ok: true, txDigest }
  }

  const claimDailyXp = () => {
    const today = new Date().toISOString().slice(0, 10)
    if (user.lastDailyClaimDate === today) {
      return { ok: false }
    }
    const nextStreak = (user.streakDays ?? 0) + 1
    const reward = 100 + Math.min(nextStreak - 1, 6) * 25
    const nextXp = (user.xp ?? 0) + reward
    const nextLevel = Math.floor(nextXp / 500) + 1
    const dateLabel = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })

    setUser((prev) => ({
      ...prev,
      xp: nextXp,
      level: nextLevel,
      streakDays: nextStreak,
      bestStreakDays: Math.max(prev.bestStreakDays ?? 0, nextStreak),
      lastDailyClaimDate: today,
      xpHistory: [
        {
          id: `xp-${Date.now()}`,
          label: 'Daily check-in',
          dateLabel: `${dateLabel} · day ${nextStreak}`,
          amount: reward,
        },
        ...(prev.xpHistory ?? []),
      ],
    }))
    return { ok: true, reward }
  }

  const disconnectUser = () => {
    setUser((prev) => ({
      ...prev,
      connected: false,
      authMethod: null,
    }))
  }

  const claimTestnetUsdcFaucet = () => {
    setUser((prev) => ({
      ...prev,
      testnetUsdcBalance: Math.round((prev.testnetUsdcBalance + 100) * 100) / 100,
    }))
  }

  const updateResponsibleLimits = (dailyCap: number, selfExcluded: boolean, coolingOffHours?: number) => {
    setUser((prev) => {
      const now = Date.now()
      const activeCoolOff =
        prev.limits.coolingOffUntilIso && Date.parse(prev.limits.coolingOffUntilIso) > now
          ? prev.limits.coolingOffUntilIso
          : undefined
      // Closes FE-01: preserve active cooling-off & block turning off active self-exclusion immediately
      const nextCoolingOff = coolingOffHours
        ? new Date(now + coolingOffHours * 3600 * 1000).toISOString()
        : activeCoolOff
      return {
        ...prev,
        limits: {
          ...prev.limits,
          dailyStakeCapUsdc: Number.isFinite(dailyCap) ? Math.max(5, dailyCap) : prev.limits.dailyStakeCapUsdc,
          selfExcluded: prev.limits.selfExcluded ? true : selfExcluded,
          coolingOffUntilIso: nextCoolingOff,
        },
      }
    })
  }

  const placeBetInRoom = (roomId: string, side: 'YES' | 'NO', amountUsdc: number) => {
    if (!user.connected) {
      openAuthModal('signup')
      return { ok: false, error: 'Sign in or create a free account first.' }
    }
    if (user.limits.selfExcluded) {
      return { ok: false, error: 'Self-exclusion is active in your Responsible Play settings.' }
    }
    if (user.limits.coolingOffUntilIso && new Date(user.limits.coolingOffUntilIso) > new Date()) {
      return { ok: false, error: 'Cooling-off timer is active. Staking is paused.' }
    }
    if (!Number.isFinite(amountUsdc) || amountUsdc <= 0) {
      return { ok: false, error: 'Enter a stake amount greater than $0.00.' }
    }
    const targetRoom = rooms.find((r) => r.id === roomId)
    if (!targetRoom) {
      return { ok: false, error: 'Room not found.' }
    }
    if (targetRoom.status !== 'OPEN') {
      return { ok: false, error: 'This room is no longer accepting stakes.' }
    }
    if (amountUsdc < targetRoom.minStakeUsdc) {
      return { ok: false, error: `Minimum stake for this room is $${targetRoom.minStakeUsdc.toFixed(2)}.` }
    }
    const deadlineMs = Date.parse(targetRoom.deadlineIso)
    if (Number.isFinite(deadlineMs) && Date.now() >= deadlineMs) {
      return { ok: false, error: 'Room betting deadline has passed.' }
    }
    if (amountUsdc > user.testnetUsdcBalance) {
      return { ok: false, error: 'Insufficient Testnet USDC. Claim free Testnet USDC from the wallet modal.' }
    }
    if (user.limits.stakedTodayUsdc + amountUsdc > user.limits.dailyStakeCapUsdc) {
      return {
        ok: false,
        error: `Exceeds your $${user.limits.dailyStakeCapUsdc} daily Responsible Play cap ($${(user.limits.dailyStakeCapUsdc - user.limits.stakedTodayUsdc).toFixed(2)} remaining today).`,
      }
    }

    const txDigest = randomTxDigest()
    const stakeId = `st-${Date.now()}`
    const targetEscrowObjectId = targetRoom.escrowObjectId
    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room
        const updated: Room = {
          ...room,
          yesPoolUsdc: room.yesPoolUsdc + (side === 'YES' ? amountUsdc : 0),
          noPoolUsdc: room.noPoolUsdc + (side === 'NO' ? amountUsdc : 0),
          stakes: [
            {
              id: stakeId,
              playerHandle: user.handle,
              playerAddress: user.address,
              side,
              amountUsdc,
              timestamp: 'Just now',
              txDigest,
            },
            ...room.stakes,
          ],
          messages: [
            ...room.messages,
            {
              id: `msg-${Date.now()}`,
              sender: 'BETTs Escrow',
              text: `${user.handle} locked $${amountUsdc.toFixed(2)} USDC on ${side} (Sponsored Gas · 0 SUI).`,
              timestamp: 'Just now',
              isSystem: true,
            },
          ],
        }
        void syncRoomToServer(updated)
        return updated
      }),
    )

    if (targetEscrowObjectId.startsWith('0x') && targetEscrowObjectId.length === 66) {
      void placeBetOnChainApi({ roomObjectId: targetEscrowObjectId, side }).then((res) => {
        if (!res?.onChain || !res.txDigest) return
        setRooms((prev) =>
          prev.map((room) => {
            if (room.id !== roomId) return room
            const updated: Room = {
              ...room,
              stakes: room.stakes.map((s) => (s.id === stakeId ? { ...s, txDigest: res.txDigest! } : s)),
            }
            void syncRoomToServer(updated)
            return updated
          }),
        )
      })
    }

    setUser((prev) => ({
      ...prev,
      testnetUsdcBalance: Math.round((prev.testnetUsdcBalance - amountUsdc) * 100) / 100,
      xp: (prev.xp ?? 0) + Math.max(10, Math.round(amountUsdc)),
      limits: {
        ...prev.limits,
        stakedTodayUsdc: Math.round((prev.limits.stakedTodayUsdc + amountUsdc) * 100) / 100,
      },
    }))

    return { ok: true, txDigest }
  }

  const createRoomFromDraft = async (
    draft: AIDraftResult,
    initialSide?: 'YES' | 'NO',
    initialStake?: number,
  ): Promise<Room> => {
    const creator = user.connected ? user.handle : 'solution.betts.sui'
    const rulesPayload = {
      protocol: 'BETTs v1 (Sui Testnet)',
      question: draft.question,
      category: draft.category,
      isPrivate: draft.isPrivate,
      deadlineIso: draft.deadlineIso,
      timezone: draft.timezone,
      resolutionTier: draft.resolutionTier,
      resolutionSource: draft.resolutionSource,
      voidRules: draft.voidRules,
      rakeBps: draft.isPrivate ? 50 : 100,
      createdAt: new Date().toISOString(),
    }

    const walrus = await publishRulesToWalrus(rulesPayload)
    const onChain = await createRoomOnChainApi({
      question: draft.question,
      category: draft.category,
      isPrivate: draft.isPrivate,
      rulesWalrusBlobId: walrus.blobId,
      rulesHashHex: walrus.rulesHash,
      deadlineMs: Date.parse(draft.deadlineIso) || Date.now() + 86_400_000,
    })
    const id = `room-${Date.now().toString(36)}`
    const inviteCode = `${draft.category.slice(0, 3).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`

    const themeMap: Record<Room['category'], Room['bannerTheme']> = {
      'Friend Rooms': 'friend',
      Sports: 'sports',
      '$LOFI': 'lofi',
      Sui: 'sui',
      Crypto: 'crypto',
      Mentions: 'mentions',
      Attention: 'attention',
      Accountability: 'accountability',
    }

    const rawStake = initialSide && initialStake && Number.isFinite(initialStake) && initialStake > 0 ? initialStake : 0
    const coolingOffActive = Boolean(
      user.limits.coolingOffUntilIso && Date.parse(user.limits.coolingOffUntilIso) > Date.now()
    )
    const canAffordInitial =
      user.connected &&
      !user.limits.selfExcluded &&
      !coolingOffActive &&
      rawStake <= user.testnetUsdcBalance &&
      user.limits.stakedTodayUsdc + rawStake <= user.limits.dailyStakeCapUsdc
    const stakeAmt = canAffordInitial ? rawStake : 0
    const initialTx = stakeAmt > 0 ? randomTxDigest() : ''

    const newRoom: Room = {
      id,
      question: draft.question,
      category: draft.category,
      isPrivate: draft.isPrivate,
      inviteCode,
      creatorHandle: creator,
      resolverHandle: draft.resolutionTier === 'Objective Oracle / API' ? 'oracle.betts.sui' : creator,
      resolutionTier: draft.resolutionTier,
      resolutionSource: draft.resolutionSource,
      voidRules: draft.voidRules,
      deadlineIso: draft.deadlineIso,
      timezone: draft.timezone,
      minStakeUsdc: 1,
      suggestedOddsLabel: draft.suggestedOddsLabel,
      rakeBps: draft.isPrivate ? 50 : 100,
      yesPoolUsdc: initialSide === 'YES' ? stakeAmt : 0,
      noPoolUsdc: initialSide === 'NO' ? stakeAmt : 0,
      status: 'OPEN',
      rulesWalrusBlobId: walrus.blobId,
      rulesHash: walrus.rulesHash,
      escrowObjectId: onChain?.onChain && onChain.roomObjectId ? onChain.roomObjectId : randomTxDigest(),
      bannerTheme: themeMap[draft.category],
      stakes: stakeAmt > 0 && initialSide
        ? [
            {
              id: `st-${Date.now()}`,
              playerHandle: creator,
              playerAddress: user.address,
              side: initialSide,
              amountUsdc: stakeAmt,
              timestamp: 'Just now',
              txDigest: initialTx,
            },
          ]
        : [],
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: 'BETTs Escrow',
          text: `Rules locked on Walrus (${walrus.blobId.slice(0, 18)}...) before stakes. Share invite code ${inviteCode} with your friends.`,
          timestamp: 'Just now',
          isSystem: true,
        },
      ],
    }

    setRooms((prev) => [newRoom, ...prev])
    void syncRoomToServer(newRoom)

    if (stakeAmt > 0 && user.connected) {
      setUser((prev) => ({
        ...prev,
        testnetUsdcBalance: Math.max(0, Math.round((prev.testnetUsdcBalance - stakeAmt) * 100) / 100),
        limits: {
          ...prev.limits,
          stakedTodayUsdc: Math.round((prev.limits.stakedTodayUsdc + stakeAmt) * 100) / 100,
        },
      }))
    }

    return newRoom
  }

  const createPrivateFromTemplate = async (canonicalRoomId: string): Promise<Room | null> => {
    const src = rooms.find((r) => r.id === canonicalRoomId)
    if (!src) return null
    const created = await createRoomFromDraft({
      question: src.question,
      category: src.category,
      isPrivate: true,
      yesLabel: 'YES',
      noLabel: 'NO',
      suggestedStakeUsdc: src.minStakeUsdc,
      suggestedOddsLabel: 'Private Parimutuel Pool (0.5% Rake)',
      deadlineIso: src.deadlineIso,
      timezone: src.timezone,
      resolutionTier: src.resolutionTier,
      resolutionSource: src.resolutionSource,
      voidRules: src.voidRules,
      ambiguityWarnings: [],
    })
    setRooms((prev) =>
      prev.map((r) => (r.id === created.id ? { ...r, canonicalParentId: src.id } : r)),
    )
    return created
  }

  const sendRoomTip = (roomId: string, toHandle: string, amountUsdc: number, note = 'GG!') => {
    if (!user.connected) {
      openAuthModal('signup')
      return { ok: false, error: 'Sign in first to send a tip.' }
    }
    if (!Number.isFinite(amountUsdc) || amountUsdc <= 0 || amountUsdc > user.testnetUsdcBalance) {
      return { ok: false, error: 'Invalid tip amount or insufficient balance.' }
    }
    setUser((prev) => ({
      ...prev,
      testnetUsdcBalance: Math.round((prev.testnetUsdcBalance - amountUsdc) * 100) / 100,
      xp: (prev.xp ?? 0) + 15,
    }))
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r
        const updated: Room = {
          ...r,
          messages: [
            ...r.messages,
            {
              id: `tip-${Date.now()}`,
              sender: 'BETTs Gift (0% Fee)',
              text: `${user.handle} gifted $${amountUsdc.toFixed(2)} USDC to ${toHandle}: "${note}"`,
              timestamp: 'Just now',
              isSystem: true,
            },
          ],
        }
        void syncRoomToServer(updated)
        return updated
      }),
    )
    void sendTipToServer(roomId, user.handle, toHandle, amountUsdc, note)
    return { ok: true }
  }

  const sendRoomMessage = (roomId: string, text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return
    const sender = user.connected ? user.handle : 'guest.betts.sui'
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r
        const updated: Room = {
          ...r,
          messages: [
            ...r.messages,
            {
              id: `msg-${Date.now()}`,
              sender,
              text: trimmed,
              timestamp: 'Just now',
            },
          ],
        }
        void syncRoomToServer(updated)
        return updated
      }),
    )
  }

  const proposeResolution = async (roomId: string, outcome: 'YES' | 'NO', evidenceSummary: string) => {
    const walrus = await publishRulesToWalrus({
      roomId,
      proposedOutcome: outcome,
      evidenceSummary,
      proposedBy: user.handle,
      proposedAt: new Date().toISOString(),
    })

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r
        const updated: Room = {
          ...r,
          status: 'PROPOSED',
          proposedOutcome: outcome,
          evidenceSummary,
          evidenceWalrusBlobId: walrus.blobId,
          messages: [
            ...r.messages,
            {
              id: `msg-${Date.now()}`,
              sender: 'BETTs Escrow',
              text: `Resolution proposed: ${outcome}. Evidence anchored on Walrus (${walrus.blobId.slice(0, 16)}...). 24h dispute window started.`,
              timestamp: 'Just now',
              isSystem: true,
            },
          ],
        }
        void syncRoomToServer(updated)
        return updated
      }),
    )
  }

  const raiseDispute = (roomId: string, reason: string) => {
    const challenger = user.connected ? user.handle : 'challenger.betts.sui'
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r
        const updated: Room = {
          ...r,
          status: 'DISPUTED',
          disputeReason: reason,
          disputeChallenger: challenger,
          messages: [
            ...r.messages,
            {
              id: `msg-${Date.now()}`,
              sender: 'BETTs Escrow',
              text: `Dispute raised by ${challenger}: "${reason}". Escalated to Arbitrator queue.`,
              timestamp: 'Just now',
              isSystem: true,
            },
          ],
        }
        void syncRoomToServer(updated)
        return updated
      }),
    )
  }

  const finalizeOrArbitrate = (
    roomId: string,
    outcome: 'YES' | 'NO' | 'VOID',
    resolverLabel: string,
  ): TrustReceipt | null => {
    const target = rooms.find((r) => r.id === roomId)
    if (!target) return null
    if (target.status === 'SETTLED' || target.status === 'VOIDED') {
      return target.receipt ?? null
    }

    const totalPot = target.yesPoolUsdc + target.noPoolUsdc
    const winSideEmpty =
      (outcome === 'YES' && target.yesPoolUsdc <= 0) ||
      (outcome === 'NO' && target.noPoolUsdc <= 0)
    const effectiveOutcome: 'YES' | 'NO' | 'VOID' = winSideEmpty ? 'VOID' : outcome
    const isVoid = effectiveOutcome === 'VOID'
    const rakeUsdc = isVoid ? 0 : Math.round(((totalPot * target.rakeBps) / 10_000) * 100) / 100
    const netDistributableUsdc = Math.round((totalPot - rakeUsdc) * 100) / 100
    const platformShareUsdc = isVoid ? 0 : Math.round(rakeUsdc * 0.5 * 100) / 100
    const creatorRewardUsdc = isVoid ? 0 : Math.round(rakeUsdc * 0.2 * 100) / 100
    const cashbackUsdc = isVoid ? 0 : Math.round(rakeUsdc * 0.2 * 100) / 100
    const disputeReserveUsdc = isVoid
      ? 0
      : Math.round(Math.max(0, rakeUsdc - platformShareUsdc - creatorRewardUsdc - cashbackUsdc) * 100) / 100

    const receipt: TrustReceipt = {
      roomId: target.id,
      rulesWalrusBlobId: target.rulesWalrusBlobId,
      rulesHash: target.rulesHash,
      evidenceWalrusBlobId: target.evidenceWalrusBlobId,
      escrowTxDigest: target.escrowObjectId,
      payoutTxDigest: randomTxDigest(),
      finalOutcome: effectiveOutcome,
      totalPotUsdc: Math.round(totalPot * 100) / 100,
      rakeBps: isVoid ? 0 : target.rakeBps,
      rakeUsdc,
      platformShareUsdc,
      creatorRewardUsdc,
      cashbackUsdc,
      disputeReserveUsdc,
      netDistributableUsdc,
      resolverUsed: resolverLabel,
      settledAt: new Date().toISOString(),
    }

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r
        const updated: Room = {
          ...r,
          status: isVoid ? 'VOIDED' : 'SETTLED',
          receipt,
          messages: [
            ...r.messages,
            {
              id: `msg-${Date.now()}`,
              sender: 'BETTs Escrow',
              text: isVoid
                ? `Room VOIDED by ${resolverLabel}. 0% rake — 100% of stakes automatically refunded.`
                : `Room SETTLED (${outcome} wins) by ${resolverLabel}. Net pot $${netDistributableUsdc.toFixed(2)} paid automatically. Trust Receipt issued.`,
              timestamp: 'Just now',
              isSystem: true,
            },
          ],
        }
        void syncRoomToServer(updated)
        return updated
      }),
    )

    void anchorReceiptOnChainApi({
      roomId: target.id,
      outcome,
      rulesWalrusBlobId: target.rulesWalrusBlobId,
      rulesHashHex: target.rulesHash,
    }).then((res) => {
      if (!res?.onChain || !res.txDigest) return
      setRooms((prev) =>
        prev.map((r) => {
          if (r.id !== roomId || !r.receipt) return r
          const updated: Room = {
            ...r,
            receipt: { ...r.receipt, payoutTxDigest: res.txDigest! },
          }
          void syncRoomToServer(updated)
          return updated
        }),
      )
    })

    // Credit connected user's balance with winning share or 100% void refund
    const userStakes = target.stakes.filter((s) => s.playerHandle === user.handle)
    const userTotalStaked = userStakes.reduce((sum, s) => sum + s.amountUsdc, 0)
    let userPayout = 0
    if (isVoid) {
      userPayout = userTotalStaked
    } else {
      const winSideTotal = outcome === 'YES' ? target.yesPoolUsdc : target.noPoolUsdc
      const userWinStake = userStakes
        .filter((s) => s.side === outcome)
        .reduce((sum, s) => sum + s.amountUsdc, 0)
      if (winSideTotal > 0 && userWinStake > 0) {
        userPayout = Math.round((userWinStake / winSideTotal) * netDistributableUsdc * 100) / 100
      }
    }

    const userCashbackShare =
      !isVoid && totalPot > 0 && userTotalStaked > 0
        ? Math.round((userTotalStaked / totalPot) * receipt.cashbackUsdc * 100) / 100
        : 0

    setUser((prev) => ({
      ...prev,
      testnetUsdcBalance: Math.round((prev.testnetUsdcBalance + userPayout) * 100) / 100,
      cashbackEarnedUsdc: Math.round((prev.cashbackEarnedUsdc + userCashbackShare) * 100) / 100,
      creatorEarningsUsdc:
        !isVoid && target.creatorHandle === prev.handle
          ? Math.round((prev.creatorEarningsUsdc + receipt.creatorRewardUsdc) * 100) / 100
          : prev.creatorEarningsUsdc,
    }))

    return receipt
  }

  const rematchRoom = async (sourceRoomId: string): Promise<Room | null> => {
    const src = rooms.find((r) => r.id === sourceRoomId)
    if (!src) return null
    return createRoomFromDraft({
      question: `${src.question.replace(/\?$/, '')} (Rematch)?`,
      category: src.category,
      isPrivate: src.isPrivate,
      yesLabel: 'YES',
      noLabel: 'NO',
      suggestedStakeUsdc: src.minStakeUsdc,
      suggestedOddsLabel: src.suggestedOddsLabel ?? '1:1 Rematch',
      deadlineIso: new Date(Date.now() + 3 * 86400 * 1000).toISOString().slice(0, 16),
      timezone: src.timezone,
      resolutionTier: src.resolutionTier,
      resolutionSource: src.resolutionSource,
      voidRules: src.voidRules,
      ambiguityWarnings: [],
    })
  }

  return (
    <BettsContext.Provider
      value={{
        rooms,
        user,
        claimedHandles,
        walletModalOpen,
        authModalMode,
        setWalletModalOpen,
        openAuthModal,
        signInWithProvider,
        claimPermanentHandle,
        updateProfileMeta,
        withdrawUsdc,
        claimDailyXp,
        disconnectUser,
        claimTestnetUsdcFaucet,
        updateResponsibleLimits,
        placeBetInRoom,
        createRoomFromDraft,
        createPrivateFromTemplate,
        sendRoomMessage,
        sendRoomTip,
        proposeResolution,
        raiseDispute,
        finalizeOrArbitrate,
        rematchRoom,
        adjustGameBalance: (deltaUsdc: number, xpGain = 0) => {
          if (!Number.isFinite(deltaUsdc)) return { ok: false, error: 'Invalid amount.' }
          if (!user.connected) {
            openAuthModal('signup')
            return { ok: false, error: 'Sign in first to play PvP games.' }
          }
          if (deltaUsdc < 0 && user.testnetUsdcBalance + deltaUsdc < 0) {
            return { ok: false, error: 'Insufficient Testnet USDC. Claim free Testnet USDC in your wallet.' }
          }
          setUser((prev) => ({
            ...prev,
            testnetUsdcBalance: Math.max(0, Math.round((prev.testnetUsdcBalance + deltaUsdc) * 100) / 100),
            xp: (prev.xp ?? 0) + Math.max(0, xpGain),
          }))
          return { ok: true }
        },
      }}
    >
      {children}
    </BettsContext.Provider>
  )
}

export function useBetts() {
  const ctx = useContext(BettsContext)
  if (!ctx) throw new Error('useBetts must be used inside BettsProvider')
  return ctx
}
