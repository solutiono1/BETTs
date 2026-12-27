# TODO.md — BETTs Master Phase-by-Phase Build Plan (Non-Negotiable Full Sui Stack)
Target Hackathon: **CLAY Hackathon III (31 Dec 2026)** · Repo: `solutiono1/BETTs` · Live Package ID: `0x276d9b9d4137f6e43b68f17da2f7fe485b2941d077c6b9581cf80c350a665a4d`

---

## Completed Foundation
- [x] Brand identity (`BETTs`), prototype UI, mobile 360px layout, transparent gamepad logo, 1:1 logo, 1500×500 X banner
- [x] Consumer onboarding (`Sign in` / `Sign up`), permanent one-time `.betts.sui` handle lock, `PvP Games` (left) ↔ `Predictions` (right) switcher
- [x] Prediction rooms: `Play Publicly` + `Play Privately (0.5% rake)` + `Join by Code` + Sports/Crypto/Sui/`$LOFI`/Mentions/Attention/Accountability templates + live SSE multi-tab sync + 0%-fee P2P Gift/Tip + 24h Dispute + Admin Arbitrator + Trust Receipt + Rematch
- [x] Sui Move 2024 contracts (`escrow`, `identity`, `pocket_dice`, `yeti_pong`) tested (`1/1 PASS`) and published live on **Sui Testnet**
- [x] Node/Express + SSE backend (`server/`) with Walrus Testnet pinning & AI Clerk endpoint
- [x] Initial playable `Pocket Dice` (`0%` fee) and `Yeti Pong` (`bro.fun`-inspired 1v1 Beer Pong)

---

## Phase A — Real On-Chain Sui Testnet Execution (No Fake Digests)
- [x] Add `@mysten/sui` (`v3.2.0` gRPC) to `server/` and wire a real **Sui Testnet Sponsor/Relayer** service (`server/src/suiRelayer.ts`) calling our live Package ID `0x276d9b9d...65a4d`
- [x] Execute real sponsored on-chain `betts::identity::claim_permanent_handle` when users claim a `.betts.sui` name
- [x] Execute real on-chain `betts::escrow` transactions (`create_room`, `place_bet`, receipt anchor) so Trust Receipts link directly to **real, verifiable Suiscan Testnet transaction digests** (live verified tx: `EaxUvTwAQnu237LGGAVStHWGpQG6Gcx2MzxbFuMTEknT`)
- [x] Expose `/api/sui/status` showing live Testnet relayer address, SUI gas balance, and Package ID

## Phase B — Peak PvP Games Suite (Yeti Pong + Full Catalogue + Chat Everywhere)
- [ ] **Shared PvP Game Engine Upgrades (applies to ALL games):**
  - Real `user.balanceUsdc` deduction on buy-in & automatic payout credit on win (with exact `$` rake display)
  - **Live SSE In-Room Chat Drawer** inside every PvP game room ("Chat everywhere")
  - **Provably-Fair Verifier Modal** (paste seed + picks → recompute SHA-256 commit & outcome client-side)
  - **Live 2-Tab PvP Room Mode** (create room → share 6-char invite code → friend joins in second browser tab over SSE, plus instant practice mode clearly labelled)
- [ ] **Yeti Pong (Flagship `bro.fun` PvP Adaptation):** Upgrade visuals (cup rack throw animation, ball arc, cup multiplier progression, Death Cup / Shield Cup drama, 10s turn timer, live 2-tab 1v1 PvP + chat + rematch)
- [ ] **Pocket Dice:** Wire real balance + live chat + provably-fair verifier + 2-tab table
- [ ] **Full PvP Originals Catalogue on `/arena`:**
  - [ ] **Mines Duel** (1v1 shared 25-tile board, alternating 10s turns, bombs, shield, streak points)
  - [ ] **Coin Flip Duel** (instant 1v1 / group commit-reveal flip)
  - [ ] **Dual Crash** (1v1 hidden cashout duel, later cashout wins pot, both bust = replay)
  - [ ] **Keno Room** (multiplayer hidden picks, 20 numbers drawn, 60/25/15 split)
  - [ ] **Plinko Duel** (alternating ball drops, shared multiplier board, highest score wins pot)

