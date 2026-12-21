'use client';

import React from 'react';
import { COMPANIES, GAME_CONSTANTS, type ClientGameView } from '@/engine';

export type GameTab = 'factory' | 'public' | 'market' | 'contracts';

interface GameHeaderProps {
  view: ClientGameView;
  tab: GameTab;
  onChangeTab: (tab: GameTab) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  busy: boolean;
  onToggleFinalize: () => Promise<void>;
  onOpenReveal: () => void;
}

export function GameHeader({
  view,
  tab,
  onChangeTab,
  theme,
  onToggleTheme,
  busy,
  onToggleFinalize,
  onOpenReveal,
}: GameHeaderProps) {
  const company = view.me.company ? COMPANIES[view.me.company] : null;
  const activePlayers = view.room.playerIds
    .map((id) => view.room.players[id])
    .filter((p) => !p.removed);
  const readyCount = activePlayers.filter((p) => p.finalized).length;

  return (
    <header
      className="sticky top-0 z-20 px-4 py-3 border-b"
      style={{
        background: 'var(--table)',
        borderColor: 'var(--rule)',
      }}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Logo + factory name */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-lg border-[1.5px] border-[var(--ink)] flex items-center justify-center shrink-0"
            style={{ background: 'var(--card)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 20V10l6 4v-4l6 4V6h6v14z" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-[16px] leading-tight truncate">
              {company?.name ?? 'Factory'}
            </div>
            <div className="text-[13px] text-[var(--muted)] leading-tight truncate">
              {view.me.displayName} · {view.room.roomCode}
            </div>
          </div>
        </div>

        {/* Navigation tabs */}
        <nav
          className="inline-flex items-center gap-1 p-1 rounded-full border"
          style={{ background: 'var(--card)', borderColor: 'var(--rule)' }}
          aria-label="Game tabs"
        >
          {(
            [
              { id: 'factory', label: 'Factory' },
              { id: 'public', label: 'Public' },
              { id: 'contracts', label: 'Contracts' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              className={`rounded-full px-4 py-1.5 text-[14px] font-semibold cursor-pointer transition ${
                tab === t.id
                  ? 'bg-[var(--ink)] text-[var(--card)]'
                  : 'text-[var(--ink)] hover:bg-[var(--subtle-bg)]'
              }`}
              onClick={() => onChangeTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {/* Stats + Finalize */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="scf-badge">
            <span className="text-[var(--muted)] font-normal">Night</span>
            <strong className="font-display">
              {view.room.round}/{GAME_CONSTANTS.ROUNDS}
            </strong>
          </span>
          <span className="scf-badge scf-badge-upgrade font-display">
            ${view.me.cash}
          </span>
          <span className="scf-badge scf-badge-order font-display">
            {view.me.points} {view.me.points === 1 ? 'pt' : 'pts'}
          </span>

          {view.room.lastReveal && (
            <button
              type="button"
              className="scf-btn scf-btn-sm"
              onClick={onOpenReveal}
            >
              Reveal {view.room.lastReveal.round}
            </button>
          )}

          <button type="button" className="scf-btn scf-btn-sm" onClick={onToggleTheme}>
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>

          <button
            type="button"
            className={`scf-btn ${view.me.finalized ? '' : 'scf-btn-primary'}`}
            disabled={busy}
            onClick={onToggleFinalize}
          >
            {view.me.finalized ? 'Undo finalize' : 'Finalize'} · {readyCount}/{activePlayers.length}
          </button>
        </div>
      </div>
    </header>
  );
}
