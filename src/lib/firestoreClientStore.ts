'use client';

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import {
  applyGameAction,
  createRoomState,
  joinRoom as engineJoinRoom,
  projectClientView,
  type CanonicalGameState,
  type ClientGameView,
  type GameAction,
} from '@/engine';

export interface FirestoreRoomEnvelope {
  roomId: string;
  roomCode: string;
  hostUid: string;
  status: CanonicalGameState['status'];
  round: number;
  phase: CanonicalGameState['phase'];
  playerIds: string[];
  stateJson: string;
  updatedAt: number;
}

export function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function generateRoomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Int32Array(1);
    crypto.getRandomValues(arr);
    return arr[0];
  }
  return Date.now() | 0;
}

function toEnvelope(state: CanonicalGameState): FirestoreRoomEnvelope {
  return {
    roomId: state.roomId,
    roomCode: state.roomCode.toUpperCase(),
    hostUid: state.hostUid,
    status: state.status,
    round: state.round,
    phase: state.phase,
    playerIds: [...state.playerIds],
    stateJson: JSON.stringify(state),
    updatedAt: state.updatedAt,
  };
}

function fromEnvelope(data: FirestoreRoomEnvelope): CanonicalGameState {
  return JSON.parse(data.stateJson) as CanonicalGameState;
}

/**
 * Leave a game. Others keep playing; the room (and its code) is deleted when the
 * host leaves the lobby or nobody active is left.
 */
export async function firestoreLeaveGame(
  db: Firestore,
  roomId: string,
  uid: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  let deleteCode: string | null = null;
  let shouldDelete = false;

  await runTransaction(db, async (tx) => {
    // The callback can be retried, so reset what an earlier attempt decided
    shouldDelete = false;
    deleteCode = null;
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const current = fromEnvelope(snap.data() as FirestoreRoomEnvelope);
    if (!current.players[uid]) return;
    const hostLeavingLobby = current.phase === 'lobby' && uid === current.hostUid;
    if (!hostLeavingLobby) {
      const res = applyGameAction(current, uid, { type: 'leaveGame' });
      if (!res.ok) return;
    }
    const stillActiveHumans = current.playerIds.filter(
      (id) => current.players[id] && !current.players[id].removed && !current.players[id].isBot
    );
    if (hostLeavingLobby || stillActiveHumans.length === 0) {
      shouldDelete = true;
      deleteCode = current.roomCode;
      tx.delete(roomRef);
    } else {
      tx.set(roomRef, toEnvelope(current));
    }
  });

  if (shouldDelete && deleteCode) {
    await deleteDoc(doc(db, 'roomCodes', deleteCode)).catch(() => undefined);
  }
}

const STALE_ROOM_MS = 125 * 60 * 1000; // 2h05m since last update
const STALE_CODE_MS = 183 * 60 * 1000; // 3h03m since creation

const PURGE_BATCH = 100;
const PURGE_MAX_BATCHES = 20;

async function purgeOlderThan(
  db: Firestore,
  collectionName: 'rooms' | 'roomCodes',
  timeField: 'updatedAt' | 'createdAt',
  cutoff: number
): Promise<void> {
  try {
    for (let i = 0; i < PURGE_MAX_BATCHES; i++) {
      const stale = await getDocs(
        query(collection(db, collectionName), where(timeField, '<', cutoff), limit(PURGE_BATCH))
      );
      await Promise.all(stale.docs.map((d) => deleteDoc(d.ref)));
      if (stale.size < PURGE_BATCH) return;
    }
  } catch (err) {
    // Cleanup must never block play, but a rules/permission problem should be visible
    console.warn(`Could not clean up old ${collectionName}`, err);
  }
}

/** Delete abandoned rooms and room codes left behind by old games. */
export async function firestorePurgeStaleData(db: Firestore): Promise<void> {
  const now = Date.now();
  await Promise.all([
    purgeOlderThan(db, 'rooms', 'updatedAt', now - STALE_ROOM_MS),
    purgeOlderThan(db, 'roomCodes', 'createdAt', now - STALE_CODE_MS),
  ]);
}

