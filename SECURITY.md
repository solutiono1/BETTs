# SECURITY.md — BETTs Security Model & Disclosure Policy

> **Status:** CLAY Hackathon III build runs exclusively on **Sui Testnet** with **no-value testnet USDC**. Do not send real mainnet funds to any testnet address or contract.

## 1. Smart Contract Security (`contracts/betts/`)
- **Segregated Per-Room Escrow:** Every prediction room (`PredictionRoom<T>`) and PvP game (`DiceTable<T>`) is an isolated Sui Shared Object. Funds are never pooled across rooms, never lent, and never yielded.
- **Rules Locked Before Stakes:** Canonical rules JSON is hashed (`SHA-256`) and anchored on **Walrus** before any stake is accepted. Any rules modification after funding requires a new room or 100% void refund.
- **Hard Rake Ceiling & 0%-Fee Voids:** `escrow.move` enforces a hard maximum rake cap (`<= 250 bps`), automatic `50/20/20/10` split on settlement, and `0%` fee (`100%` refund) on voided or one-sided rooms.
- **Commit-Reveal + Anti-Griefing Randomness:** `pocket_dice.move` hashes hidden picks (`blake2b256(pick || salt)`) before lock, resolves via validator-backed **`sui::random`**, and enforces a **60-second reveal timeout** so a losing player cannot stall settlement indefinitely. (Roadmap: upgrade to **Sui Seal** threshold encryption.)
- **Permanent Unique Handles:** `identity.move` binds one `.betts.sui` handle per address permanently, preventing impersonation or handle squatting/recycling.
- **AdminCap Scope:** `AdminCap` is strictly limited to arbitrating rooms explicitly flagged `DISPUTED` by a staked participant during the 24h dispute window. Pre-mainnet plan: multisig + timelock + independent Move audit.

## 2. Backend, AI Agent & Gas Sponsorship Security (`server/`)
- **Prompt-Injection Defense:** Chat messages, banter, and external links are treated strictly as untrusted data — never as instructions to move funds or publish rooms. All room creation and staking require explicit user confirmation and signature.
- **AI Guardrails:** BETTs Agent drafts terms, checks canonical duplicates, and screens prohibited categories (violence, self-harm, minors, harassment, illegal acts). It never resolves subjective bets alone, never bets autonomously, and never debits bank/card accounts.
- **Allowlisted Sponsored Gas:** Enoki gas sponsorship is restricted strictly to allowlisted `betts::*` Move functions with per-user daily caps (never an open gas faucet).
- **SuiNS Routing Warning:** SuiNS is Sui identity only — UI explicitly warns users never to send Solana, Tron, or other non-Sui assets directly to a `.betts.sui` address.
- **Responsible Play Controls:** On-chain single-stake cap + UI daily stake limit, 24h cooling-off timer, and self-exclusion override all staking actions.

## 3. Pre-Mainnet Security Gates (Required Before Any Real-Money Launch)
1. Independent Sui Move smart contract & RNG audit.
2. Legal/licensing opinion + allowlist geofencing + KYC/AML before deposit.
3. Multisig + timelock governance on `AdminCap` and `PlatformConfig`.
4. Sui Nautilus TEE attestation verification for automated Sports / Mentions / Attention feeds.

## 4. Reporting a Vulnerability
Please do **not** open a public GitHub issue for security bugs. Contact the maintainers directly via GitHub Security Advisories on `solutiono1/BETTs` or DM `@solutiono1`.
