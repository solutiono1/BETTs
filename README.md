# BETTs

> **Bet your friends, not the house.**  
> Funds locked before play. Rules locked on Walrus before stakes. Payout automatic on Sui.

Built for **CLAY Hackathon III (Code Like A Yeti · Lofi × Sui)**.

---

## What BETTs Is
**One PvP escrow & referee engine, two modes:**
1. **PvP Games (`/arena`)** — Pure player-vs-player arcade tables (no house bankroll), starting with **Pocket Dice** (`sui::random` + hidden commit-reveal, 0% fee) and **Yeti Pong** (PvP Beer Pong).
2. **PvP Prediction Rooms (`/markets`, `/room/:id`)** — Turn any group-chat argument into a fair, funded room with an **AI Room Clerk** that drafts unambiguous terms, locks the rules hash on **Walrus**, and settles via tiered resolution + 24h dispute window + verifiable **Trust Receipt**.

## Structure
- `web/` — Vite + React + TypeScript + Tailwind frontend
- `contracts/betts/` — Sui Move 2024 smart contracts (`betts::escrow`)
- `internal/` — Private research brief & architecture notes (gitignored by default)

## Local Development
```bash
cd web
npm install
npm run dev
```

> **Testnet Notice:** This hackathon MVP runs exclusively on **Sui Testnet** with no-value testnet USDC (18+).
