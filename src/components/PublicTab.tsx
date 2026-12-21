'use client';

import React, { useState } from 'react';
import {
  ALL_MATERIALS,
  COMPANIES,
  EVENT_BY_ID,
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
import {
  formatEventEffect,
  formatOrderNeeds,
  getEventArt,
  getMachineArt,
  getOrderArt,
} from '@/lib/formatters';
import { CardWithControls, EmptyCardSlot, GameCard } from './GameCard';

interface PublicTabProps {
  view: ClientGameView;
  busy: boolean;
  onAction: (action: GameAction) => Promise<{ ok: boolean }>;
}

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

  return (
    <div className="flex flex-col gap-5">
      {/* Rivals */}
      <section className="scf-panel p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Rivals</h2>
          <span className="text-[13px] text-[var(--muted)]">Cash shown is from the start of the night</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {room.playerIds.map((uid) => {
            const p = room.players[uid];
            const isHost = me.uid === room.hostUid;
            return (
              <div
                key={uid}
                className={`rounded-lg border-[1.5px] border-[var(--ink)] p-3.5 flex flex-col gap-1.5 ${
                  p.removed ? 'opacity-50 border-dashed' : 'bg-[var(--table)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold truncate">
                    {p.displayName}
                    {uid === me.uid ? ' (you)' : ''}
                  </span>
                  <span className={`scf-badge !py-0 !px-2 ${p.finalized ? 'scf-badge-solid' : ''}`}>
                    {p.removed ? 'Out' : p.finalized ? 'Ready' : 'Planning'}
                  </span>
                </div>
                <div className="text-[13px] text-[var(--muted)]">
                  {p.company ? COMPANIES[p.company].name : '—'}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[14px]">
                  <span><strong className="font-display">{p.points}</strong> pts</span>
                  <span><strong className="font-display">${p.cashAtNightStart}</strong> cash</span>
                  <span><strong className="font-display">{p.machineCount}</strong> mach</span>
                  <span><strong className="font-display">{p.deedsBought}</strong> deeds</span>
                </div>
                {p.lastOrderFilled && (
                  <div className="text-[13px] text-[var(--muted)] truncate">
                    Last: {p.lastOrderFilled.name} (Rd {p.lastOrderFilled.round})
                  </div>
                )}
                {isHost && uid !== room.hostUid && !p.removed && (
                  <button
                    type="button"
                    className="scf-btn scf-btn-sm mt-1"
                    disabled={busy}
                    onClick={() => onAction({ type: 'removePlayer', targetUid: uid })}
                  >
                    Remove player
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Events */}
      <section className="scf-panel p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Events</h2>
          <span className="text-[14px] text-[var(--muted)]">
            {room.currentEvent
              ? `Active through Round ${room.currentEvent.endsRound}`
              : 'No event in Rounds 1–2'}
          </span>
        </div>
        <div className="flex flex-wrap gap-5">
          {room.currentEvent ? (
            <GameCard
              topLeft="Event · Now"
              markKind="event"
              markFilled
              art={getEventArt(room.currentEvent.cardId)}
              name={EVENT_BY_ID[room.currentEvent.cardId].name}
              rule={formatEventEffect(room.currentEvent)}
              footerLeft={
                room.currentEvent.target
                  ? MATERIAL_META[room.currentEvent.target].name
                  : 'Everyone'
              }
              footerRight={`${room.currentEvent.endsRound - room.round + 1} left`}
            />
          ) : (
            <EmptyCardSlot label="No event now" />
          )}

          {room.upcomingEvents.map((ev, idx) => (
            <GameCard
              key={`${ev.cardId}-${idx}`}
              topLeft={idx === 0 ? `Event · Rd ${ev.startsRound}` : `Event · Rd ${ev.startsRound}`}
              markKind="event"
              art={getEventArt(ev.cardId)}
              name={EVENT_BY_ID[ev.cardId].name}
              rule={formatEventEffect(ev)}
              footerLeft={ev.target ? MATERIAL_META[ev.target].name : 'Everyone'}
              footerRight={`${EVENT_BY_ID[ev.cardId].rounds} rds`}
            />
          ))}
        </div>
      </section>

      {/* Public orders */}
      <section className="scf-panel p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Public orders</h2>
          <span className="text-[14px] text-[var(--muted)]">Pick at most 1 order per night</span>
        </div>
        <div className="flex flex-wrap gap-5">
          {room.publicOrders.map((slot, idx) => {
            if (slot.cardId === null) {
              return <EmptyCardSlot key={slot.slot} label={`Slot ${slot.slot}`} />;
            }
            const o = ORDER_BY_ID[slot.cardId];
            const picked =
              me.tonightOrderPick?.kind === 'public' &&
              me.tonightOrderPick.slotIndex === idx;
            const canFill = hasEnoughGoods(me.stock, o.needs);
            const rushBonus = room.currentEvent?.cardId === 'rush_orders' ? 1 : 0;

            return (
              <CardWithControls
                key={slot.slot}
                card={
                  <GameCard
                    topLeft={`Order · ${o.pile === 'big' ? 'Big' : 'Small'}`}
                    markKind="order"
                    markFilled={o.pile === 'big'}
                    art={getOrderArt(o)}
                    name={o.name}
                    rule={formatOrderNeeds(o)}
                    footerLeft={`$${o.pays}`}
                    footerRight={`${o.points + rushBonus} pts`}
                    picked={picked}
                    disabled={!canFill && !picked}
                    onClick={() =>
                      onAction({
                        type: 'pickOrder',
                        pick: picked
                          ? null
                          : { kind: 'public', slotIndex: idx as 0 | 1 | 2 },
                      })
                    }
                  />
                }
                controls={
                  <button
                    type="button"
                    className={`scf-btn scf-btn-sm w-full ${picked ? 'scf-btn-active' : ''}`}
                    disabled={busy || me.finalized || (!canFill && !picked)}
                    onClick={() =>
                      onAction({
                        type: 'pickOrder',
                        pick: picked
                          ? null
                          : { kind: 'public', slotIndex: idx as 0 | 1 | 2 },
                      })
                    }
                  >
                    {picked ? 'Picked' : canFill ? 'Pick order' : 'Need goods'}
                  </button>
                }
              />
            );
          })}
        </div>
      </section>

      {/* Machine row */}
      <section className="scf-panel p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Machine row</h2>
          <span className="scf-badge">
            {me.tonightCardPicks.length} of {me.maxCardPicks} card pick{me.maxCardPicks > 1 ? 's' : ''}
            {hasPurchasingOffice ? ' · -$20 off' : ''}
          </span>
        </div>
        <div className="flex flex-wrap gap-5">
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
                    {picked ? 'Picked' : `$${price}`}
                  </button>
                }
              />
            );
          })}
        </div>
      </section>

      {/* Upgrade row + Deeds */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        <section className="scf-panel p-5 flex flex-col gap-3 lg:col-span-3">
          <h2 className="font-display text-xl font-bold">Upgrade row</h2>
          <div className="flex flex-wrap gap-5">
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
                      {alreadyOwned ? 'Owned' : picked ? 'Picked' : `$${price}`}
                    </button>
                  }
                />
              );
            })}
          </div>
        </section>

        <section className="scf-panel p-5 flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold">Deeds</h2>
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
        </section>
      </div>

      {/* Vendor */}
      <section className="scf-panel p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold">Vendor</h2>
            <p className="text-[14px] text-[var(--muted)]">
              {room.vendorPrices.vendorClosed
                ? 'Vendor is closed for buying right now (selling still works).'
                : `Raw materials $${me.vendorRawPrice} each · ${vendorRemaining} of ${me.vendorBuyLimit} buys left tonight`}
              {room.vendorPrices.surplusSale ? ' · Surplus sale: buys at full value!' : ''}
            </p>
          </div>
          <span className="scf-badge">
            Unreserved cash: ${me.availableCash}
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

        {/* Buy summary bar */}
        <div className="rounded-lg border-[1.5px] border-[var(--ink)] bg-[var(--table)] p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[15px]">
            {selectedVendorUnits === 0 ? (
              <span className="text-[var(--muted)]">Choose quantities (1–{me.vendorBuyLimit}) under the cards above.</span>
            ) : (
              <span>
                Selected:{' '}
                <strong>
                  {RAW_MATERIALS.filter((r) => (vendorSelection[r] ?? 0) > 0)
                    .map((r) => `${vendorSelection[r]} ${MATERIAL_META[r].name.toLowerCase()}`)
                    .join(', ')}
                </strong>{' '}
                ({selectedVendorUnits} of {vendorRemaining} allowed)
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

        {/* Quick sell bar */}
        <div className="rounded-lg border-[1.5px] border-[var(--ink)] bg-[var(--table)] p-3.5 flex flex-wrap items-center gap-3">
          <span className="font-display font-bold text-[15px]">Sell to vendor:</span>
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
