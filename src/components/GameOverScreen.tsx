'use client';

import React from 'react';
import { COMPANIES, type ClientGameView } from '@/engine';

interface GameOverScreenProps {
  view: ClientGameView;
  onBackToLobby: () => void;
  onViewFinalReveal: () => void;
}

export function GameOverScreen({
  view,
  onBackToLobby,
  onViewFinalReveal,
}: GameOverScreenProps) {
  const standings = view.room.standings ?? [];
  const winners = standings.filter((s) => s.rank === 1);

  return (
    <main className="max-w-3xl mx-auto px-4 py-12 flex flex-col gap-6">
      <div className="flex flex-col gap-2 text-center">
        <div>
          <span className="scf-badge scf-badge-event-solid">
            Game Over · Round 15 Reveal Complete
          </span>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight mt-1">
          {winners.length === 1
            ? `${winners[0].displayName} wins!`
            : `Shared win: ${winners.map((w) => w.displayName).join(' & ')}`}
        </h1>
        <p className="text-[15px] text-[var(--muted)]">
          Unpaid loans and IOUs were settled in cash. Ties break by most cash.
        </p>
      </div>

      <div className="flex flex-col gap-2.5">
        {standings.map((s) => (
          <div
            key={s.uid}
            className={`rounded-xl border-[1.5px] px-5 py-4 flex flex-wrap items-center justify-between gap-3 ${
              s.rank === 1
                ? 'bg-[var(--ink)] text-[var(--card)] border-[var(--ink)] shadow-[3px_3px_0_var(--ev-accent)]'
                : 'bg-[var(--card)] border-[var(--rule)]'
            }`}
          >
            <div>
              <div className="font-display text-lg font-bold">
                #{s.rank} {s.displayName}
              </div>
              <div className="text-[13px] opacity-85">
                {s.company ? COMPANIES[s.company].name : ''}
                {s.debtSettled > 0 ? ` · Settled $${s.debtSettled} debt` : ''}
              </div>
            </div>
            <div className="flex items-center gap-5 font-display font-bold text-lg">
              <span>{s.points} {s.points === 1 ? 'pt' : 'pts'}</span>
              <span>${s.cash}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap justify-center gap-3 pt-2">
        {view.room.lastReveal && (
          <button type="button" className="scf-btn" onClick={onViewFinalReveal}>
            View Round 15 Reveal
          </button>
        )}
        <button type="button" className="scf-btn scf-btn-primary" onClick={onBackToLobby}>
          Back to lobby
        </button>
      </div>
    </main>
  );
}
