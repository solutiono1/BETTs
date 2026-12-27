# AGENTS.md — BETTs Workspace Guide

See [CLAUDE.md](./CLAUDE.md) for all mandatory engineering, design, economic, and compliance rules for **BETTs**.

## Quick Commands
- **Frontend (`web/`):** `cd web && npm install && npm run dev -- --port 5173` (build: `npm run build`)
- **Backend (`server/`):** `cd server && npm install && npm run start` (port `4000`; typecheck: `npm run build`)
- **Move Contracts (`contracts/betts/`):** `cd contracts/betts && sui move test && sui client publish --gas-budget 100000000`

## Private Docs
Full research, PRD, and handoff state live in `internal/` (gitignored — do not commit). Start with `internal/HANDOFF.md` and `internal/PRD-MASTER.md`.
