# BETTs

**Bet your friends, not the house.**

BETTs turns arguments that already start in group chats into fair, funded PvP rooms on Sui. Friends create a prediction room in plain language; an AI clerk drafts clean terms — sides, stakes, deadline, resolution source and void rules; both sides lock testnet stakes in escrow; chat, evidence and automatic payout or refund follow the published rules, with a verifiable receipt. A PvP game room gives the instant-fun loop.

The same event can be played two ways: **Play Publicly** in a public pool, or **Play Privately** in a friend room created from that market and shared by invite link or code.

BETTs is global and stablecoin-first by design: pots are designed to settle in native USDC on Sui, with cross-chain deposit intents and licensed local funding as the payments roadmap.

## Status

- CLAY Hackathon III build, planning deadline 31 Dec 2026.
- **Testnet / no-value.** This build is not licensed, not approved for real-money play, and makes no claims about users or volume.
- Responsible-play caps, 18+ / geo notice, and testnet labelling are part of the MVP scope.

## How it works

1. Create a room from a plain-language argument or a curated market template.
2. The AI clerk drafts the terms; a human confirms them before the room opens.
3. Players join by invite link/code and lock testnet stakes in escrow. Rules are hashed and committed before lock.
4. Dollar outcomes are shown before locking: risk, receive if you win, refund if void.
5. Resolution follows the agreed path — mutual agreement or a named resolver — with an evidence and dispute window.
6. Payout or refund is automatic, and the receipt page shows the rules hash, stakes, rake, escrow transaction and payout transaction.

## Architecture

- **Frontend (`web/`):** Vite + React + TypeScript + Tailwind CSS
- **Smart Contracts (`contracts/betts/`):** Sui Move 2024 (`betts::escrow` — segregated per-room escrow, rules hash locked before stakes, parimutuel payout split, 24h dispute window, 0%-fee void refunds)
- **Storage & Proofs:** Walrus Testnet for immutable rules JSON & evidence blobs + SHA-256 verification
- **Identity & Gas:** Sui zkLogin + Enoki Sponsored Gas + permanent one-time `.betts.sui` SuiNS subnames
- **Package ID (Sui Testnet):** _Pending testnet publish_

## Setup

```bash
cd web
npm install
npm run dev
```

## Roadmap

- One room engine: prediction room (public pool + private friend room) and one PvP game.
- Attention rooms on Sui, creator/community rooms, accountability and build-in-public rooms.
- Stablecoin funding routes into native USDC on Sui, verified provider by provider.
- Staged licensing path before any real-money launch, market by market.

## Known limitations

- Testnet only; no real-money play.
- Exact CLAY closing time/timezone and prediction-room eligibility still to confirm with the organisers.
- Funding providers, yield partners and licensing beachhead are not yet chosen.
