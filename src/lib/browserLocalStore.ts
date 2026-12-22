'use client';

import {
  applyGameAction,
  createRoomState,
  joinRoom as engineJoinRoom,
  projectClientView,
  type CanonicalGameState,
  type ClientGameView,
  type GameAction,
} from '@/engine';
import { generateRoomCode } from './firestoreClientStore';

const STORAGE_PREFIX = 'scf_local_room_';
const CODE_PREFIX = 'scf_local_code_';
const CHANNEL_NAME = 'scf_rooms';

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  return new BroadcastChannel(CHANNEL_NAME);
}

function readRoom(roomId: string): CanonicalGameState | null {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${roomId}`);
    return raw ? (JSON.parse(raw) as CanonicalGameState) : null;
  } catch {
    return null;
  }
}

function writeRoom(state: CanonicalGameState): void {
  window.localStorage.setItem(`${STORAGE_PREFIX}${state.roomId}`, JSON.stringify(state));
  window.localStorage.setItem(`${CODE_PREFIX}${state.roomCode.toUpperCase()}`, state.roomId);
  const ch = getChannel();
  if (ch) {
    ch.postMessage({ type: 'room_updated', roomId: state.roomId });
    ch.close();
  }
}

export function localDeleteRoom(roomId: string, roomCode?: string): void {
  window.localStorage.removeItem(`${STORAGE_PREFIX}${roomId}`);
  if (roomCode) window.localStorage.removeItem(`${CODE_PREFIX}${roomCode.toUpperCase()}`);
  const ch = getChannel();
  if (ch) {
    ch.postMessage({ type: 'room_updated', roomId });
    ch.close();
  }
}

export function localLeaveGame(roomId: string, uid: string): void {
  const current = readRoom(roomId);
  if (!current || !current.players[uid]) return;
  const hostLeavingLobby = current.phase === 'lobby' && uid === current.hostUid;
  if (!hostLeavingLobby) {
    const res = applyGameAction(current, uid, { type: 'leaveGame' });
    if (!res.ok) return;
  }
  const stillActiveHumans = current.playerIds.filter(
    (id) => current.players[id] && !current.players[id].removed && !current.players[id].isBot
  );
  if (hostLeavingLobby || stillActiveHumans.length === 0) {
    localDeleteRoom(roomId, current.roomCode);
  } else {
    writeRoom(current);
  }
}

/** Delete locally stored rooms that have been inactive for a while. */
export function localPurgeStaleRooms(): void {
  try {
    const cutoff = Date.now() - 125 * 60 * 1000;
    // Snapshot the keys first: removing entries while indexing would skip some
    const keys = Object.keys(window.localStorage);
    for (const key of keys.filter((k) => k.startsWith(STORAGE_PREFIX))) {
      const room = readRoom(key.slice(STORAGE_PREFIX.length));
      if (!room || room.updatedAt < cutoff) window.localStorage.removeItem(key);
    }
    for (const key of keys.filter((k) => k.startsWith(CODE_PREFIX))) {
      const roomId = window.localStorage.getItem(key);
      if (!roomId || !readRoom(roomId)) window.localStorage.removeItem(key);
    }
  } catch {
    // best-effort cleanup only
  }
}

export function localCreateRoom(
  uid: string,
  displayName: string,
  initialBots = 0
): { ok: true; roomId: string; roomCode: string; view: ClientGameView } | { ok: false; error: string } {
  const trimmed = displayName.trim().slice(0, 24);
  if (!trimmed) return { ok: false, error: 'Please enter your name.' };

  localPurgeStaleRooms();

  let roomCode = generateRoomCode();
  for (let i = 0; i < 5; i++) {
    if (!window.localStorage.getItem(`${CODE_PREFIX}${roomCode}`)) break;
    roomCode = generateRoomCode();
  }

  const roomId = `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const state = createRoomState(roomId, roomCode, uid, trimmed, Date.now() | 0);
  for (let i = 0; i < Math.min(3, Math.max(0, initialBots)); i++) {
    applyGameAction(state, uid, { type: 'addBot' });
  }
  writeRoom(state);

  return {
    ok: true,
    roomId,
    roomCode,
    view: projectClientView(state, uid),
  };
}

export function localJoinRoom(
  uid: string,
  roomCode: string,
  displayName: string
): { ok: true; roomId: string; roomCode: string; view: ClientGameView } | { ok: false; error: string } {
  const code = roomCode.trim().toUpperCase();
  const trimmed = displayName.trim().slice(0, 24);
  if (!code) return { ok: false, error: 'Enter a room code.' };
  if (!trimmed) return { ok: false, error: 'Enter your name.' };

  const roomId = window.localStorage.getItem(`${CODE_PREFIX}${code}`);
  if (!roomId) return { ok: false, error: 'Room code not found.' };

  const current = readRoom(roomId);
  if (!current) return { ok: false, error: 'Room not found.' };

  const res = engineJoinRoom(current, uid, trimmed);
  if (!res.ok) return res;
  writeRoom(current);

  return {
    ok: true,
    roomId,
    roomCode: current.roomCode,
    view: projectClientView(current, uid),
  };
}

export function localSendAction(
  roomId: string,
  uid: string,
  action: GameAction
): { ok: true; triggeredReveal: boolean; view: ClientGameView } | { ok: false; error: string } {
  const current = readRoom(roomId);
  if (!current) return { ok: false, error: 'Room not found.' };

  const res = applyGameAction(current, uid, action);
  if (!res.ok) return res;
  writeRoom(current);

  return {
    ok: true,
    triggeredReveal: res.triggeredReveal,
    view: projectClientView(current, uid),
  };
}

export function localSubscribeRoom(
  roomId: string,
  uid: string,
  onView: (view: ClientGameView) => void,
  onMissing: () => void
): () => void {
  const emit = () => {
    const state = readRoom(roomId);
    if (!state || !state.players[uid]) {
      onMissing();
      return;
    }
    onView(projectClientView(state, uid));
  };

  emit();

  const ch = getChannel();
  const onBroadcast = (evt: MessageEvent) => {
    if (evt.data?.type === 'room_updated' && evt.data?.roomId === roomId) {
      emit();
    }
  };
  ch?.addEventListener('message', onBroadcast);

  const onStorage = (evt: StorageEvent) => {
    if (evt.key === `${STORAGE_PREFIX}${roomId}`) {
      emit();
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    ch?.removeEventListener('message', onBroadcast);
    ch?.close();
    window.removeEventListener('storage', onStorage);
  };
}
