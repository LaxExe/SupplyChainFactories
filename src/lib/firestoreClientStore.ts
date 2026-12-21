'use client';

import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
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

export async function firestoreCreateRoom(
  db: Firestore,
  uid: string,
  displayName: string
): Promise<{ ok: true; roomId: string; roomCode: string; view: ClientGameView } | { ok: false; error: string }> {
  const trimmed = displayName.trim().slice(0, 24);
  if (!trimmed) return { ok: false, error: 'Please enter your name.' };

  let roomCode = generateRoomCode();
  for (let i = 0; i < 5; i++) {
    const codeSnap = await getDoc(doc(db, 'roomCodes', roomCode));
    if (!codeSnap.exists()) break;
    roomCode = generateRoomCode();
  }

  const roomId = generateRoomId();
  const seed = generateSeed();
  const state = createRoomState(roomId, roomCode, uid, trimmed, seed);
  const envelope = toEnvelope(state);

  await setDoc(doc(db, 'rooms', roomId), envelope);
  await setDoc(doc(db, 'roomCodes', roomCode), {
    roomId,
    hostUid: uid,
    createdAt: state.createdAt,
  });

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
