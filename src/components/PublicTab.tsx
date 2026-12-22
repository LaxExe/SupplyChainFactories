'use client';

import React from 'react';
import {
  COMPANIES,
  MATERIAL_META,
  ORDER_BY_ID,
  hasEnoughGoods,
  type ClientGameView,
  type GameAction,
} from '@/engine';
import { OrderGameCard } from './BoardTickets';
import { EventGantt } from './EventGantt';
import { EmptyCardSlot } from './GameCard';
import { ProductionChart } from './ProductionChart';
import { ContractEmptyArt } from './SceneBackdrop';

interface PublicTabProps {
  view: ClientGameView;
  busy: boolean;
  onAction: (action: GameAction) => Promise<{ ok: boolean }>;
  onOpenContracts?: () => void;
}

const COMPANY_COLORS: Record<string, string> = {
  steelworks: '#2F6FB0',
  aluminum_works: '#7A858F',
  bronze_works: '#9A8C38',
  motor_works: '#2F8A4E',
};

export function PublicTab({ view, busy, onAction, onOpenContracts }: PublicTabProps) {
  const { room, me, tradeOffers } = view;
  const rushBonus = room.currentEvent?.cardId === 'rush_orders' ? 1 : 0;
  const othersSelling = tradeOffers.filter((o) => !o.isMine && o.side === 'sell');
  const othersBuying = tradeOffers.filter((o) => !o.isMine && o.side === 'buy');
  const talksMyTurn = me.talks.filter((t) => t.canAnswer).length;
  const listNames = (list: typeof tradeOffers) =>
    Array.from(new Set(list.map((o) => MATERIAL_META[o.material].name))).join(', ') || 'nothing';

  return (
    <div className="flex flex-col gap-6 pt-2">
      {/* Players scoreboard strip */}
      <section className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold tracking-tight">Players</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {room.playerIds.map((uid) => {
            const p = room.players[uid];
            const dotColor = p.company ? COMPANY_COLORS[p.company] ?? 'var(--ink)' : 'var(--muted)';
            return (
              <div
                key={uid}
                className={`rounded-xl border px-3.5 py-2.5 flex flex-col gap-1 ${
                  p.removed ? 'opacity-50 border-dashed' : ''
                }`}
                style={{
                  background: 'var(--card)',
                  borderColor: uid === me.uid ? 'var(--ink)' : 'var(--rule)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: dotColor }}
                    />
                    <span className="font-display font-bold truncate">
                      {p.displayName}
                      {uid === me.uid ? ' (you)' : ''}
                    </span>
                    {p.isBot && (
                      <span className="rounded-full px-1.5 py-px text-[10.5px] font-bold uppercase tracking-wide border border-[var(--ord-border)] text-[var(--ord-accent)] bg-[var(--ord-pill)] shrink-0">
                        AI
                      </span>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[13px] font-semibold ${
                      p.removed
                        ? 'text-[var(--muted)]'
                        : p.finalized
                        ? 'bg-[var(--ink)] text-[var(--card)]'
                        : 'text-[var(--muted)]'
                    }`}
                  >
                    {p.removed ? 'Out' : p.finalized ? 'Ready' : 'Planning'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-[var(--muted)]">
                  <span>{p.company ? COMPANIES[p.company].name : '—'}</span>
                  <span>
                    <strong className="font-display text-[var(--ink)]">{p.points}</strong>{' '}
                    {p.points === 1 ? 'pt' : 'pts'}
                  </span>
                  <span title="Cash at the start of the night">
                    <strong className="font-display text-[var(--ink)]">${p.cashAtNightStart}</strong>
                  </span>
                  <span>
                    <strong className="font-display text-[var(--ink)]">{p.machineCount}</strong> mach
                  </span>
                  <span>
                    <strong className="font-display text-[var(--ink)]">{p.deedsBought}</strong> deeds
                  </span>
                </div>
                {p.lastOrderFilled && (
                  <div className="text-[13px] text-[var(--muted)] truncate">
                    Last: {p.lastOrderFilled.name} (Rd {p.lastOrderFilled.round})
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Compressed single-row 15-day Events Gantt Chart — Amber zone */}
      <section className="scf-zone scf-zone-event flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold" style={{ color: 'var(--ev-accent)' }}>
            Events timeline
          </h2>
          {room.currentEvent && (
            <span className="scf-badge scf-badge-event-solid">
              Active · D{room.currentEvent.startsRound}–{room.currentEvent.endsRound}
            </span>
          )}
        </div>

        <EventGantt
          round={room.round}
          currentEvent={room.currentEvent}
          upcomingEvents={room.upcomingEvents}
          pastEvents={room.pastEvents}
        />
      </section>

      {/* Public Orders + Public Market Contracts side by side */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <section className="scf-zone scf-zone-order xl:col-span-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--ord-accent)' }}>
              Public orders
            </h2>
            {rushBonus > 0 && (
              <span className="scf-badge scf-badge-order">Rush orders +1 pt</span>
            )}
          </div>

          <div className="flex flex-wrap gap-4 items-start">
            {room.publicOrders.map((slot, idx) => {
              if (slot.cardId === null) {
                return <EmptyCardSlot key={slot.slot} label={`Slot ${slot.slot} · empty`} />;
              }
              const o = ORDER_BY_ID[slot.cardId];
              const picked =
                me.tonightOrderPick?.kind === 'public' &&
                me.tonightOrderPick.slotIndex === idx;
              const canFill = hasEnoughGoods(me.stock, o.needs);

              return (
                <OrderGameCard
                  key={slot.slot}
                  order={o}
                  variant={o.pile === 'big' ? 'big' : 'small'}
                  slotLabel={slot.slot}
                  stock={me.stock}
                  rushBonus={rushBonus}
                  picked={picked}
                  canFill={canFill}
                  disabled={busy || me.finalized || (!canFill && !picked)}
                  actionLabel={
                    picked
                      ? 'Undo'
                      : canFill
                      ? 'Pick order'
                      : 'Need goods'
                  }
                  onClick={() =>
                    onAction({
                      type: 'pickOrder',
                      pick: picked
                        ? null
                        : { kind: 'public', slotIndex: idx as 0 | 1 | 2 },
                    })
                  }
                />
              );
            })}
          </div>
        </section>

        <section className="scf-zone scf-zone-contract xl:col-span-6 flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--ctr-accent)' }}>
              Trade with players
            </h2>
            {onOpenContracts && (
              <button type="button" className="scf-btn scf-btn-sm" onClick={onOpenContracts}>
                Open Trade →
              </button>
            )}
          </div>
          {talksMyTurn > 0 && (
            <button
              type="button"
              className="scf-btn scf-btn-primary scf-btn-sm self-start"
              onClick={onOpenContracts}
            >
              {talksMyTurn} talk{talksMyTurn === 1 ? '' : 's'} waiting for your answer
            </button>
          )}
          <div className="flex items-start gap-4" style={{ color: 'var(--ctr-accent)' }}>
            <ContractEmptyArt kind="market" />
            <div className="flex flex-col gap-1.5 text-[14px]">
              <p>
                <strong>Others are selling:</strong> {listNames(othersSelling)}
              </p>
              <p>
                <strong>Others are buying:</strong> {listNames(othersBuying)}
              </p>
              <p className="text-[13px]">
                Press <strong>I&apos;m interested</strong> on the Trade tab to name a price. Trades are anonymous.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Production flow diagram */}
      <section
        className="scf-zone flex flex-col gap-3"
        style={{
          background: 'color-mix(in srgb, var(--card) 86%, transparent)',
          borderColor: 'var(--rule)',
        }}
      >
        <h2 className="font-display text-xl font-bold">Production flow</h2>
        <ProductionChart
          myMachines={me.machines}
          marketRow={room.machineRow}
          hasPurchasingOffice={me.factoryUpgrades.includes('purchasing_office')}
          effectiveMines={me.effectiveMines}
          vendorRawPrice={me.vendorRawPrice}
          vendorClosed={room.vendorPrices.vendorClosed}
          vendorRemaining={Math.max(0, me.vendorBuyLimit - me.vendorBuysTonight)}
          sellingMaterials={othersSelling.map((o) => o.material)}
        />
      </section>
    </div>
  );
}
