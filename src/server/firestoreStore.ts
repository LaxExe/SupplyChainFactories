import { cert, getApps, initializeApp, applicationDefault, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, type Firestore } from 'firebase-admin/firestore';
import {
  projectAnonymousPosts,
  projectPrivatePlayer,
  projectPublicRoom,
  type CanonicalGameState,
} from '@/engine';
import type { GameStore, RoomListener } from './types';

let adminApp: App | null = null;
let adminDb: Firestore | null = null;
let adminAuthInstance: Auth | null = null;

function ensureAdmin() {
  if (!adminApp) {
    if (getApps().length > 0) {
      adminApp = getApps()[0];
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) {
      const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      adminApp = initializeApp({
        credential: cert(sa),
        projectId: sa.project_id ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'supplychainfactories',
      });
    } else {
      adminApp = initializeApp({
        credential: applicationDefault(),
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'supplychainfactories',
      });
    }
    adminDb = getFirestore(adminApp);
    adminAuthInstance = getAuth(adminApp);
  }
  return { db: adminDb!, auth: adminAuthInstance! };
}

export function getAdminAuth(): Auth {
  return ensureAdmin().auth;
}

/**
 * Write all public and private projections atomically inside/after a mutation,
 * strictly preserving docs/firebase-db-schema.md and firestore.rules invariants.
 */
async function syncProjections(db: Firestore, state: CanonicalGameState): Promise<void> {
  const roomRef = db.collection('rooms').doc(state.roomId);
  const batch = db.batch();

  // Room code lookup
  batch.set(db.collection('roomCodes').doc(state.roomCode.toUpperCase()), {
    roomId: state.roomId,
    createdAt: FieldValue.serverTimestamp(),
  });

  // Public room summary
  batch.set(roomRef, {
    ...projectPublicRoom(state),
    updatedAt: FieldValue.serverTimestamp(),
  });

  // Public anonymous posts (no posterUid!)
  const postsCol = roomRef.collection('posts');
  const openPosts = projectAnonymousPosts(state, '__public__').map((p) => ({
    id: p.id,
    posterSide: p.posterSide,
    terms: p.terms,
    roundPosted: p.roundPosted,
    expiresRound: p.expiresRound,
    status: p.status,
  }));
  const existingPostsSnap = await postsCol.get();
  const activePostIds = new Set(openPosts.map((p) => p.id));
  for (const docSnap of existingPostsSnap.docs) {
    if (!activePostIds.has(docSnap.id)) {
      batch.delete(docSnap.ref);
    }
  }
  for (const p of openPosts) {
    batch.set(postsCol.doc(p.id), p);
  }

  // Strictly private per-player projections
  for (const uid of state.playerIds) {
    const priv = projectPrivatePlayer(state, uid);
    const playerRef = roomRef.collection('players').doc(uid);
    const { myContracts, sentOffers, receivedOffers, ...playerDoc } = priv;
    batch.set(playerRef, playerDoc);

    for (const c of myContracts) {
      batch.set(playerRef.collection('contracts').doc(c.id), c);
    }
    for (const o of sentOffers) {
      batch.set(playerRef.collection('sentOffers').doc(o.id), o);
    }
    for (const o of receivedOffers) {
      batch.set(playerRef.collection('receivedOffers').doc(o.id), o);
    }
  }

  await batch.commit();
}

class FirestoreGameStore implements GameStore {
  readonly mode = 'firebase' as const;

  async createRoom(state: CanonicalGameState): Promise<void> {
    const { db } = ensureAdmin();
    await db
      .collection('rooms')
      .doc(state.roomId)
      .collection('server')
      .doc('state')
      .set(state);
    await syncProjections(db, state);
  }

  async getRoom(roomId: string): Promise<CanonicalGameState | null> {
    const { db } = ensureAdmin();
    const snap = await db
      .collection('rooms')
      .doc(roomId)
      .collection('server')
      .doc('state')
      .get();
    return snap.exists ? (snap.data() as CanonicalGameState) : null;
  }

  async getRoomIdByCode(roomCode: string): Promise<string | null> {
    const { db } = ensureAdmin();
    const snap = await db.collection('roomCodes').doc(roomCode.trim().toUpperCase()).get();
    return snap.exists ? ((snap.data()?.roomId as string) ?? null) : null;
  }

  async mutateRoom<T>(
    roomId: string,
    mutator: (state: CanonicalGameState) => { ok: true; value: T } | { ok: false; error: string }
  ): Promise<{ ok: true; state: CanonicalGameState; value: T } | { ok: false; error: string }> {
    const { db } = ensureAdmin();
    const stateRef = db.collection('rooms').doc(roomId).collection('server').doc('state');

    const txResult = await db.runTransaction(async (tx) => {
      const snap = await tx.get(stateRef);
      if (!snap.exists) {
        return { ok: false as const, error: 'Room not found.' };
      }
      const draft = structuredClone(snap.data() as CanonicalGameState);
      const res = mutator(draft);
      if (!res.ok) return res;
      tx.set(stateRef, draft);
      return { ok: true as const, state: draft, value: res.value };
    });

    if (txResult.ok) {
      await syncProjections(db, txResult.state);
    }
    return txResult;
  }

  subscribeRoom(_roomId: string, _listener: RoomListener): () => void {
    // In Firebase mode, clients subscribe directly via Firestore onSnapshot.
    return () => undefined;
  }
}

const singleton = new FirestoreGameStore();

export function getFirestoreStore(): GameStore {
  return singleton;
}
