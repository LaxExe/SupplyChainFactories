# SupplyChainFactories: Firebase Firestore Schema

This project runs in **zero-cost serverless multiplayer mode** on **GitHub Pages + Cloud Firestore (Standard edition, `(default)` database, `nam5` multi-region, free Spark tier)** with **Firebase Anonymous Authentication** (`browserSessionPersistence`, so every browser tab and computer gets its own independent `uid`).

> **Trade-off note:** Because GitHub Pages serves only static files with no backend Node server or Cloud Functions (Blaze tier), the canonical game state lives in `rooms/{roomId}.stateJson` and mutations execute inside atomic Firestore `runTransaction()` calls from clients, projected locally via `projectClientView(state, uid)` to preserve the in-UI visibility rules (Spec §10.2). This keeps hosting strictly **$0** for friendly online games. For competitive/untrusted play, a dedicated server backend using the Firebase Admin SDK can wrap the exact same pure TypeScript engine (`src/engine/`).

---

## Collections & Security Rules (`firestore.rules`)

### 1. `roomCodes/{code}`
Maps a short 6-character lobby room code to a room document ID.
- **Fields:**
  - `roomId` (string, `1..128` chars)
  - `hostUid` (string, must equal `request.auth.uid`)
  - `createdAt` (int, epoch ms)
- **Access:**
  - `get`: authenticated users only (`request.auth != null`)
  - `list`: only codes created more than 3 hours ago (so clients can purge them; active codes can't be scraped)
  - `create`: authenticated users with exact keys and `hostUid == request.auth.uid`
  - `update`: denied
  - `delete`: the host, or anyone signed in once the code is over 3 hours old

### 2. `rooms/{roomId}`
Stores room membership metadata plus the serialized deterministic `CanonicalGameState`.
- **Fields (exact keys enforced by rules):**
  - `roomId` (string, immutable, equals doc ID)
  - `roomCode` (string, immutable, `4..8` chars)
  - `hostUid` (string, immutable)
  - `status` (`"lobby" | "crate" | "playing" | "finished"`)
  - `round` (int, `1..15`)
  - `phase` (`"lobby" | "crate" | "night" | "reveal" | "day" | "finished"`)
  - `playerIds` (list of `1..4` player UIDs)
  - `stateJson` (string, `<= 500,000` bytes — serialized `CanonicalGameState`)
  - `updatedAt` (int, epoch ms)
- **Access:**
  - `get`: authenticated users who are either in `resource.data.playerIds` or viewing a room with `status == 'lobby'`
  - `list`: only rooms with no update for 2 hours
  - `create`: authenticated host creating a new `lobby` room at `round == 1` with `playerIds == [request.auth.uid]`
  - `update`: authenticated existing member taking a game action via `runTransaction`, OR a new player joining an open `lobby` with `< 4` players (appending exactly their own `uid`)
  - `delete`: room members, or anyone signed in once the room has had no update for 2 hours

### Cleanup of old data
Clients delete stale rooms and codes when the app loads and before each new game is created (`firestorePurgeStaleData`). Games in progress are never touched. A room is also deleted as soon as its last player leaves, or when the host leaves the lobby. This only works once the current `firestore.rules` are deployed: `firebase deploy --only firestore:rules`.

### 3. Default Deny
All other paths (`match /{document=**}`) deny read and write access.

---

## Local Browser Fallback

If Firebase client config is missing or Anonymous Auth is unavailable, `useGameRoom` automatically falls back to `src/lib/browserLocalStore.ts`, persisting state in `localStorage` and syncing across browser tabs via `BroadcastChannel('scf_rooms')`.
