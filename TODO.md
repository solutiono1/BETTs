# TODO.md — BETTs Build Plan & CLAY III Sprint Tracker
Target Deadline: **31 Dec 2026 (CLAY Hackathon III)** · Repo: `solutiono1/BETTs`

---

## Completed Foundation
- [x] Brand identity: `BETTs` (`Gluten` + `Plus Jakarta Sans`), transparent gamepad logo (`/betts-logo.png`, `/favicon.png`), 1:1 submission logo (`/betts-logo.jpg`), 1500×500 X header (`/betts-x-header-1500x500.png`), custom Lofi Yeti `SUI / BETTs` hero art
- [x] Consumer onboarding: `Sign in` / `Sign up` (zkLogin/Google/Telegram/Email — zero wallet-connect friction) + permanent one-time `.betts.sui` SuiNS handle enforcement
- [x] Dual-mode navigation: `PvP Games` (default left) ↔ `Predictions` (right) with 2D icons + mobile-responsive 360px layout
- [x] Prediction Rooms: `Play Publicly` (parimutuel) + `Play Privately with Friends (0.5% rake)` + `Join by Code` + Sports, Crypto, Sui, `$LOFI`, Mentions, Attention, Accountability templates
- [x] Trust lifecycle: Walrus rules hash, dollar outcome preview before lock, live room chat, 0%-fee P2P Gift/Tip, propose resolution, 24h dispute window, Admin Arbitrator queue, verifiable Trust Receipt + 1-tap Rematch
- [x] PvP Games Hub (`/arena`): bespoke 2D vector art + playable 0%-fee `Pocket Dice`
- [x] Retention & Safety: Daily XP streak (`/xp`), Profile & stats (`/profile`), unified blurred `Wallet | Withdraw | Limits` modal, Responsible Play caps, honest cross-chain quote demo (`/deposit`)
- [x] Sui Move 2024 contracts written: `escrow.move`, `identity.move`, `pocket_dice.move`
- [x] Real Node/Express + SSE backend (`server/`): AI Clerk endpoint (LLM + canonical duplicate check + safety screen), server-side Walrus Testnet pinning, permanent handle registry, live SSE stream, 0%-fee P2P tips
- [x] Docs locked: `README.md`, `CLAUDE.md`, `AGENTS.md`, `SECURITY.md`, `internal/HANDOFF.md`, `internal/PRD-MASTER.md`

---

## Active Sprint — Dec 27 to Dec 31 (CLAY III Launch)

### 1. On-Chain Sui Testnet Deployment (Priority #1)
- [ ] Install Sui CLI locally and configure Testnet wallet + request Testnet SUI & Circle Testnet USDC (`faucet.circle.com`)
- [ ] Run `sui move test` on `contracts/betts/` and verify all unit tests pass
- [ ] Publish `betts` package to Sui Testnet (`sui client publish`) and record real `PACKAGE_ID` in `README.md` + `web/.env`
- [ ] Wire live Testnet Sui Explorer links (`suiscan.xyz/testnet/tx/...`) onto every Trust Receipt & escrow lock

### 2. Real Live Backend + Frontend Polish (Priority #2)
- [ ] Wire `web/` SSE listener (`EventSource('/api/stream')`) so room chat, stakes, and P2P tips update live across two open browser tabs in real time
- [ ] Add live `OPENROUTER_API_KEY` or `OPENAI_API_KEY` to `server/.env` and verify real LLM room drafting + duplicate warning end-to-end
- [ ] Add **Yeti Pong** (`bro.fun`-inspired 1v1 PvP Beer Pong with `sui::random` Death Cups) as playable 2nd BETTs Original on `/arena` *(stretch if time allows after #1 & #3)*

### 3. Production Hosting (Priority #3)
- [ ] Deploy `server/` to **Railway** (public HTTPS API + SSE)
- [ ] Deploy `web/` to **Vercel** (`VITE_API_URL` pointing to Railway) and verify full mobile + desktop flow on the live URL

### 4. CLAY III Submission (By Dec 31)
- [ ] Record 3–5 min YouTube demo video following `internal/11-demo-submission-plan.md` (show two real tabs: create room via AI Clerk → friend joins by code → lock stake → live chat + P2P tip → resolve → Trust Receipt → Pocket Dice roll)
- [ ] Submit at `https://hackathon.lofitheyeti.com` with Title, ≤1,000-char description, `betts-logo.jpg`, `https://github.com/solutiono1/BETTs`, live Vercel URL, YouTube demo, and Sui Testnet `Package ID`

---

## Post-CLAY Phase 2 (Scale & Business)
- [ ] Mysten Enoki Mainnet zkLogin + allowlisted gas sponsorship
- [ ] SuiNS Leaf Subnames live minting under `betts.sui`
- [ ] Sui Seal threshold encryption for grief-proof PvP picks & private rooms
- [ ] Sui Nautilus TEE oracle for verifiable Sports, Mentions, and Attention Index settlement + Pyth for Crypto/FX
- [ ] Circle CCTP + licensed fiat on-ramps (Banxa / Coinbase / Meld / OnRamp.money / MoonPay pending written underwriting)
- [ ] External Agent API / MCP + Tier 1 capped auto-create
- [ ] Legal opinion, KYC/AML, geo allowlist, Move & RNG audit, and post-launch utility token design
