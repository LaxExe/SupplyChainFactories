'use client';

import React, { useState } from 'react';
import {
  ALL_MATERIALS,
  COMPANIES,
  GAME_CONSTANTS,
  MACHINE_BY_ID,
  MACHINE_TYPE_LABELS,
  MATERIAL_META,
  ORDER_BY_ID,
  RAW_MATERIALS,
  UPGRADE_BY_ID,
  describeMachineRecipe,
  hasEnoughGoods,
  type ClientGameView,
  type GameAction,
  type MaterialId,
  type RawMaterial,
} from '@/engine';
import { getMachineArt } from '@/lib/formatters';
import { EmptyEventTicket, EventTicket, OrderTicket } from './BoardTickets';
import { CardWithControls, GameCard } from './GameCard';

interface PublicTabProps {
  view: ClientGameView;
  busy: boolean;
  onAction: (action: GameAction) => Promise<{ ok: boolean }>;
}

const COMPANY_COLORS: Record<string, string> = {
  steelworks: '#2F6FB0',
  aluminum_works: '#7A858F',
  bronze_works: '#9A8C38',
  motor_works: '#2F8A4E',
};

export function PublicTab({ view, busy, onAction }: PublicTabProps) {
  const { room, me } = view;
  const [vendorSelection, setVendorSelection] = useState<Partial<Record<RawMaterial, number>>>({});
  const [sellMat, setSellMat] = useState<MaterialId>('iron_ore');
  const [sellQty, setSellQty] = useState<number>(1);
  const [useSalesOffice, setUseSalesOffice] = useState(false);

  const hasPurchasingOffice = me.factoryUpgrades.includes('purchasing_office');
  const hasSalesOffice = me.factoryUpgrades.includes('sales_office');
  const canBuyFromVendor = !room.vendorPrices.vendorClosed && me.cash >= 0;
  const vendorRemaining = Math.max(0, me.vendorBuyLimit - me.vendorBuysTonight);

  const selectedVendorUnits = RAW_MATERIALS.reduce(
    (sum, r) => sum + (vendorSelection[r] ?? 0),
    0
  );
  const selectedVendorCost = selectedVendorUnits * me.vendorRawPrice;
  const canSubmitVendorBuy =
    canBuyFromVendor &&
    !me.finalized &&
    selectedVendorUnits > 0 &&
    selectedVendorUnits <= vendorRemaining &&
    me.availableCash >= selectedVendorCost;

  const isPickedCard = (kind: 'machine' | 'upgrade' | 'deed', position?: number) => {
    return me.tonightCardPicks.findIndex((p) =>
      kind === 'deed' ? p.kind === 'deed' : p.kind === kind && p.position === position
    );
  };

  const deedsPickedCount = me.tonightCardPicks.filter((p) => p.kind === 'deed').length;
  const nextDeedIdx = me.deedsBought + deedsPickedCount;
  const nextDeedPrice =
    nextDeedIdx < GAME_CONSTANTS.MAX_DEEDS
      ? GAME_CONSTANTS.DEED_PRICES[nextDeedIdx]
      : null;

  const rowDiscount = (base: number) =>
    hasPurchasingOffice
      ? Math.max(GAME_CONSTANTS.MIN_CARD_PRICE, base - GAME_CONSTANTS.PURCHASING_OFFICE_DISCOUNT)
      : base;

  const sellAvailable = Math.max(0, me.stock[sellMat] - me.reservedGoods[sellMat]);
  const sellUnitPrice =
    room.vendorPrices.surplusSale || useSalesOffice
      ? MATERIAL_META[sellMat].value
      : Math.floor(MATERIAL_META[sellMat].value * GAME_CONSTANTS.VENDOR_BUY_RATIO);

  const rushBonus = room.currentEvent?.cardId === 'rush_orders' ? 1 : 0;

  return (
    <div className="flex flex-col gap-7 pt-2">
      {/* Rivals scoreboard strip — open on the table, NO remove player button */}
      <section className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold tracking-tight">Players</h2>
          <span className="text-[13px] text-[var(--muted)]">
            Cash shown is from the start of the night
          </span>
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
                  <span>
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

      {/* Events & Public Orders side-by-side in matching horizontal ticket style with distinct warm colors */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Events — Amber zone */}
        <section className="scf-zone scf-zone-event lg:col-span-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--ev-accent)' }}>
              Events
            </h2>
            <span className="text-[13px] font-medium" style={{ color: 'var(--ev-accent)' }}>
              {room.currentEvent
                ? `Active through Rd ${room.currentEvent.endsRound}`
                : 'Starts Round 3'}
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {room.currentEvent ? (
              <EventTicket
                event={room.currentEvent}
                status="now"
                round={room.round}
              />
            ) : (
              <EmptyEventTicket label="No event active in Rounds 1–2." />
            )}

            {room.upcomingEvents.map((ev, idx) => (
              <EventTicket
                key={`${ev.cardId}-${idx}`}
                event={ev}
                status={idx === 0 ? 'next' : 'later'}
              />
            ))}
          </div>
        </section>

        {/* Public Orders — Slate-Teal zone (same horizontal ticket format as Events) */}
        <section className="scf-zone scf-zone-order lg:col-span-7 flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--ord-accent)' }}>
              Public orders
            </h2>
            <span className="text-[13px] font-medium" style={{ color: 'var(--ord-accent)' }}>
              Pick 1 order per night{rushBonus > 0 ? ' · Rush orders +1 pt' : ''}
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {room.publicOrders.map((slot, idx) => {
              if (slot.cardId === null) {
                return (
                  <div
                    key={slot.slot}
                    className="rounded-[10px] border-[1.5px] border-dashed px-4 py-4 text-[14px]"
                    style={{ borderColor: 'var(--ord-border)', color: 'var(--ord-accent)' }}
                  >
                    Slot {slot.slot} — empty
                  </div>
                );
              }
              const o = ORDER_BY_ID[slot.cardId];
              const picked =
                me.tonightOrderPick?.kind === 'public' &&
                me.tonightOrderPick.slotIndex === idx;
              const canFill = hasEnoughGoods(me.stock, o.needs);

              return (
                <OrderTicket
                  key={slot.slot}
                  order={o}
                  variant={o.pile === 'big' ? 'big' : 'small'}
                  slotLabel={slot.slot}
                  stock={me.stock}
                  rushBonus={rushBonus}
                  picked={picked}
                  canFill={canFill}
                  disabled={me.finalized || (!canFill && !picked)}
                  actionLabel={
                    picked
                      ? 'Picked · tap to undo'
                      : canFill
                      ? 'Pick order →'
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
      </div>

      {/* Machine row — Warm Slate-Grey zone matching Upgrades & Deeds */}
      <section className="scf-zone scf-zone-machine flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--mch-accent)' }}>
              Machine row
            </h2>
            <p className="text-[14px]" style={{ color: 'var(--mch-accent)' }}>
              Shares your card pick with upgrades and deeds. Bought cards arrive next night.
            </p>
          </div>
          <span className="scf-badge scf-badge-machine">
            {me.tonightCardPicks.length} of {me.maxCardPicks} card pick{me.maxCardPicks > 1 ? 's' : ''}
            {hasPurchasingOffice ? ' · -$20 off' : ''}
          </span>
        </div>

        <div className="flex flex-wrap gap-5 items-start">
          {room.machineRow.map((slot, pos) => {
            const m = MACHINE_BY_ID[slot.cardId];
            const price = rowDiscount(slot.price);
            const pickIdx = isPickedCard('machine', pos);
            const picked = pickIdx !== -1;
            const canAfford =
              me.cash >= 0 && (picked || me.availableCash >= price);
            return (
              <CardWithControls
                key={`${slot.cardId}-${pos}`}
                card={
                  <GameCard
                    topLeft={MACHINE_TYPE_LABELS[m.type]}
                    markKind="machine"
                    markFilled={m.type === 'mine'}
                    art={getMachineArt(m)}
                    name={m.name}
                    rule={describeMachineRecipe(m)}
                    footerLeft={m.type === 'mine' ? 'No slot' : `Pass ${m.pass}`}
                    footerRight={`$${price}`}
                    picked={picked}
                    disabled={!canAfford}
                    onClick={() =>
                      picked
                        ? onAction({ type: 'unpickCard', index: pickIdx })
                        : onAction({ type: 'pickCard', pick: { kind: 'machine', position: pos } })
                    }
                  />
                }
                controls={
                  <button
                    type="button"
                    className={`scf-btn scf-btn-sm w-full ${picked ? 'scf-btn-active' : ''}`}
                    disabled={busy || me.finalized || !canAfford}
                    onClick={() =>
                      picked
                        ? onAction({ type: 'unpickCard', index: pickIdx })
                        : onAction({ type: 'pickCard', pick: { kind: 'machine', position: pos } })
                    }
                  >
                    {picked ? 'Picked' : `Pick · $${price}`}
                  </button>
                }
              />
            );
          })}
        </div>
      </section>

      {/* Upgrades & Deeds — Sage zone */}
      <section className="scf-zone scf-zone-upgrade flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold" style={{ color: 'var(--upg-accent)' }}>
            Upgrades &amp; Deeds
          </h2>
          <span className="text-[13px] font-medium" style={{ color: 'var(--upg-accent)' }}>
            Factory upgrades apply immediately when delivered · Deeds add +1 pt at reveal
          </span>
        </div>

        <div className="flex flex-wrap gap-5 items-start">
          {room.upgradeRow.map((slot, pos) => {
            const u = UPGRADE_BY_ID[slot.cardId];
            const price = rowDiscount(slot.price);
            const pickIdx = isPickedCard('upgrade', pos);
            const picked = pickIdx !== -1;
            const alreadyOwned =
              u.kind === 'factory' &&
              me.factoryUpgrades.includes(u.upgradeType as (typeof me.factoryUpgrades)[number]);
            const canAfford =
              !alreadyOwned && me.cash >= 0 && (picked || me.availableCash >= price);
            return (
              <CardWithControls
                key={`${slot.cardId}-${pos}`}
                card={
                  <GameCard
                    topLeft={u.kind === 'factory' ? 'Factory upg.' : 'Machine upg.'}
                    markKind="upgrade"
                    markFilled={u.kind === 'factory'}
                    art={
                      u.upgradeType === 'overdrive'
                        ? 'overdrive'
                        : u.kind === 'factory'
                        ? 'upgrade_factory'
                        : 'upgrade_machine'
                    }
                    name={u.name}
                    rule={u.effect}
                    footerLeft={u.kind === 'factory' ? 'Factory' : 'Attach'}
                    footerRight={alreadyOwned ? 'Owned' : `$${price}`}
                    picked={picked}
                    disabled={!canAfford}
                    onClick={() =>
                      picked
                        ? onAction({ type: 'unpickCard', index: pickIdx })
                        : onAction({ type: 'pickCard', pick: { kind: 'upgrade', position: pos } })
                    }
                  />
                }
                controls={
                  <button
                    type="button"
                    className={`scf-btn scf-btn-sm w-full ${picked ? 'scf-btn-active' : ''}`}
                    disabled={busy || me.finalized || !canAfford}
                    onClick={() =>
                      picked
                        ? onAction({ type: 'unpickCard', index: pickIdx })
                        : onAction({ type: 'pickCard', pick: { kind: 'upgrade', position: pos } })
                    }
                  >
                    {alreadyOwned ? 'Owned' : picked ? 'Picked' : `Pick · $${price}`}
                  </button>
                }
              />
            );
          })}

          <div className="hidden md:block w-px self-stretch mx-1" style={{ background: 'var(--upg-border)', opacity: 0.5 }} />

          <CardWithControls
            card={
              <GameCard
                topLeft={`Deed · ${me.deedsBought} of ${GAME_CONSTANTS.MAX_DEEDS}`}
                markKind="deed"
                markFilled={deedsPickedCount > 0}
                art="deed"
                name="Deed"
                rule="Buy 1 point, using your card pick for the night."
                footerLeft="Next"
                footerRight={nextDeedPrice !== null ? `$${nextDeedPrice}` : 'Maxed'}
                picked={deedsPickedCount > 0}
                disabled={
                  nextDeedPrice === null ||
                  me.cash < 0 ||
                  me.availableCash < nextDeedPrice
                }
                onClick={() => onAction({ type: 'pickCard', pick: { kind: 'deed' } })}
              />
            }
            controls={
              <div className="flex flex-col gap-1 w-full">
                <button
                  type="button"
                  className="scf-btn scf-btn-primary scf-btn-sm w-full"
                  disabled={
                    busy ||
                    me.finalized ||
                    nextDeedPrice === null ||
                    me.cash < 0 ||
                    me.availableCash < nextDeedPrice
                  }
                  onClick={() => onAction({ type: 'pickCard', pick: { kind: 'deed' } })}
                >
                  {nextDeedPrice !== null ? `Pick deed ($${nextDeedPrice})` : 'Maxed (5)'}
                </button>
                {deedsPickedCount > 0 && (
                  <button
                    type="button"
                    className="scf-btn scf-btn-sm w-full"
                    disabled={busy || me.finalized}
                    onClick={() => {
                      const idx = isPickedCard('deed');
                      if (idx !== -1) onAction({ type: 'unpickCard', index: idx });
                    }}
                  >
                    Undo deed ({deedsPickedCount})
                  </button>
                )}
              </div>
            }
          />
        </div>
      </section>

      {/* Vendor — Terracotta zone */}
      <section className="scf-zone scf-zone-vendor flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--vnd-accent)' }}>
              Vendor
            </h2>
            <p className="text-[14px]" style={{ color: 'var(--vnd-accent)' }}>
              {room.vendorPrices.vendorClosed
                ? 'Vendor is closed for buying right now (selling still works).'
                : `Raw materials $${me.vendorRawPrice} each · ${vendorRemaining} of ${me.vendorBuyLimit} buys left tonight`}
              {room.vendorPrices.surplusSale ? ' · Surplus sale: buys at full value!' : ''}
            </p>
          </div>
          <span className="scf-badge scf-badge-vendor font-display">
            Unreserved: ${me.availableCash}
          </span>
        </div>

        {/* Buy 4 raw materials with quantity choice pills (NO + / - buttons) */}
        <div className="flex flex-wrap gap-5">
          {RAW_MATERIALS.map((raw) => {
            const meta = MATERIAL_META[raw];
            const selected = vendorSelection[raw] ?? 0;
            const choices = me.vendorBuyLimit === 6 ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4];
            return (
              <CardWithControls
                key={raw}
                card={
                  <GameCard
                    topLeft="Raw"
                    markKind="material"
                    materialId={raw}
                    art="material_raw"
                    name={meta.name}
                    rule={`In stock: ×${me.stock[raw]}`}
                    footerLeft="Each"
                    footerRight={`$${me.vendorRawPrice}`}
                    picked={selected > 0}
                    disabled={!canBuyFromVendor || vendorRemaining === 0}
                  />
                }
                controls={
                  <div className="flex flex-wrap gap-1 justify-center">
                    {choices.map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`scf-btn scf-btn-sm !px-2.5 !py-0.5 ${
                          selected === n ? 'scf-btn-active' : ''
                        }`}
                        disabled={!canBuyFromVendor || me.finalized || (n > vendorRemaining && selected !== n)}
                        onClick={() =>
                          setVendorSelection((prev) => ({
                            ...prev,
                            [raw]: prev[raw] === n ? 0 : n,
                          }))
                        }
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                }
              />
            );
          })}
        </div>

        {/* Buy summary + inline sell row */}
        <div
          className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          style={{ background: 'var(--card)', borderColor: 'var(--vnd-border)' }}
        >
          <div className="text-[14px]">
            {selectedVendorUnits === 0 ? (
              <span className="text-[var(--muted)]">
                Pick quantities (1–{me.vendorBuyLimit}) underneath the raw cards above.
              </span>
            ) : (
              <span>
                Buying{' '}
                <strong>
                  {RAW_MATERIALS.filter((r) => (vendorSelection[r] ?? 0) > 0)
                    .map((r) => `${vendorSelection[r]} ${MATERIAL_META[r].name.toLowerCase()}`)
                    .join(', ')}
                </strong>{' '}
                ({selectedVendorUnits} of {vendorRemaining} left)
              </span>
            )}
          </div>
          <button
            type="button"
            className="scf-btn scf-btn-primary"
            disabled={busy || !canSubmitVendorBuy}
            onClick={async () => {
              const res = await onAction({ type: 'vendorBuy', items: vendorSelection });
              if (res.ok) setVendorSelection({});
            }}
          >
            Buy for ${selectedVendorCost}
          </button>
        </div>

        <div
          className="rounded-xl border px-4 py-3 flex flex-wrap items-center gap-3"
          style={{ background: 'var(--card)', borderColor: 'var(--vnd-border)' }}
        >
          <span className="font-display font-bold text-[15px]">Sell stock:</span>
          <select
            className="scf-select text-[14px]"
            value={sellMat}
            onChange={(e) => {
              setSellMat(e.target.value as MaterialId);
              setSellQty(1);
            }}
          >
            {ALL_MATERIALS.map((m) => (
              <option key={m} value={m}>
                {MATERIAL_META[m].name} ({Math.max(0, me.stock[m] - me.reservedGoods[m])} avail)
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={Math.max(1, sellAvailable)}
            value={sellQty}
            onChange={(e) => setSellQty(Math.max(1, Number(e.target.value) || 1))}
            className="scf-input w-20 text-[14px]"
          />
          {hasSalesOffice && !me.salesOfficeUsedTonight && sellMat !== 'cable' && sellMat !== 'alloy' && (
            <label className="flex items-center gap-1.5 text-[14px]">
              <input
                type="checkbox"
                checked={useSalesOffice}
                onChange={(e) => {
                  setUseSalesOffice(e.target.checked);
                  if (e.target.checked) setSellQty(1);
                }}
              />
              Sales office (full value, 1 unit)
            </label>
          )}
          <button
            type="button"
            className="scf-btn ml-auto"
            disabled={busy || me.finalized || sellAvailable < sellQty}
            onClick={async () => {
              const res = await onAction({
                type: 'vendorSell',
                material: sellMat,
                qty: sellQty,
                useSalesOffice,
              });
              if (res.ok) {
                setUseSalesOffice(false);
                setSellQty(1);
              }
            }}
          >
            Sell for ${sellQty * sellUnitPrice}
          </button>
        </div>
      </section>

    </div>
  );
}
