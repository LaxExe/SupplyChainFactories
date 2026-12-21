'use client';

import React from 'react';
import { COMPANIES, GAME_CONSTANTS, type ClientGameView } from '@/engine';

export type GameTab = 'factory' | 'public' | 'contracts';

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
    <header className="sticky top-0 z-20 px-4 pt-3 pb-2 bg-[var(--table)]">
      <div className="max-w-7xl mx-auto scf-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Logo + factory name */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-md border-[1.5px] border-[var(--ink)] flex items-center justify-center shrink-0">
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

        {/* Tabs */}
        <nav className="flex items-center gap-2" aria-label="Game tabs">
          {(['factory', 'public', 'contracts'] as GameTab[]).map((t) => (
            <button
              key={t}
              type="button"
              className={`scf-btn ${tab === t ? 'scf-btn-active' : ''}`}
              onClick={() => onChangeTab(t)}
            >
              {t === 'factory' ? 'Factory' : t === 'public' ? 'Public' : 'Contracts'}
            </button>
          ))}
        </nav>

        {/* Stats + Finalize */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 text-[15px]">
            <span>
              <span className="text-[var(--muted)] text-[13px] mr-1">Night</span>
              <strong className="font-display">
                {view.room.round} of {GAME_CONSTANTS.ROUNDS}
              </strong>
            </span>
            <span>
              <span className="text-[var(--muted)] text-[13px] mr-1">Cash</span>
              <strong className="font-display">${view.me.cash}</strong>
            </span>
            <span>
              <span className="text-[var(--muted)] text-[13px] mr-1">Pts</span>
              <strong className="font-display">{view.me.points}</strong>
            </span>
          </div>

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
            {view.me.finalized ? 'Undo finalize' : 'Finalize'} · {readyCount} of {activePlayers.length} ready
          </button>
        </div>
      </div>
    </header>
  );
}
