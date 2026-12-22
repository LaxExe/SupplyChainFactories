'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ClientGameView, GameAction } from '@/engine';
import {
  ensureAnonymousSignIn,
  getFirebaseClient,
  isFirebaseClientConfigured,
} from '@/lib/firebaseClient';
import {
  firestoreCreateRoom,
  firestoreJoinRoom,
  firestoreLeaveGame,
  firestorePurgeStaleData,
  firestoreSendAction,
  firestoreSubscribeRoom,
} from '@/lib/firestoreClientStore';
import {
  localCreateRoom,
  localJoinRoom,
  localLeaveGame,
  localPurgeStaleRooms,
  localSendAction,
  localSubscribeRoom,
} from '@/lib/browserLocalStore';
import {
  playClick,
  playCoin,
  playError,
  playFinalize,
  playReveal,
  playSeal,
  playSwitchToggle,
} from '@/lib/soundEffects';

function playSoundForAction(action: GameAction) {
  switch (action.type) {
    case 'setMachine':
      playSwitchToggle(
        action.runSetting === 'off' ? 0 : action.runSetting === 'once' ? 1 : 2
      );
      break;
    case 'vendorBuy':
    case 'vendorSell':
      playCoin();
      break;
    case 'pickOrder':
      if (action.pick === null) playError();
      else playSeal();
      break;
    case 'pickCard':
    case 'postContract':
    case 'sendOffer':
    case 'acceptOffer':
    case 'chooseCrate':
    case 'attachUpgrade':
    case 'chooseDeepShaftsMine':
    case 'choosePrivateOrder':
      playSeal();
      break;
    case 'finalize':
      playFinalize(true);
      break;
    case 'unfinalize':
      playFinalize(false);
      break;
    case 'startGame':
      playReveal();
      break;
    case 'throwAwayMachine':
    case 'cancelContract':
    case 'withdrawOffer':
    case 'declinePost':
    case 'unpickCard':
    case 'clearCardPicks':
      playError();
      break;
    default:
      playClick();
      break;
  }
}