## Phase C — Full 2026 Sui Native Stack (NON-NEGOTIABLE)
### C1 — Sui Seal (Threshold-Encrypted Hidden Picks & Private Evidence)
- [ ] Add `seal_approve` policy module to `contracts/betts/` (Move policy that authorizes decryption ONLY when room/game `status == LOCKED`)
- [ ] Integrate `@mysten/seal` in `web/` + `server/` to encrypt hidden picks (`Pocket Dice`, `Dual Crash`, `Yeti Pong`) and private room evidence before submission, and auto-decrypt on lock (zero reveal-griefing)
### C2 — Sui Nautilus TEE (Tamper-Proof Off-Chain Referee Oracle)
- [ ] Add `nautilus_oracle.move` to `contracts/betts/` verifying Ed25519 enclave-signed outcome payloads (`event_id`, `outcome`, `source_url`, `timestamp_ms`) against registered Enclave PubKey / PCR attestation
- [ ] Build `server/src/nautilusEnclave.ts` (Nautilus-compatible verifiable oracle worker fetching live Sports / Crypto / Mentions / Attention snapshots, signing with enclave Ed25519 key, and submitting attested resolution proofs to Sui Move)
- [ ] Display **Nautilus TEE Attestation Proof & Signature Verification** directly on settled Trust Receipts
### C3 — Circle CCTP (Native Cross-Chain USDC to Sui)
- [ ] Integrate real **Circle Iris Testnet Attestation API** + Sui CCTP message transmitter routing (`Base Sepolia` / `Eth Sepolia` / `Solana Devnet` → Sui Testnet native USDC `0xa1ec7fc0...::usdc::USDC`)
- [ ] Wire live CCTP route status, burn-tx lookup, attestation polling, and 1:1 mint preview into `/deposit` & `WalletModal` (zero fake "send to .sui name" promises — real per-chain CCTP deposit intents)

## Phase D — Live AI Clerk (Real LLM) + Enoki Testnet Google zkLogin
- [ ] Connect live `OPENROUTER_API_KEY` (or `OPENAI_API_KEY`) to `server/` so the **AI Room Clerk** uses a real LLM for drafting, ambiguity flags, and canonical duplicate checks
- [ ] Wire **Mysten Enoki (`@mysten/enoki`)** Testnet Google zkLogin + sponsored gas flow (with seamless Testnet instant-session fallback)

## Phase E — Live Production Hosting (Keep Alive Past Dec 31 & Jan 3)
- [ ] Deploy `server/` to **Railway** (persistent HTTPS API + SSE + Sui Relayer + Nautilus Oracle + LLM key — avoids Fly.io 5-min no-card kill)
- [ ] Deploy `web/` to **Vercel** with `VITE_API_URL` pointed at Railway
- [ ] Full end-to-end live QA on desktop + mobile (360px) across two real browsers

## Phase F — Merge & CLAY Hackathon III Submission (By Dec 31)
- [ ] Merge feature PR(s) into `main` (only after Solution's explicit green light)
- [ ] Record 3–5 min YouTube demo video following `internal/11-demo-submission-plan.md`
- [ ] Submit at `https://hackathon.lofitheyeti.com` (Title, ≤1,000-char description, `betts-logo.jpg`, public GitHub, live Vercel URL, YouTube demo, Sui Testnet Package ID)

---

## Post-Launch Business & Legal Roadmap (Strictly After Hackathon)
- [ ] Legal opinion, KYC/AML, geo-allowlist, Move & RNG audit, licensed fiat on-ramps
- [ ] Post-Launch Utility Token & opt-in idle-balance Earn (never on locked pots)
