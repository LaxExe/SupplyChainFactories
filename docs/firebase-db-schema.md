# SupplyChainFactories: Firebase Firestore Schema

This schema implements **Option 2 (Firebase)** using **Cloud Firestore (Standard edition, `(default)` database, `nam5` multi-region)** on the **free Spark tier**, enforcing the server-authoritative model and visibility boundaries defined in Section 10.2 of [`game-engine-spec.md`](game-engine-spec.md).

## Free-Tier Architecture Note

- **Database:** Cloud Firestore Standard `(default)` in `nam5` is included in Firebase's **free Spark plan** (no credit card required).
- **Authoritative resolution backend:** Firebase Cloud Functions v2 require upgrading the project to the **Blaze** (pay-as-you-go) plan. To keep the project strictly **$0**, you can run the authoritative night/reveal/day resolver using the Firebase Admin SDK against this same free Firestore database via:
  - a free-tier external Node/Vercel backend (holding a service account credential), or
  - local Firebase Emulators during development.
- Because the Admin SDK bypasses client Security Rules, all server-managed projections and secret collections remain tamper-proof and invisible to players regardless of where the resolver runs.

## Core Security Principles

1. **Server is the authority:** Clients never directly mutate room state, stock, cash, points, contracts, decks, or other players' data. Clients only read allowed projections and create strictly validated `pending` intents under their own `intents` subcollection.
2. **Complete anonymity on contracts & posts:** Public posts (`rooms/{roomId}/posts/{postId}`), signed contracts (`contracts/{contractId}`), and offers (`sentOffers`, `receivedOffers`) never store counterparty UIDs or display names. Party identities live exclusively in `rooms/{roomId}/server/*`.
3. **Private per-player isolation:** Each player's private factory state lives under `rooms/{roomId}/players/{uid}` and is readable only when `request.auth.uid == uid` and the user belongs to the room's `playerIds`.
4. **No secret leaks:** Decks, discard piles, RNG seed, secret starting crate picks (before reveal), and canonical post/offer/contract mappings live under `rooms/{roomId}/server/{docId}` with `allow read, write: if false;`.

---

## Collections & Access Matrix

### 1. `roomCodes/{code}`
Maps a short lobby room code to a room document ID.
- **Fields:** `roomId` (string), `createdAt` (timestamp).
- **Client access:** Authenticated users may `get` a single code (no `list`, so active codes cannot be scraped). Writes are server-only.

### 2. `rooms/{roomId}`
Public room metadata and shared game state visible to all players in the room.
- **Fields:**
  - `roomCode` (string), `hostUid` (string), `status` (`"lobby" | "crate" | "playing" | "finished"`)
  - `round` (number, 1–15), `phase` (`"lobby" | "crate" | "night" | "reveal" | "day" | "finished"`)
  - `playerIds` (string[] — UIDs of members, used by security rules)
  - `players` (map keyed by `uid` of **public summaries only**):
    - `displayName`, `company`, `startingCrate` (null until revealed)
    - `points`, `deedsBought`, `cashAtNightStart`
    - `machineCount`, `upgradeCount`, `lastOrderFilled`
    - `finalized` (boolean), `connected` (boolean), `removed` (boolean)
  - `publicOrders`: 3 slots (`A`, `B`, `C`), each with `{ cardId, appearedRound }`
  - `machineRow`: array of up to 5 `{ cardId, price }`
  - `upgradeRow`: array of up to 3 `{ cardId, price }`
  - `events`: `{ current: { cardId, target, startsRound, endsRound } | null, upcoming: [...] }` (2 next events)
  - `vendorPrices`: current raw buy/sell prices
  - `reveal`: reveal sequence data for the current round
  - `createdAt`, `updatedAt` (timestamps)
- **Client access:** `read` only when `request.auth != null && request.auth.uid in resource.data.playerIds`. Writes are server-only.

### 3. `rooms/{roomId}/posts/{postId}`
Anonymous public contract posts visible to everyone in the room during night `n`.
- **Fields:** `type` (`"supply" | "swap" | "loan" | "iou"`), `posterSide` (string), `terms` (map), `roundPosted` (number), `expiresRound` (number), `status` (`"open" | "closed" | "expired"`).
- **Privacy invariant:** Contains **no `posterUid` or display name**.
- **Client access:** `read` by members of the parent room (`playerIds`). Writes are server-only.

