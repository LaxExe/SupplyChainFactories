# SupplyChainFactories

An online simultaneous-turn factory & trading card game for 3–4 players.

## Documentation

- [Card and screen design](docs/card-and-screen-design.md) — Visual design system, card layout, deck displays, lobby, tabs, and reveal screen.
- [Game engine spec](docs/game-engine-spec.md) — Complete rules specification, round resolution order, constants, and all card lists (64 orders, 40 machines, 24 upgrades, 12 events).
- [Firebase DB schema](docs/firebase-db-schema.md) — Cloud Firestore data model, visibility boundaries (Spec §10.2), and free-tier architecture notes.

## Firebase Setup

- **Project ID:** `supplychainfactories`
- **Database:** Cloud Firestore Standard edition, `(default)` database in `nam5` (North America multi-region) — free Spark tier.
- **Security rules:** `firestore.rules` (server-authoritative visibility model; private player data isolated per user and party identities hidden behind `rooms/{roomId}/server/*`).
- **Indexes:** `firestore.indexes.json`
- **Config:** `firebase.json`, `.firebaserc`
