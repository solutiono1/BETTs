# CLAUDE.md — BETTs Engineering & Design Rules

> **BETTs** (*capital B-E-T-T, small s*): *"Bet your friends, not the house. Funds locked before play, rules locked on Walrus before stakes, payout automatic."*

## Repo Layout
- `web/` — Vite + React + TypeScript + Tailwind CSS frontend (`npm run dev -- --port 5173`, `npm run build`)
- `server/` — Node + Express + TypeScript API & SSE real-time stream (`npm run start`, port `4000`)
- `contracts/betts/` — Sui Move 2024 package (`escrow.move`, `identity.move`, `pocket_dice.move`)
- `internal/` — **Private** research, strategy, PRD, and handoff docs (**gitignored — NEVER commit or push `/internal`**)

## Hard Design & UX Rules (Do Not Violate)
1. **No "Connect Wallet" friction:** Always use **`Sign in` / `Sign up`** consumer onboarding (Google / Telegram / Email powered invisibly by Sui zkLogin + Enoki sponsored gas).
2. **Default Landing Mode:** Users always land on **PvP Games** (`/arena`) first. Mode switcher order is **`PvP Games` (left)** | **`Predictions` (right)** with crisp 2D icons.
3. **Typography:**
   - Brand wordmark (`BETTs`) & hero display headlines: **`Gluten`** (weight 800/900)
   - Simple body & UI copy: **`Plus Jakarta Sans`** — keep all UI copy short, punchy, and scannable.
4. **Logo Rule:** Anywhere the BETTs gamepad logo is used in UI or favicon, **ALWAYS use the transparent background-removed cutout** (`/betts-logo.png`, `/favicon.png`). Keep `/betts-logo.jpg` strictly for external 1:1 square uploads (CLAY submission / X profile pic).
5. **Icons:** Use real 2D vector SVG illustrations (`GameArt2D.tsx`) or Lucide icons — **never raw browser emojis** in cards or chrome.
6. **Unified Wallet Modal:** All Wallet / Deposit / Withdraw / Limits triggers open the single blurred-backdrop `WalletModal.tsx` (never split into inconsistent views).
7. **Mobile-First:** Must render with zero horizontal overflow at `360px`–`375px` width (`LandingPage` 2-line headline, Yeti face framed via `object-[70%_center]`, dedicated mobile switcher bar in `Navbar.tsx`).

## Hard Product, Economic & Compliance Rules
1. **Testnet Only for CLAY III (Dec 31, 2026):** Everything is **Sui Testnet / no-value USDC**, clearly labelled `Testnet · 18+`. Never claim licensed real-money play.
2. **Global Product:** BETTs is global, not single-region/local-first.
3. **Permanent Unique SuiNS Handles:** Each account can claim **one** `.betts.sui` handle (`betts::identity`). Once claimed, it is locked forever and can never be changed or reused. SuiNS is identity only — **never** promise cross-chain transfers directly to a `.sui` name.
4. **One Canonical Event, Two Ways to Play:** Every curated market offers **Play Publicly** (shared parimutuel pool) and **Play Privately** (separate-escrow friend room via invite link/code), plus **Create Your Own** custom rooms.
5. **Fee Policy (Zero "Fee Everything"):**
   - **0% / $0:** Sign-up, gas, AI Clerk, claiming winnings, withdrawals, voided/cancelled/one-sided rooms, Pocket Dice, and in-room P2P tips/gifts.
   - **Pot Rake (only on settled prediction rooms):** `0.5%` private rooms, `1.0%` public pools — split `50% platform / 20% host-creator / 20% player cashback / 10% dispute reserve`. Always show exact dollar outcomes before lock.
6. **AI Guardrails:** BETTs Agent (AI Clerk) drafts terms, checks canonical duplicates, screens prohibited categories, and flags ambiguity — **never** acts as sole judge on subjective bets, **never** bets autonomously, **never** silently debits banks/cards.
7. **Never Yield Locked Pots:** Escrow funds are strictly segregated. Utility token is strictly **post-launch / post-hackathon**.
8. **Oracle Warning:** **Switchboard is permanently shut down** — use **Pyth** (financial feeds) and **Sui Nautilus TEE** (verifiable Sports / Mentions / Attention resolution) + **Sui Seal** (encrypted hidden picks).

## Git Workflow Rule (Mandatory)
- **Never push directly to `main`** unless Solution explicitly asks. Always create a feature branch, push that branch, and open a Pull Request.
- **Sole Author:** Always commit as `solutiono1` only — never add `Co-Authored-By` trailers.

## Verified Sui Constants
- **BETTs Testnet Package ID:** `0x276d9b9d4137f6e43b68f17da2f7fe485b2941d077c6b9581cf80c350a665a4d` (`escrow`, `identity`, `pocket_dice`, `yeti_pong`)
- **BETTs Publish Tx Digest:** `78WK7S3Njkwp49sympu2snheSBfadkp4G4BtNYLj2Yo7`
- **BETTs PlatformConfig (Shared):** `0x597accb62bf1d3a29d1a60f215eb2adc6dd53fcd864dff250fa26a257e64a381`
- **BETTs IdentityRegistry (Shared):** `0x254854874f2240918396f3f04b716d07603c0fa4e7809e0e649335f821740500`
- **Testnet Native USDC:** `0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC` (faucet: `https://faucet.circle.com`)
- **Mainnet Native USDC:** `0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC`
- **Walrus Testnet Publisher:** `https://publisher.walrus-testnet.walrus.space/v1/blobs?epochs=1`