export async function firestoreCreateRoom(
  db: Firestore,
  uid: string,
  displayName: string,
  initialBots = 0
): Promise<{ ok: true; roomId: string; roomCode: string; view: ClientGameView } | { ok: false; error: string }> {
  const trimmed = displayName.trim().slice(0, 24);
  if (!trimmed) return { ok: false, error: 'Please enter your name.' };

  // Clear out old data from earlier games before starting a new one
  await firestorePurgeStaleData(db);

  let roomCode = generateRoomCode();
  for (let i = 0; i < 5; i++) {
    const codeSnap = await getDoc(doc(db, 'roomCodes', roomCode));
    if (!codeSnap.exists()) break;
    roomCode = generateRoomCode();
  }

  const roomId = generateRoomId();
  const seed = generateSeed();
  const state = createRoomState(roomId, roomCode, uid, trimmed, seed);

  // Create room with only the host first to satisfy Firestore create security rules
  await setDoc(doc(db, 'rooms', roomId), toEnvelope(state));
  await setDoc(doc(db, 'roomCodes', roomCode), {
    roomId,
    hostUid: uid,
    createdAt: state.createdAt,
  });

  // Add any requested initial Medium AI bots via a host update
  const botCount = Math.min(3, Math.max(0, initialBots));
  if (botCount > 0) {
    for (let i = 0; i < botCount; i++) {
      applyGameAction(state, uid, { type: 'addBot' });
    }
    await setDoc(doc(db, 'rooms', roomId), toEnvelope(state));
  }

  return {
    ok: true,
    roomId,
    roomCode,
    view: projectClientView(state, uid),
  };
}

export async function firestoreJoinRoom(
  db: Firestore,
  uid: string,
  roomCode: string,
  displayName: string
): Promise<{ ok: true; roomId: string; roomCode: string; view: ClientGameView } | { ok: false; error: string }> {
  const code = roomCode.trim().toUpperCase();
  const trimmed = displayName.trim().slice(0, 24);
  if (!code) return { ok: false, error: 'Enter a room code.' };
  if (!trimmed) return { ok: false, error: 'Enter your name.' };

  const codeSnap = await getDoc(doc(db, 'roomCodes', code));
  if (!codeSnap.exists()) {
    return { ok: false, error: 'Room code not found.' };
  }
  const roomId = codeSnap.data().roomId as string;
  const roomRef = doc(db, 'rooms', roomId);

  let updatedState: CanonicalGameState | null = null;
  let errMsg: string | null = null;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) {
      errMsg = 'Room not found.';
      return;
    }
    const current = fromEnvelope(snap.data() as FirestoreRoomEnvelope);
    const res = engineJoinRoom(current, uid, trimmed);
    if (!res.ok) {
      errMsg = res.error;
      return;
    }
    tx.set(roomRef, toEnvelope(current));
    updatedState = current;
  });

  if (errMsg || !updatedState) {
    return { ok: false, error: errMsg ?? 'Could not join room.' };
  }

  const finalState = updatedState as CanonicalGameState;
  return {
    ok: true,
    roomId,
    roomCode: finalState.roomCode,
    view: projectClientView(finalState, uid),
  };
}

export async function firestoreSendAction(
  db: Firestore,
  roomId: string,
  uid: string,
  action: GameAction
): Promise<{ ok: true; triggeredReveal: boolean; view: ClientGameView } | { ok: false; error: string }> {
  const roomRef = doc(db, 'rooms', roomId);
  let updatedState: CanonicalGameState | null = null;
  let triggeredReveal = false;
  let errMsg: string | null = null;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) {
      errMsg = 'Room not found.';
      return;
    }
    const current = fromEnvelope(snap.data() as FirestoreRoomEnvelope);
    const res = applyGameAction(current, uid, action);
    if (!res.ok) {
      errMsg = res.error;
      return;
    }
    triggeredReveal = res.triggeredReveal;
    tx.set(roomRef, toEnvelope(current));
    updatedState = current;
  });

  if (errMsg || !updatedState) {
    return { ok: false, error: errMsg ?? 'Action failed.' };
  }

  return {
    ok: true,
    triggeredReveal,
    view: projectClientView(updatedState as CanonicalGameState, uid),
  };
}

export function firestoreSubscribeRoom(
  db: Firestore,
  roomId: string,
  uid: string,
  onView: (view: ClientGameView) => void,
  onMissing: () => void
): () => void {
  return onSnapshot(
    doc(db, 'rooms', roomId),
    (snap) => {
      if (!snap.exists()) {
        onMissing();
        return;
      }
      const state = fromEnvelope(snap.data() as FirestoreRoomEnvelope);
      if (!state.players[uid]) {
        onMissing();
        return;
      }
      onView(projectClientView(state, uid));
    },
    () => {
      onMissing();
    }
  );
}
