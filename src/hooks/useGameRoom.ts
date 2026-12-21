'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientGameView, GameAction } from '@/engine';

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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const pid = getOrCreateTabPlayerId();
    setPlayerId(pid);
    const savedTheme = window.localStorage.getItem('scf_theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
      setTheme(savedTheme);
      document.documentElement.setAttribute('data-theme', savedTheme);
    }
    const savedRoom = window.sessionStorage.getItem('scf_room_id');
    if (savedRoom) {
      setRoomId(savedRoom);
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('scf_theme', theme);
    }
  }, [theme]);

  const toggleTheme = useCallback(async () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    if (roomId && playerId) {
      try {
        await fetch(`/api/rooms/${roomId}/action`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-player-id': playerId,
          },
          body: JSON.stringify({ action: { type: 'setTheme', theme: next } }),
        });
      } catch {
        // ignore theme sync errors
      }
    }
  }, [theme, roomId, playerId]);

  // Subscribe to real-time updates when inside a room
  useEffect(() => {
    if (!roomId || !playerId) return;

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    const es = new EventSource(
      `/api/rooms/${encodeURIComponent(roomId)}/stream?uid=${encodeURIComponent(playerId)}`
    );
    eventSourceRef.current = es;

    es.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as { view?: ClientGameView; mode?: 'firebase' | 'local' };
        if (parsed.view) setView(parsed.view);
        if (parsed.mode) setMode(parsed.mode);
      } catch {
        // ignore malformed heartbeat
      }
    };

    es.onerror = () => {
      // Fallback poll once in case SSE restarted
      fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
        headers: { 'x-player-id': playerId },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.view) setView(data.view);
          if (data?.mode) setMode(data.mode);
          if (!data) {
            window.sessionStorage.removeItem('scf_room_id');
            setRoomId(null);
            setView(null);
          }
        })
        .catch(() => undefined);
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [roomId, playerId]);

  const clearError = useCallback(() => setError(null), []);

  const createRoom = useCallback(
    async (displayName: string) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-player-id': playerId,
          },
          body: JSON.stringify({ displayName }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? 'Could not create room.');
          return false;
        }
        window.sessionStorage.setItem('scf_room_id', data.roomId);
        setRoomId(data.roomId);
        setMode(data.mode ?? 'local');
        setView(data.view);
        return true;
      } catch {
        setError('Network error creating room.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [playerId]
  );

  const joinRoom = useCallback(
    async (roomCode: string, displayName: string) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch('/api/rooms/join', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-player-id': playerId,
          },
          body: JSON.stringify({ roomCode, displayName }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? 'Could not join room.');
          return false;
        }
        window.sessionStorage.setItem('scf_room_id', data.roomId);
        setRoomId(data.roomId);
        setMode(data.mode ?? 'local');
        setView(data.view);
        return true;
      } catch {
        setError('Network error joining room.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [playerId]
  );

  const sendAction = useCallback(
    async (action: GameAction): Promise<{ ok: boolean; triggeredReveal?: boolean }> => {
      if (!roomId || !playerId) return { ok: false };
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/action`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-player-id': playerId,
          },
          body: JSON.stringify({ action }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? 'Action failed.');
          return { ok: false };
        }
        if (data.view) setView(data.view);
        return { ok: true, triggeredReveal: Boolean(data.triggeredReveal) };
      } catch {
        setError('Network error sending action.');
        return { ok: false };
      } finally {
        setBusy(false);
      }
    },
    [roomId, playerId]
  );

  const leaveRoom = useCallback(() => {
    window.sessionStorage.removeItem('scf_room_id');
    setRoomId(null);
    setView(null);
    setError(null);
  }, []);

  return {
    playerId,
    roomId,
    view,
    mode,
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
