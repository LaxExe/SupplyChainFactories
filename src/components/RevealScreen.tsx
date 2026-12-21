'use client';

import React, { useState } from 'react';
import {
  MACHINE_BY_ID,
  ORDER_BY_ID,
  UPGRADE_BY_ID,
  type ClientGameView,
} from '@/engine';
import {
  formatOrderNeeds,
  getMachineArt,
  getOrderArt,
} from '@/lib/formatters';
import { GameCard } from './GameCard';

interface FactoryRevealProps {
  view: ClientGameView;
  onClose: () => void;
}

export function RevealScreen({ view, onClose }: FactoryRevealProps) {
  const reveal = view.room.lastReveal;
  const [index, setIndex] = useState(0);

  if (!reveal) {
    return null;
  }

  const items = reveal.items;
  const current = items[index] ?? null;
  const remaining = Math.max(0, items.length - index - 1);

  const renderWonCard = () => {
    if (!current) return null;
    if (current.kind === 'public_order' && current.cardId) {
      const o = ORDER_BY_ID[current.cardId];
      return (
        <GameCard
          topLeft={`Order · ${o.pile === 'big' ? 'Big' : 'Small'}`}
          markKind="order"
          markFilled={o.pile === 'big'}
          art={getOrderArt(o)}
          name={o.name}
          rule={formatOrderNeeds(o)}
          footerLeft={`$${o.pays}`}
          footerRight={`${o.points} pts`}
          picked
        />
      );
    }
    if (current.kind === 'machine' && current.cardId) {
      const m = MACHINE_BY_ID[current.cardId];
      return (
        <GameCard
          topLeft={`Machine · ${m.type}`}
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
          topLeft={`Upgrade · ${u.kind}`}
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
        topLeft={current.kind === 'contract' ? 'Contract' : 'Private order'}
        markKind={current.kind === 'contract' ? 'contract' : 'order'}
        markFilled
        art={current.kind === 'contract' ? 'supply' : 'order'}
        name={current.title}
        rule={current.summary}
        footerLeft="Resolved"
        footerRight="Done"
        picked
      />
    );
  };

  return (
    <main className="max-w-5xl mx-auto px-4 py-8 flex flex-col gap-5">
      <div className="scf-panel p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">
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
              onClick={() => setIndex((i) => Math.min(items.length - 1, i + 1))}
            >
              Next result
            </button>
          )}
          <button type="button" className="scf-btn scf-btn-primary" onClick={onClose}>
            Skip to the day
          </button>
        </div>
      </div>

      {current && (
        <section className="scf-panel p-6 flex flex-col md:flex-row gap-6 items-start">
          <div className="shrink-0">{renderWonCard()}</div>
          <div className="flex-1 flex flex-col gap-4 min-w-0">
            <div>
              <h2 className="font-display text-2xl font-bold">{current.title}</h2>
              <p className="text-[16px] mt-1">{current.summary}</p>
            </div>

            {current.contenders.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="text-[14px] font-semibold text-[var(--muted)]">
                  Who picked it
                </div>
                {current.contenders.map((c) => (
                  <div
                    key={c.uid}
                    className={`rounded-lg border-[1.5px] border-[var(--ink)] p-3 flex flex-wrap items-center justify-between gap-2 ${
                      c.won ? 'bg-[var(--ink)] text-[var(--card)]' : 'bg-[var(--table)]'
                    }`}
                  >
                    <span className="font-display font-bold">
                      {c.displayName} · {c.pointsAtStart} points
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

      {/* Other results list */}
      {items.length > 1 && (
        <section className="scf-panel p-5 flex flex-col gap-3">
          <h3 className="font-display text-lg font-bold">All night {reveal.round} results</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`text-left rounded-lg border-[1.5px] border-[var(--ink)] p-3 cursor-pointer transition ${
                  idx === index ? 'bg-[var(--ink)] text-[var(--card)]' : 'bg-[var(--table)]'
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

      {/* Next cards entering rows */}
      <section className="scf-panel p-5 flex flex-col gap-3">
        <h3 className="font-display text-lg font-bold">Updated card rows</h3>
        <p className="text-[14px] text-[var(--muted)]">
          Machines: {reveal.newMachineRow.map((s) => MACHINE_BY_ID[s.cardId].name).join(', ')}
        </p>
        <p className="text-[14px] text-[var(--muted)]">
          Upgrades: {reveal.newUpgradeRow.map((s) => UPGRADE_BY_ID[s.cardId].name).join(', ')}
        </p>
      </section>
    </main>
  );
}
