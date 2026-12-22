'use client';

import React, { useState } from 'react';
import {
  MACHINE_BY_ID,
  ORDER_BY_ID,
  UPGRADE_BY_ID,
  type ClientGameView,
  type RevealEventItem,
} from '@/engine';
import { getMachineArt } from '@/lib/formatters';
import { playClick, playTabSwitch } from '@/lib/soundEffects';
import { OrderTicket } from './BoardTickets';
import { GameCard } from './GameCard';

interface RevealScreenProps {
  view: ClientGameView;
  onClose: () => void;
}

function kindBadgeClass(kind: RevealEventItem['kind']): string {
  if (kind === 'public_order' || kind === 'private_order') return 'scf-badge scf-badge-order';
  if (kind === 'machine') return 'scf-badge scf-badge-event';
  if (kind === 'upgrade' || kind === 'deed') return 'scf-badge scf-badge-upgrade';
  return 'scf-badge scf-badge-contract';
}

export function RevealScreen({ view, onClose }: RevealScreenProps) {
  const reveal = view.room.lastReveal;
  const [index, setIndex] = useState(0);

  if (!reveal) return null;

  const items = reveal.items;
  const current = items[index] ?? null;
  const remaining = Math.max(0, items.length - index - 1);

  const renderWonVisual = () => {
    if (!current) return null;
    if ((current.kind === 'public_order' || current.kind === 'private_order') && current.cardId) {
      const o = ORDER_BY_ID[current.cardId];
      return (
        <div className="w-full max-w-md">
          <OrderTicket
            order={o}
            variant={current.kind === 'private_order' ? 'private' : o.pile === 'big' ? 'big' : 'small'}
            picked
          />
        </div>
      );
    }
    if (current.kind === 'machine' && current.cardId) {
      const m = MACHINE_BY_ID[current.cardId];
      return (
        <GameCard
          topLeft={m.type}
          markKind="machine"
          markFilled={m.type === 'mine'}
          art={getMachineArt(m)}
          name={m.name}
          rule={current.summary}
          footerLeft="Row pick"
          footerRight="Won"
          picked
        />
      );
    }
    if (current.kind === 'upgrade' && current.cardId) {
      const u = UPGRADE_BY_ID[current.cardId];
      return (
        <GameCard
          topLeft={u.kind === 'factory' ? 'Factory upg.' : 'Machine upg.'}
          markKind="upgrade"
          markFilled={u.kind === 'factory'}
          art={u.kind === 'factory' ? 'upgrade_factory' : 'upgrade_machine'}
          name={u.name}
          rule={u.effect}
          footerLeft="Row pick"
          footerRight="Won"
          picked
        />
      );
    }
    if (current.kind === 'deed') {
      return (
        <GameCard
          topLeft="Deed"
          markKind="deed"
          markFilled
          art="deed"
          name={current.title}
          rule="Bought 1 point using a card pick."
          footerLeft="Public"
          footerRight="+1 pt"
          picked
        />
      );
    }
    return (
      <GameCard
        topLeft="Contract"
        markKind="contract"
        markFilled
        art="supply"
        name={current.title}
        rule={current.summary}
        footerLeft="Resolved"
        footerRight="Signed"
        picked
      />
    );
  };

  return (
    <main className="max-w-5xl mx-auto px-4 py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            Night {reveal.round} Reveal
          </h1>
          <p className="text-[15px] text-[var(--muted)]">
            {items.length === 0
              ? 'No orders, cards, or contracts were resolved tonight.'
              : `${remaining} result${remaining === 1 ? '' : 's'} left to show`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {items.length > 1 && index < items.length - 1 && (
            <button
              type="button"
              className="scf-btn"
              onClick={() => {
                playTabSwitch();
                setIndex((i) => Math.min(items.length - 1, i + 1));
              }}
            >
              Next result
            </button>
          )}
          <button
            type="button"
            className="scf-btn scf-btn-primary"
            onClick={() => {
              playClick();
              onClose();
            }}
          >
            Skip to the day
          </button>
        </div>
      </div>

      {current && (
        <section className="scf-panel p-6 flex flex-col md:flex-row gap-6 items-start">
          <div className="shrink-0">{renderWonVisual()}</div>
          <div className="flex-1 flex flex-col gap-4 min-w-0">
            <div className="flex flex-col gap-1.5">
              <div>
                <span className={kindBadgeClass(current.kind)}>
                  {current.kind.replace('_', ' ')}
                </span>
              </div>
              <h2 className="font-display text-2xl font-bold">{current.title}</h2>
              <p className="text-[16px]">{current.summary}</p>
            </div>

            {current.contenders.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="text-[13px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Who picked it
                </div>
                {current.contenders.map((c) => (
                  <div
                    key={c.uid}
                    className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${
                      c.won
                        ? 'bg-[var(--ink)] text-[var(--card)] border-[var(--ink)]'
                        : 'bg-[var(--table)] border-[var(--rule)]'
                    }`}
                  >
                    <span className="font-display font-bold">
                      {c.displayName} · {c.pointsAtStart} {c.pointsAtStart === 1 ? 'pt' : 'pts'}
                    </span>
                    <span className="text-[14px] font-medium">{c.note}</span>
                  </div>
                ))}
                {current.contenders.length > 1 && (
                  <p className="text-[14px] text-[var(--muted)]">
                    Ties go to the player with fewer points
                    {current.coinFlipUsed ? ' (settled by seeded coin flip)' : ''}.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {items.length > 1 && (
        <section className="flex flex-col gap-2.5">
          <h3 className="font-display text-lg font-bold">All night {reveal.round} results</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`text-left rounded-xl border p-3 cursor-pointer transition ${
                  idx === index
                    ? 'bg-[var(--ink)] text-[var(--card)] border-[var(--ink)]'
                    : 'bg-[var(--card)] border-[var(--rule)] hover:border-[var(--ink)]'
                }`}
                onClick={() => setIndex(idx)}
              >
                <div className="font-display font-bold text-[15px]">{item.title}</div>
                <div className="text-[13px] opacity-85">{item.summary}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="scf-zone scf-zone-upgrade flex flex-col gap-1.5">
        <h3 className="font-display text-base font-bold" style={{ color: 'var(--upg-accent)' }}>
          Updated card rows
        </h3>
        <p className="text-[14px]">
          <strong>Machines:</strong>{' '}
          {reveal.newMachineRow.map((s) => MACHINE_BY_ID[s.cardId].name).join(', ')}
        </p>
        <p className="text-[14px]">
          <strong>Upgrades:</strong>{' '}
          {reveal.newUpgradeRow.map((s) => UPGRADE_BY_ID[s.cardId].name).join(', ')}
        </p>
      </section>
    </main>
  );
}
