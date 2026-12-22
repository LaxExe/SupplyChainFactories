'use client';

import React, { useState } from 'react';
import {
  ALL_MATERIALS,
  GAME_CONSTANTS,
  MACHINE_BY_ID,
  MACHINE_TYPE_LABELS,
  MATERIAL_META,
  RAW_MATERIALS,
  UPGRADE_BY_ID,
  describeMachineRecipe,
  type ClientGameView,
  type GameAction,
  type MaterialId,
  type RawMaterial,
} from '@/engine';
import { getMachineArt } from '@/lib/formatters';
import { CardWithControls, GameCard } from './GameCard';

interface MarketTabProps {
  view: ClientGameView;
  busy: boolean;
  onAction: (action: GameAction) => Promise<{ ok: boolean }>;
}

export function MarketTab({ view, busy, onAction }: MarketTabProps) {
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
    <div className="flex flex-col gap-6 pt-2">
      {/* Machine row — Warm Slate-Grey zone with horizontal conveyor scroll */}
      <section className="scf-zone scf-zone-machine flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--mch-accent)' }}>
              Machine row
            </h2>
            <span className="text-[13px] text-[var(--muted)] font-medium">
              ← 1–2 leftmost cards may be eliminated each night
            </span>
          </div>
          <span className="scf-badge scf-badge-machine">
            {me.tonightCardPicks.length} of {me.maxCardPicks} card pick{me.maxCardPicks > 1 ? 's' : ''}
            {hasPurchasingOffice ? ` · -$${GAME_CONSTANTS.PURCHASING_OFFICE_DISCOUNT} off` : ''}
          </span>
        </div>

        <div className="scf-card-rail">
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

      {/* Upgrades & Deeds — Forest Sage zone */}
      <section className="scf-zone scf-zone-upgrade flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--upg-accent)' }}>
              Upgrades &amp; Deeds
            </h2>
            <span className="text-[13px] text-[var(--muted)] font-medium">
              ← Leftmost upgrade may be eliminated each night
            </span>
          </div>
        </div>

        <div className="scf-card-rail">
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

          <div
            className="hidden md:block w-px self-stretch mx-1"
            style={{ background: 'var(--upg-border)', opacity: 0.5 }}
          />

          <CardWithControls
            card={
              <GameCard
                topLeft={`Deed · ${me.deedsBought} of ${GAME_CONSTANTS.MAX_DEEDS}`}
                markKind="deed"
                markFilled={deedsPickedCount > 0}
                art="deed"
                name="Deed"
                rule="Worth 1 point."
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
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--vnd-accent)' }}>
              Vendor
            </h2>
            <span className="scf-badge scf-badge-vendor">
              {room.vendorPrices.vendorClosed
                ? 'Closed'
                : `$${me.vendorRawPrice}/raw · ${vendorRemaining} left`}
            </span>
            {room.vendorPrices.surplusSale && (
              <span className="scf-badge scf-badge-upgrade">Surplus sale: full value</span>
            )}
          </div>
          <span className="scf-badge scf-badge-vendor font-display">
            Unreserved: ${me.availableCash}
          </span>
        </div>

        {/* Side-by-side Vendor: 4 Buy cards on the left, Sell panel on the right */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: 4 raw material buy cards + buy action bar */}
          <div className="xl:col-span-8 flex flex-col gap-3.5 min-w-0">
            <div className="scf-card-rail">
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
                        art={raw}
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

            <div
              className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              style={{ background: 'var(--card)', borderColor: 'var(--vnd-border)' }}
            >
              <div className="text-[14px]">
                {selectedVendorUnits === 0 ? (
                  <span className="text-[var(--muted)]">Select quantities above to buy</span>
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
          </div>

          {/* Right: Dedicated Sell stock panel */}
          <div
            className="xl:col-span-4 rounded-xl border-[1.5px] p-4 flex flex-col gap-3"
            style={{ background: 'var(--card)', borderColor: 'var(--vnd-border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-[16px]" style={{ color: 'var(--vnd-accent)' }}>
                Sell stock
              </span>
              <span className="text-[12.5px] font-semibold text-[var(--muted)]">
                ${sellUnitPrice} each
              </span>
            </div>

            <label className="flex flex-col gap-1 text-[13px] font-medium">
              <span className="text-[var(--muted)]">Material</span>
              <select
                className="scf-select text-[14px] w-full"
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
            </label>

            <label className="flex flex-col gap-1 text-[13px] font-medium">
              <span className="text-[var(--muted)]">Quantity</span>
              <input
                type="number"
                min={1}
                max={Math.max(1, sellAvailable)}
                value={sellQty}
                onChange={(e) => setSellQty(Math.max(1, Number(e.target.value) || 1))}
                className="scf-input w-full text-[14px]"
              />
            </label>

            {hasSalesOffice && !me.salesOfficeUsedTonight && sellMat !== 'cable' && sellMat !== 'alloy' && (
              <label className="flex items-center gap-1.5 text-[13.5px]">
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
              className="scf-btn scf-btn-primary w-full mt-1"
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
        </div>
      </section>
    </div>
  );
}
