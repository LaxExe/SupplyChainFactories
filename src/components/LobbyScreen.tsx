'use client';

import React, { useEffect, useState } from 'react';
import type { ClientGameView } from '@/engine';
import { HowToPlayGuide } from './HowToPlayGuide';
import { SceneBackdrop } from './SceneBackdrop';
import { SoundToggleButton } from './SoundToggleButton';
import { playClick } from '@/lib/soundEffects';

interface LobbyScreenProps {
  view: ClientGameView | null;
  mode: 'firebase' | 'local';
  busy: boolean;
  error: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onCreateRoom: (displayName: string, initialBots?: number) => Promise<boolean>;
  onJoinRoom: (roomCode: string, displayName: string) => Promise<boolean>;
  onAddBot: () => Promise<void>;
  onRemoveBot: (targetUid: string) => Promise<void>;
  onStartGame: () => Promise<void>;
  onLeaveRoom: () => void;
}

const JUMP_LINKS = [
  { id: 'lobby-top', label: 'Host / Join' },
  { id: 'how-to-play', label: 'Walkthrough' },
  { id: 'htp-machines', label: 'Machines' },
  { id: 'htp-orders', label: 'Orders' },
  { id: 'htp-deals', label: 'Deals' },
] as const;

export function LobbyScreen({
  view,
  mode,
  busy,
  error,
  theme,
  onToggleTheme,
  onCreateRoom,
  onJoinRoom,
  onAddBot,
  onRemoveBot,
  onStartGame,
  onLeaveRoom,
}: LobbyScreenProps) {
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('lobby-top');
  const [scrolledDown, setScrolledDown] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolledDown(window.scrollY > 360);
      let current: string = 'lobby-top';
      for (const link of JUMP_LINKS) {
        const el = document.getElementById(link.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 180) {
            current = link.id;
          }
        }
      }
      setActiveSection(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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
    <main id="lobby-top" className="relative min-h-screen px-4 sm:px-6 pt-10 sm:pt-14 pb-32 scroll-mt-4">
      <SceneBackdrop scene="factory" />

      <div className="relative z-10 flex flex-col gap-12 sm:gap-16">
        {/* Top Hero & Host/Join Room Card */}
        <section className="w-full max-w-2xl mx-auto flex flex-col gap-7">
          {/* Editorial header directly on the warm paper table */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-3xl font-bold leading-tight tracking-tight">
                  SupplyChainFactories
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onToggleTheme();
                  }}
                  aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                  title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                  className="w-8 h-8 rounded-full border border-[var(--rule)] flex items-center justify-center cursor-pointer transition hover:bg-[var(--subtle-bg)]"
                  style={{ background: 'var(--card)', color: 'var(--ink)' }}
                >
                  {theme === 'light' ? (
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
                    </svg>
                  ) : (
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                    </svg>
                  )}
                </button>
                <SoundToggleButton />
              </div>
              <p className="text-[14px] text-[var(--muted)]">
                {mode === 'firebase'
                  ? 'Firebase Live · multiplayer ready'
                  : 'Local Browser Mode · multi-tab ready'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <p className="font-display text-xl font-semibold">
                Build a factory. Out-trade your friends.
              </p>
              <p className="text-[15px] text-[var(--muted)]">
                3–4 players, one computer each, about 35 minutes
              </p>
            </div>
            <button
              type="button"
              className="scf-btn scf-btn-sm"
              onClick={() => scrollToSection('how-to-play')}
            >
              How to play ↓
            </button>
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
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="scf-btn scf-btn-primary py-2.5 px-5"
                    disabled={busy || !name.trim()}
                    onClick={() => onCreateRoom(name.trim(), 0)}
                  >
                    Host a new game
                  </button>
                  <button
                    type="button"
                    className="scf-btn py-2.5 px-4"
                    disabled={busy || !name.trim()}
                    onClick={() => onCreateRoom(name.trim(), 2)}
                    title="Create a room pre-filled with 2 Medium AI opponents"
                  >
                    Solo vs 2 Bots
                  </button>
                </div>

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
                  const isBot = Boolean(player.isBot);
                  const canRemoveBot = isBot && view.me.uid === view.room.hostUid;
                  return (
                    <div
                      key={uid}
                      className="rounded-xl border border-[var(--ink)] bg-[var(--table)] p-4 flex items-center justify-between gap-2"
                    >
                      <span className="font-display font-bold text-[16px] truncate">
                        {player.displayName}
                        {uid === view.me.uid ? ' (you)' : ''}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`scf-badge ${
                            isHost
                              ? 'scf-badge-solid'
                              : isBot
                              ? 'scf-badge-order'
                              : 'scf-badge-upgrade'
                          }`}
                        >
                          {isHost ? 'Host' : isBot ? 'Medium AI' : 'Ready'}
                        </span>
                        {canRemoveBot && (
                          <button
                            type="button"
                            className="w-6 h-6 rounded-full border border-[var(--rule)] flex items-center justify-center text-[13px] font-bold cursor-pointer hover:bg-[var(--card)]"
                            disabled={busy}
                            onClick={() => onRemoveBot(uid)}
                            aria-label={`Remove ${player.displayName}`}
                            title="Remove bot"
                          >
                            ×
                          </button>
                        )}
                      </div>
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
                  <div className="flex flex-wrap items-center gap-2">
                    {view.room.playerIds.length < 4 && (
                      <button
                        type="button"
                        className="scf-btn py-2 px-4"
                        disabled={busy}
                        onClick={onAddBot}
                      >
                        + Add Bot
                      </button>
                    )}
                    <button
                      type="button"
                      className="scf-btn scf-btn-primary py-2.5 px-6"
                      disabled={busy || view.room.playerIds.length < 3}
                      onClick={onStartGame}
                    >
                      Start game
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Natural divider leading into the full illustrated How to Play guide */}
        <div className="w-full max-w-5xl mx-auto flex items-center gap-4 text-[var(--muted)]" aria-hidden="true">
          <div className="flex-1 border-t border-dashed border-[var(--rule)]" />
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 20V10l6 4v-4l6 4V6h6v14z" />
          </svg>
          <div className="flex-1 border-t border-dashed border-[var(--rule)]" />
        </div>

        <HowToPlayGuide onScrollToPlay={() => scrollToSection('lobby-top')} />
      </div>

      {/* Cool floating bottom strip */}
      <div className="fixed inset-x-0 bottom-4 z-40 px-4 sm:px-6 pointer-events-none">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-end justify-between gap-3">
          <nav className="pointer-events-auto scf-dock" aria-label="Lobby quick jump">
            {JUMP_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                className={`scf-dock-tab !text-[14px] sm:!text-[15px] !py-2 !px-3 sm:!px-4 ${
                  activeSection === link.id ? 'is-active' : ''
                }`}
                onClick={() => scrollToSection(link.id)}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="pointer-events-auto scf-dock hidden md:flex">
            <span className="scf-dock-stat !text-[13px] !py-1.5 !px-3">3–4 players</span>
            <span className="scf-dock-stat !text-[13px] !py-1.5 !px-3">15 rounds</span>
            <span
              className="scf-dock-stat !text-[13px] !py-1.5 !px-3"
              style={{
                background: 'var(--upg-pill)',
                borderColor: 'var(--upg-border)',
                color: 'var(--upg-accent)',
              }}
            >
              Simultaneous
            </span>
            <button
              type="button"
              className="scf-dock-cta !text-[14px] !py-2 !px-4"
              onClick={() => scrollToSection(scrolledDown ? 'lobby-top' : 'how-to-play')}
            >
              {scrolledDown ? 'Scroll to play ↑' : 'How to play ↓'}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
