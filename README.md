# SupplyChainFactories

An online simultaneous-turn factory & trading card game for 3–4 players.

**Live Game (GitHub Pages):** https://laxexe.github.io/SupplyChainFactories/

## Play Online With Friends

1. Open [https://laxexe.github.io/SupplyChainFactories/](https://laxexe.github.io/SupplyChainFactories/) on 3–4 computers (or 3–4 browser tabs).
2. One player enters their name and clicks **Host a new game**.
3. Share the 6-character room code; everyone else enters their name + room code and clicks **Join**.
4. The host clicks **Start game**. Rooms sync in real time via **Cloud Firestore** (Standard edition, free Spark tier) and **Firebase Anonymous Auth**.

## Local Development

```bash
npm install
npm test      # 26 Vitest engine & 15-round simulation tests
npm run dev   # Start local dev server at http://localhost:3000
```

When Firebase env vars (`.env.local`, copied from `.env.example`) are present, multiplayer uses live Firestore transactions. Without them, it automatically falls back to `localStorage` + `BroadcastChannel` for instant multi-tab play.

## Documentation

- [How to play](docs/how-to-play.md) — Quick-start rules guide for players.
- [Card and screen design](docs/card-and-screen-design.md) — Visual design system, card layout, deck displays, lobby, tabs, and reveal screen.
- [Game engine spec](docs/game-engine-spec.md) — Complete rules specification, round resolution order, constants, and all card lists (64 orders, 40 machines, 24 upgrades, 12 events).
- [Firebase DB schema](docs/firebase-db-schema.md) — Serverless Cloud Firestore data model, security rules, and free-tier architecture notes.

## Stack

- **UI:** Next.js 15 (static export), React 19, TypeScript, Tailwind CSS v4, Space Grotesk + Inter
- **Engine:** Pure deterministic TypeScript engine (`src/engine/`) with seeded Mulberry32 PRNG and full Vitest suite
- **Database & Auth:** Cloud Firestore Standard `(default)` in `nam5` (`freeTier: true`) + Firebase Anonymous Auth (`browserSessionPersistence`)
- **Hosting:** GitHub Pages via GitHub Actions (`.github/workflows/deploy-pages.yml`)
