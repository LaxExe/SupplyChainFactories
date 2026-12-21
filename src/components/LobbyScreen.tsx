'use client';

import React, { useState } from 'react';
import type { ClientGameView } from '@/engine';

interface LobbyScreenProps {
  view: ClientGameView | null;
  mode: 'firebase' | 'local';
  busy: boolean;
  error: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onCreateRoom: (displayName: string) => Promise<boolean>;
  onJoinRoom: (roomCode: string, displayName: string) => Promise<boolean>;
  onStartGame: () => Promise<void>;
  onLeaveRoom: () => void;
}

export function LobbyScreen({
  view,
  mode,
  busy,
  error,
  theme,
  onToggleTheme,
  onCreateRoom,
  onJoinRoom,
  onStartGame,
  onLeaveRoom,
}: LobbyScreenProps) {
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl flex flex-col gap-7">
        {/* Editorial header directly on the warm paper table */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-11 h-11 rounded-xl border-[1.5px] border-[var(--ink)] flex items-center justify-center shadow-[2px_2px_0_var(--ink)]"
              style={{ background: 'var(--card)' }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 20V10l6 4v-4l6 4V6h6v14z" />
              </svg>
            </div>
            <div>
              <h1 className="font-display text-3xl font-bold leading-tight tracking-tight">
                SupplyChainFactories
              </h1>
              <p className="text-[14px] text-[var(--muted)]">
                {mode === 'firebase'
                  ? 'Firebase Live · multiplayer ready'
                  : 'Local Browser Mode · multi-tab ready'}
              </p>
            </div>
          </div>
          <button type="button" className="scf-btn scf-btn-sm" onClick={onToggleTheme}>
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>
        </div>

        <div className="flex flex-col gap-1">
          <p className="font-display text-xl font-semibold">
            Build a factory. Out-trade your friends.
          </p>
          <p className="text-[15px] text-[var(--muted)]">
            3–4 players, one computer each, about 35 minutes
          </p>
        </div>

        {error && (
          <div className="scf-panel p-3 border-dashed text-[14px] font-medium">
            {error}
          </div>
        )}

        {!view ? (
          <div className="scf-panel p-6 flex flex-col gap-5">
            <label className="flex flex-col gap-1.5">
              <span className="text-[15px] font-semibold">Your name</span>
              <input
                type="text"
                className="scf-input"
                placeholder="e.g. Ana"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end justify-between">
              <button
                type="button"
                className="scf-btn scf-btn-primary py-2.5 px-6"
                disabled={busy || !name.trim()}
                onClick={() => onCreateRoom(name.trim())}
              >
                Host a new game
              </button>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="Room code"
                  className="scf-input w-36 uppercase tracking-wider font-display font-bold"
                  placeholder="Room code"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                />
                <button
                  type="button"
                  className="scf-btn py-2.5 px-5"
                  disabled={busy || !name.trim() || !joinCode.trim()}
                  onClick={() => onJoinRoom(joinCode.trim(), name.trim())}
                >
                  Join
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="scf-panel p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--rule)]">
              <div>
                <div className="text-[13px] text-[var(--muted)] font-medium">Room code</div>
                <div className="font-display text-3xl font-bold tracking-widest">
                  {view.room.roomCode}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="scf-btn"
                  onClick={() => handleCopy(view.room.roomCode)}
                >
                  {copied ? 'Copied!' : 'Copy code'}
                </button>
                <button type="button" className="scf-btn scf-btn-ghost" onClick={onLeaveRoom}>
                  Leave
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((seatIdx) => {
                const uid = view.room.playerIds[seatIdx];
                const player = uid ? view.room.players[uid] : null;
                if (!player) {
                  return (
                    <div
                      key={seatIdx}
                      className="rounded-xl border-[1.5px] border-dashed border-[var(--rule)] p-4 text-[15px] text-[var(--muted)] flex items-center justify-center"
                    >
                      Waiting for a player
                    </div>
                  );
                }
                const isHost = uid === view.room.hostUid;
                return (
                  <div
                    key={uid}
                    className="rounded-xl border border-[var(--ink)] bg-[var(--table)] p-4 flex items-center justify-between gap-2"
                  >
                    <span className="font-display font-bold text-[16px] truncate">
                      {player.displayName}
                      {uid === view.me.uid ? ' (you)' : ''}
                    </span>
                    <span className={`scf-badge ${isHost ? 'scf-badge-solid' : 'scf-badge-upgrade'}`}>
                      {isHost ? 'Host' : 'Ready'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--rule)]">
              <p className="text-[15px]">
                {(() => {
                  const count = view.room.playerIds.length;
                  const hostName = view.room.players[view.room.hostUid]?.displayName ?? 'The host';
                  if (count < 3) {
                    return `${count} of 4 players. Waiting for ${3 - count} more to start.`;
                  }
                  if (count === 3) {
                    return `3 of 4 players. ${hostName} can start now or wait for one more.`;
                  }
                  return `4 of 4 players. ${hostName} can start now.`;
                })()}
              </p>

              {view.me.uid === view.room.hostUid && (
                <button
                  type="button"
                  className="scf-btn scf-btn-primary py-2.5 px-6"
                  disabled={busy || view.room.playerIds.length < 3}
                  onClick={onStartGame}
                >
                  Start game
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