function getOrCreateTabPlayerId(): string {
  if (typeof window === 'undefined') return 'server';
  const key = 'scf_player_id';
  let existing = window.sessionStorage.getItem(key);
  if (!existing) {
    existing = `p_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    window.sessionStorage.setItem(key, existing);
  }
  return existing;
}

export function useGameRoom() {
  const [playerId, setPlayerId] = useState<string>('');
  const [roomId, setRoomId] = useState<string | null>(null);
  const [view, setView] = useState<ClientGameView | null>(null);
  const [mode, setMode] = useState<'firebase' | 'local'>('local');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Initialize theme + auth (Firebase Anonymous Auth if configured, else local tab ID)
  useEffect(() => {
    let cancelled = false;
    const savedTheme = window.localStorage.getItem('scf_theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
      setTheme(savedTheme);
      document.documentElement.setAttribute('data-theme', savedTheme);
    }

    const savedRoom = window.sessionStorage.getItem('scf_room_id');

    const init = async () => {
      if (isFirebaseClientConfigured()) {
        try {
          const session = await ensureAnonymousSignIn();
          if (!cancelled && session) {
            setPlayerId(session.uid);
            setMode('firebase');
            if (savedRoom) setRoomId(savedRoom);
            setReady(true);
            const client = getFirebaseClient();
            if (client) void firestorePurgeStaleData(client.db);
            return;
          }
        } catch {
          // Gracefully fall back to local multi-tab store if Auth fails (e.g. offline/domain not allowed)
        }
      }
      if (!cancelled) {
        setPlayerId(getOrCreateTabPlayerId());
        setMode('local');
        localPurgeStaleRooms();
        if (savedRoom) setRoomId(savedRoom);
        setReady(true);
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('scf_theme', theme);
    }
  }, [theme]);

  // Real-time room subscription (Firestore onSnapshot or BroadcastChannel/localStorage)
  useEffect(() => {
    if (!ready || !roomId || !playerId) return;

    const handleMissing = () => {
      window.sessionStorage.removeItem('scf_room_id');
      setRoomId(null);
      setView(null);
    };

    if (mode === 'firebase') {
      const client = getFirebaseClient();
      if (!client) return;
      return firestoreSubscribeRoom(client.db, roomId, playerId, setView, handleMissing);
    }

    return localSubscribeRoom(roomId, playerId, setView, handleMissing);
  }, [ready, mode, roomId, playerId]);

  const clearError = useCallback(() => setError(null), []);

  const toggleTheme = useCallback(async () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    if (roomId && playerId) {
      if (mode === 'firebase') {
        const client = getFirebaseClient();
        if (client) {
          await firestoreSendAction(client.db, roomId, playerId, {
            type: 'setTheme',
            theme: next,
          }).catch(() => undefined);
        }
      } else {
        localSendAction(roomId, playerId, { type: 'setTheme', theme: next });
      }
    }
  }, [theme, roomId, playerId, mode]);

  const createRoom = useCallback(
    async (displayName: string, initialBots = 0) => {
      if (!playerId) return false;
      setBusy(true);
      setError(null);
      try {
        const res =
          mode === 'firebase' && getFirebaseClient()
            ? await firestoreCreateRoom(getFirebaseClient()!.db, playerId, displayName, initialBots)
            : localCreateRoom(playerId, displayName, initialBots);
        if (!res.ok) {
          setError(res.error);
          return false;
        }
        window.sessionStorage.setItem('scf_room_id', res.roomId);
        setRoomId(res.roomId);
        setView(res.view);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not create room.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [playerId, mode]
  );

  const joinRoom = useCallback(
    async (roomCode: string, displayName: string) => {
      if (!playerId) return false;
      setBusy(true);
      setError(null);
      try {
        const res =
          mode === 'firebase' && getFirebaseClient()
            ? await firestoreJoinRoom(getFirebaseClient()!.db, playerId, roomCode, displayName)
            : localJoinRoom(playerId, roomCode, displayName);
        if (!res.ok) {
          setError(res.error);
          return false;
        }
        window.sessionStorage.setItem('scf_room_id', res.roomId);
        setRoomId(res.roomId);
        setView(res.view);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not join room.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [playerId, mode]
  );

  const sendAction = useCallback(
    async (action: GameAction): Promise<{ ok: boolean; triggeredReveal?: boolean }> => {
      if (!roomId || !playerId) return { ok: false };
      setBusy(true);
      setError(null);
      try {
        const res =
          mode === 'firebase' && getFirebaseClient()
            ? await firestoreSendAction(getFirebaseClient()!.db, roomId, playerId, action)
            : localSendAction(roomId, playerId, action);
        if (!res.ok) {
          playError();
          setError(res.error);
          return { ok: false };
        }
        if (res.triggeredReveal) {
          playReveal();
        } else {
          playSoundForAction(action);
        }
        setView(res.view);
        return { ok: true, triggeredReveal: res.triggeredReveal };
      } catch (err) {
        playError();
        setError(err instanceof Error ? err.message : 'Action failed.');
        return { ok: false };
      } finally {
        setBusy(false);
      }
    },
    [roomId, playerId, mode]
  );

  const leaveRoom = useCallback(async () => {
    const currentRoom = roomId;
    const currentPlayer = playerId;
    // Leave the UI immediately, then tell the room (others keep playing)
    window.sessionStorage.removeItem('scf_room_id');
    setRoomId(null);
    setView(null);
    setError(null);
    if (!currentRoom || !currentPlayer) return;
    try {
      if (mode === 'firebase' && getFirebaseClient()) {
        await firestoreLeaveGame(getFirebaseClient()!.db, currentRoom, currentPlayer);
      } else {
        localLeaveGame(currentRoom, currentPlayer);
      }
    } catch {
      // best-effort; stale data is purged automatically
    }
  }, [roomId, playerId, mode]);

  return {
    playerId,
    roomId,
    view,
    mode,
    ready,
    error,
    busy,
    theme,
    toggleTheme,
    clearError,
    createRoom,
    joinRoom,
    sendAction,
    leaveRoom,
  };
}
