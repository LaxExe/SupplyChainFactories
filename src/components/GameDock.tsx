'use client';

import React from 'react';
import { COMPANIES, GAME_CONSTANTS, type ClientGameView } from '@/engine';
import { playClick, playTabSwitch } from '@/lib/soundEffects';
import type { GameTab } from './GameHeader';
import { SoundToggleButton } from './SoundToggleButton';

interface GameDockProps {
  view: ClientGameView;
  tab: GameTab;
  onChangeTab: (tab: GameTab) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  busy: boolean;
  onToggleFinalize: () => Promise<void>;
  onOpenReveal: () => void;
  onLeaveGame: () => void;
}

export function TabIcon({ id }: { id: GameTab }) {
  const props = {
    width: 17,
    height: 17,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'shrink-0',
  };

  if (id === 'factory') {
    return (
      <svg {...props}>
        <path d="M3 20V10l6 4v-4l6 4V6h6v14z" />
      </svg>
    );
  }
  if (id === 'public') {
    return (
      <svg {...props}>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M8 9h8M8 13h8M8 17h5" />
      </svg>
    );
  }
  if (id === 'market') {
    return (
      <svg {...props}>
        <path d="M3 9h18l-1.5 11h-15z" />
        <path d="M2 9l2-5h16l2 5" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path d="M6 4h9l4 4v12H6z" />
      <path d="M15 4v4h4M9 12h6M9 16h4" />
    </svg>
  );
}

export function GameDock({
  view,
  tab,
  onChangeTab,
  theme,
  onToggleTheme,
  busy,
  onToggleFinalize,
  onOpenReveal,
  onLeaveGame,
}: GameDockProps) {
  const company = view.me.company ? COMPANIES[view.me.company] : null;
  const activePlayers = view.room.playerIds
    .map((id) => view.room.players[id])
    .filter((p) => !p.removed);
  const readyCount = activePlayers.filter((p) => p.finalized).length;

  return (
    <div className="fixed inset-x-0 bottom-4 z-40 px-4 sm:px-6 pointer-events-none">
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-end justify-between gap-3">
        {/* Bottom-left: company/name/room stamp with integrated Sun/Moon theme toggle + 4-tab nav dock */}
        <div className="pointer-events-auto flex flex-col items-start gap-2">
          <div
            className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[var(--ink)] pl-3.5 pr-1.5 py-1 text-[13px] font-semibold shadow-[2px_2px_0_var(--ink)]"
            style={{ background: 'var(--card)', color: 'var(--ink)' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 20V10l6 4v-4l6 4V6h6v14z" />
            </svg>
            <span className="font-display font-bold">{company?.name ?? 'Factory'}</span>
            <span className="text-[var(--muted)]">
              · {view.me.displayName} · {view.room.roomCode}
            </span>
            <span className="w-px h-4 mx-0.5" style={{ background: 'var(--rule)' }} aria-hidden="true" />
            <button
              type="button"
              onClick={() => {
                playClick();
                onToggleTheme();
              }}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition hover:bg-[var(--subtle-bg)]"
              style={{ color: 'var(--ink)' }}
            >
              {theme === 'light' ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                </svg>
              )}
            </button>
            <SoundToggleButton compact />
            <button
              type="button"
              onClick={onLeaveGame}
              className="rounded-full px-2.5 py-0.5 cursor-pointer transition hover:bg-[var(--subtle-bg)]"
              style={{ color: 'var(--ink)' }}
            >
              Leave game
            </button>
          </div>

          <nav className="scf-dock" aria-label="Game navigation">
            {(
              [
                { id: 'public', label: 'Public' },
                { id: 'factory', label: 'Factory' },
                { id: 'market', label: 'Market' },
                { id: 'contracts', label: 'Contracts' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                className={`scf-dock-tab ${tab === t.id ? 'is-active' : ''}`}
                aria-current={tab === t.id ? 'page' : undefined}
                onClick={() => {
                  if (tab !== t.id) playTabSwitch();
                  onChangeTab(t.id);
                }}
              >
                <TabIcon id={t.id} />
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Bottom-right: large floating Night / Cash / Points / Reveal / Finalize dock */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <div className="scf-dock">
            <span className="scf-dock-stat">
              <span className="text-[var(--muted)] font-medium text-[14px]">Night</span>
              <span>
                {view.room.round}/{GAME_CONSTANTS.ROUNDS}
              </span>
            </span>

            <span
              className="scf-dock-stat"
              style={{
                background: 'var(--upg-pill)',
                borderColor: 'var(--upg-border)',
                color: 'var(--upg-accent)',
              }}
            >
              ${view.me.cash}
            </span>

            <span
              className="scf-dock-stat"
              style={{
                background: 'var(--ord-pill)',
                borderColor: 'var(--ord-border)',
                color: 'var(--ord-accent)',
              }}
            >
              {view.me.points} {view.me.points === 1 ? 'pt' : 'pts'}
            </span>

            {view.room.lastReveal && (
              <button
                type="button"
                className="scf-btn"
                onClick={onOpenReveal}
              >
                Reveal {view.room.lastReveal.round}
              </button>
            )}

            <button
              type="button"
              className={`scf-dock-cta ${view.me.finalized ? 'is-undo' : ''}`}
              disabled={busy}
              onClick={onToggleFinalize}
            >
              {view.me.finalized ? 'Undo finalize' : 'Finalize'} · {readyCount}/{activePlayers.length}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