### 4. `rooms/{roomId}/players/{uid}`
Strictly private per-player factory state.
- **Fields:**
  - `stock`: counts of all 10 materials
  - `mines`: daily output of each raw material
  - `machines`: slot-ordered list of owned machines (`cardId`, `slot`, `runSetting`, `attachedUpgrade`, `leanInput`, `retoolRecipe`)
  - `unattachedUpgrades`: list of unattached machine upgrade card IDs
  - `factoryUpgrades`: list of owned factory upgrade card IDs
  - `privateOrder`: current private order card ID
  - `privateOrderCandidates`: up to 2 card IDs when holding Private client
  - `cash`, `reservedCash`, `reservedGoods`
  - `vendorBuysTonight`, `salesOfficeUsedTonight`
  - `myPostIds`: list of open post IDs created by this player
  - `tonightPicks`: `{ orderPick, cardPicks, finalized }`
  - `lastDayReport`: summary of mines, machines, and contracts from the previous day
  - `theme`: `"light" | "dark"`
- **Client access:** `read` only when `request.auth.uid == uid` and user is in the parent room's `playerIds`. Writes are server-only for game integrity (theme preference changes can also be submitted via intent or kept server-side).

### 5. `rooms/{roomId}/players/{uid}/contracts/{contractId}`
Anonymized signed contracts visible only to `uid`.
- **Fields:** `type`, `role` (`"seller" | "buyer" | "lender" | "borrower" | ...`), `terms`, `status` (`"active" | "settled" | "cancelled" | "ended"`), `signedRound`, `daysLeft`, `dueDay`, `pendingRateChange`.
- **Privacy invariant:** Contains **no counterparty `uid` or name** (Spec §10.2).
- **Client access:** `read` only when `request.auth.uid == uid` and user is a room member. Writes are server-only.

### 6. `rooms/{roomId}/players/{uid}/sentOffers/{offerId}`
Offers submitted by `uid` on public posts.
- **Fields:** `postId`, `terms`, `status` (`"pending" | "withdrawn" | "accepted" | "rejected" | "expired"`), `roundSent`.
- **Privacy invariant:** Contains **no poster `uid` or name**.
- **Client access:** `read` only when `request.auth.uid == uid` and user is a room member. Writes are server-only.

### 7. `rooms/{roomId}/players/{uid}/receivedOffers/{offerId}`
Offers received on `uid`'s own posts, materialized by the server at night `n+1` (or night `n` if `uid` owns **Broker**).
- **Fields:** `postId`, `terms`, `status` (`"open" | "accepted" | "expired" | "void"`), `roundReceived`.
- **Privacy invariant:** Contains **no offerer `uid` or name**.
- **Client access:** `read` only when `request.auth.uid == uid` and user is a room member. Writes are server-only.

### 8. `rooms/{roomId}/players/{uid}/intents/{intentId}`
Night action intents submitted by `uid` for validation and execution by the server.
- **Fields:**
  - `uid` (must equal `request.auth.uid`)
  - `round` (number, 1–15)
  - `type` (string, e.g. `"vendorBuy"`, `"vendorSell"`, `"setMachine"`, `"attachUpgrade"`, `"pickOrder"`, `"pickCard"`, `"postContract"`, `"sendOffer"`, `"withdrawOffer"`, `"declinePost"`, `"acceptOffer"`, `"cancelContract"`, `"proposeRateChange"`, `"answerRateChange"`, `"throwAwayMachine"`, `"chooseCrate"`, `"choosePrivateOrder"`, `"setTheme"`, `"finalize"`, `"unfinalize"`)
  - `payload` (map)
  - `status` (must be `"pending"` on create)
  - `createdAt` (timestamp, `request.time`)
- **Client access:**
  - `read`: owner (`request.auth.uid == uid`) and room member.
  - `create`: owner and room member, strictly validated (`uid == request.auth.uid`, `status == "pending"`, `round` is int 1–15, `type` is non-empty string, `payload` is map, `createdAt == request.time`, exact allowed keys).
  - `update`, `delete`: denied (server-only).

### 9. `rooms/{roomId}/server/{docId}`
Authoritative server-only secrets.
- **Contents:** RNG seed, shuffled decks & discard piles (orders, machines, upgrades, events), secret starting crate selections prior to reveal, post-to-poster UID mappings, canonical offers & contracts with both party UIDs, and action replay log.
- **Client access:** `allow read, write: if false;` (Admin SDK / backend only).

---

## Composite Indexes (`firestore.indexes.json`)

| Collection group | Fields | Purpose |
| --- | --- | --- |
| `posts` | `status` ASC, `roundPosted` DESC | Query open anonymous market posts newest-first |
| `contracts` | `status` ASC, `signedRound` ASC | Process active contracts in signing order (Spec §8.5) |
| `intents` | `status` ASC, `createdAt` ASC | Process pending player intents FIFO |
