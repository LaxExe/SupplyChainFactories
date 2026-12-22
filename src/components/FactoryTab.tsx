'use client';

import React, { useState } from 'react';
import {
  ALL_MATERIALS,
  BASIC_MACHINE_IDS,
  COMPANIES,
  GAME_CONSTANTS,
  MACHINE_BY_ID,
  MACHINE_TYPE_LABELS,
  MATERIAL_META,
  ORDER_BY_ID,
  RAW_MATERIALS,
  UPGRADE_DEFS,
  describeMachineRecipe,
  hasEnoughGoods,
  type BasicMachineCardId,
  type ClientGameView,
  type GameAction,
  type MachineUpgradeType,
  type MaterialId,
  type MaterialTier,
  type RunSetting,
} from '@/engine';
import { getMachineArt } from '@/lib/formatters';
import { MaterialChip, OrderGameCard } from './BoardTickets';
import { CardArt } from './CardArt';
import { CornerMark } from './CornerMark';
import { CardWithControls, EmptyCardSlot, GameCard } from './GameCard';

interface FactoryTabProps {
  view: ClientGameView;
  busy: boolean;
  onAction: (action: GameAction) => Promise<{ ok: boolean }>;
}

export function FactoryTab({ view, busy, onAction }: FactoryTabProps) {
  const { me } = view;
  const company = me.company ? COMPANIES[me.company] : null;
  const [showReport, setShowReport] = useState(false);
  const [showTomorrowStock, setShowTomorrowStock] = useState(false);
  const [attachTarget, setAttachTarget] = useState<Record<number, string>>({});
  const [leanInputMap, setLeanInputMap] = useState<Record<number, MaterialId>>({});

  const emptySlotsCount = Math.max(0, me.maxSlots - me.machines.length);
  const visibleEmptySlots = Math.min(2, emptySlotsCount);
  const extraEmptySlots = Math.max(0, emptySlotsCount - visibleEmptySlots);
  const overflowCount = Math.max(0, me.machines.length - me.maxSlots);
  const privateOrder = me.privateOrderId ? ORDER_BY_ID[me.privateOrderId] : null;
  const canFillPrivate = privateOrder ? hasEnoughGoods(me.stock, privateOrder.needs) : false;
  const privatePicked = me.tonightOrderPick?.kind === 'private';

  const getTierStyle = (tier: MaterialTier) => {
    if (tier === 'raw') {
      return {
        bg: 'var(--raw-bg)',
        border: 'var(--raw-border)',
        accent: 'var(--raw-accent)',
        pill: 'var(--raw-pill)',
        label: 'Raw',
        value: GAME_CONSTANTS.MATERIAL_VALUES.raw,
      };
    }
    if (tier === 'product') {
      return {
        bg: 'var(--prd-bg)',
        border: 'var(--prd-border)',
        accent: 'var(--prd-accent)',
        pill: 'var(--prd-pill)',
        label: 'Product',
        value: GAME_CONSTANTS.MATERIAL_VALUES.product,
      };
    }
    return {
      bg: 'var(--adv-bg)',
      border: 'var(--adv-border)',
      accent: 'var(--adv-accent)',
      pill: 'var(--adv-pill)',
      label: 'Advanced',
      value: GAME_CONSTANTS.MATERIAL_VALUES.advanced,
    };
  };

  const inStockMaterials = ALL_MATERIALS.filter((m) => me.stock[m] > 0);
  const totalInStockUnits = inStockMaterials.reduce((sum, m) => sum + me.stock[m], 0);
  const incomingTomorrow = ALL_MATERIALS.filter((m) => me.tomorrowStockDelta[m] > 0);
  const totalIncomingUnits = incomingTomorrow.reduce((sum, m) => sum + me.tomorrowStockDelta[m], 0);
  const outgoingTomorrow = ALL_MATERIALS.filter((m) => me.tomorrowStockDelta[m] < 0);
  const missingMaterials = ALL_MATERIALS.filter(
    (m) => me.stock[m] === 0 && me.tomorrowStockDelta[m] <= 0
  );

  return (
    <div className="flex flex-col gap-7 pt-2">
      {/* Pending required choices */}
      {overflowCount > 0 && (
        <div className="scf-panel p-4 border-dashed">
          <p className="font-display font-bold">
            Slot limit exceeded ({me.machines.length} of {me.maxSlots} slots)
          </p>
          <p className="text-[14px] text-[var(--muted)]">
            Throw away {overflowCount} machine{overflowCount > 1 ? 's' : ''} before finalizing.
          </p>
        </div>
      )}

      {me.pendingDeepShaftsChoice && company && (
        <div className="scf-zone scf-zone-upgrade flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display font-bold" style={{ color: 'var(--upg-accent)' }}>
              Deep shafts arrived!
            </p>
            <p className="text-[14px]">
              Choose one starting mine to gain +1 unit a day.
            </p>
          </div>
          <div className="flex gap-2">
            {company.mines.map((raw) => (
              <button
                key={raw}
                type="button"
                className="scf-btn scf-btn-primary scf-btn-sm"
                disabled={busy || me.finalized}
                onClick={() => onAction({ type: 'chooseDeepShaftsMine', material: raw })}
              >
                +1 {MATERIAL_META[raw].name}
              </button>
            ))}
          </div>
        </div>
      )}

      {me.privateOrderCandidates.length >= 2 && (
        <div className="scf-zone scf-zone-order flex flex-col gap-3">
          <div>
            <p className="font-display font-bold" style={{ color: 'var(--ord-accent)' }}>
              Private client: choose 1 private order
            </p>
          </div>
          <div className="flex flex-wrap gap-5 items-start">
            {me.privateOrderCandidates.map((oid) => {
              const o = ORDER_BY_ID[oid];
              return (
                <OrderGameCard
                  key={oid}
                  order={o}
                  variant="private"
                  stock={me.stock}
                  actionLabel="Keep this order"
                  onClick={() => onAction({ type: 'choosePrivateOrder', cardId: oid })}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Top command strip: Private Order 3D Card + 3D Daily Mines & Upgrades */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="scf-zone scf-zone-order lg:col-span-4 flex flex-col gap-3 items-start">
          <div className="w-full flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold" style={{ color: 'var(--ord-accent)' }}>
              Private order
            </h2>
            <span className="scf-badge scf-badge-order">−1 pt</span>
          </div>
          {privateOrder ? (
            <div className="w-full flex justify-center sm:justify-start">
              <OrderGameCard
                order={privateOrder}
                variant="private"
                stock={me.stock}
                picked={privatePicked}
                canFill={canFillPrivate}
                disabled={me.finalized || (!canFillPrivate && !privatePicked)}
                actionLabel={
                  privatePicked
                    ? 'Picked · Undo'
                    : canFillPrivate
                    ? 'Fill tonight'
                    : 'Need goods'
                }
                onClick={() =>
                  onAction({
                    type: 'pickOrder',
                    pick: privatePicked ? null : { kind: 'private' },
                  })
                }
              />
            </div>
          ) : (
            <div className="text-[14px] text-[var(--muted)]">No private order assigned.</div>
          )}
        </section>

        <section className="scf-zone scf-zone-upgrade flex flex-col gap-3.5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold" style={{ color: 'var(--upg-accent)' }}>
                Daily mines &amp; upgrades
              </h2>
              <span className="scf-badge scf-badge-upgrade font-display">
                {RAW_MATERIALS.reduce((sum, r) => sum + me.effectiveMines[r], 0)}/day total
              </span>
            </div>
            {me.lastDayReport && (
              <button
                type="button"
                className="scf-btn scf-btn-sm"
                onClick={() => setShowReport((v) => !v)}
              >
                {showReport ? 'Hide' : `Day ${me.lastDayReport.round} report`}
              </button>
            )}
          </div>

          {/* 3D Physical Mine Plaques showing ore art, rate, and mine/card breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {RAW_MATERIALS.map((raw) => {
              const meta = MATERIAL_META[raw];
              const base = me.mines[raw];
              const eff = me.effectiveMines[raw];
              const hasCompanyMine = company?.mines.includes(raw) ?? false;
              const hasCrateMine =
                me.crateChoice?.type === 'extra_mine' && me.crateChoice.rawMaterial === raw;
              const companyBase = hasCompanyMine ? GAME_CONSTANTS.STARTING_MINE_OUTPUT : 0;
              const crateBase = hasCrateMine ? 1 : 0;
              const extraFromCards = Math.max(0, base - companyBase - crateBase);
              // Estimate mine cards contributed (company mine = 1, crate = 1, bought cards are +1 or +2)
              const estBoughtCards = extraFromCards > 0 ? Math.ceil(extraFromCards / 2) : 0;
              const totalSources = (hasCompanyMine ? 1 : 0) + (hasCrateMine ? 1 : 0) + estBoughtCards;

              const sourceParts: string[] = [];
              if (hasCompanyMine) sourceParts.push('Company (+3)');
              if (hasCrateMine) sourceParts.push('Crate (+1)');
              if (extraFromCards > 0) {
                sourceParts.push(
                  `${estBoughtCards} mine card${estBoughtCards > 1 ? 's' : ''} (+${extraFromCards})`
                );
              }

              return (
                <div
                  key={raw}
                  className={`scf-3d-tile px-3 py-2.5 flex items-center gap-3 ${
                    eff === 0 ? 'opacity-65' : ''
                  }`}
                  style={{ '--tile-accent': meta.color } as React.CSSProperties}
                >
                  <div
                    className="w-12 h-11 rounded-lg border flex items-center justify-center shrink-0"
                    style={{
                      borderColor: `color-mix(in srgb, ${meta.color} 55%, var(--ink))`,
                      background: `radial-gradient(ellipse at 50% 25%, rgba(255,255,255,0.5), color-mix(in srgb, ${meta.color} 18%, var(--table)))`,
                    }}
                  >
                    <CardArt kind={raw} width={44} height={34} />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-[15px] truncate">
                        {meta.name}
                      </span>
                      <span
                        className="font-display font-bold text-[14px] rounded-full px-2 py-0.5 shrink-0"
                        style={{
                          background: eff > 0 ? meta.color : 'var(--subtle-bg)',
                          color: eff > 0 ? '#FFFDF7' : 'var(--muted)',
                        }}
                      >
                        +{eff}/day
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1 text-[12px] text-[var(--muted)]">
                      <span className="truncate">
                        {sourceParts.length > 0 ? sourceParts.join(' · ') : 'No mines'}
                        {eff !== base ? ` (event: ${eff})` : ''}
                      </span>
                      {totalSources > 0 && (
                        <span
                          className="inline-flex items-center gap-1 font-semibold shrink-0"
                          style={{ color: 'var(--ink)' }}
                          title={`${totalSources} mine source${totalSources > 1 ? 's' : ''} active`}
                        >
                          {Array.from({ length: Math.min(5, totalSources) }).map((_, i) => (
                            <span
                              key={i}
                              className="inline-block w-2.5 h-3.5 rounded-[2px] border border-[var(--ink)]"
                              style={{ background: meta.color }}
                            />
                          ))}
                          <span>
                            {totalSources} {totalSources === 1 ? 'mine' : 'mines'}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {me.factoryUpgrades.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {me.factoryUpgrades.map((fu) => (
                <span key={fu} className="scf-badge scf-badge-upgrade">
                  {UPGRADE_DEFS[fu].name}
                </span>
              ))}
            </div>
          )}

          {showReport && me.lastDayReport && (
            <div
              className="rounded-xl border p-3.5 text-[14px] flex flex-col gap-1"
              style={{ background: 'var(--card)', borderColor: 'var(--rule)' }}
            >
              <div>
                <strong>Mines:</strong>{' '}
                {Object.entries(me.lastDayReport.minesAdded)
                  .map(([m, q]) => `+${q} ${MATERIAL_META[m as MaterialId].name.toLowerCase()}`)
                  .join(', ') || 'none'}
              </div>
              {me.lastDayReport.machineRuns.length > 0 && (
                <div>
                  <strong>Machines:</strong>{' '}
                  {me.lastDayReport.machineRuns
                    .map((r) => `${r.name} (${r.runs}×)`)
                    .join(', ')}
                </div>
              )}
              {(me.lastDayReport.tradeEvents ?? []).length > 0 && (
                <div>
                  <strong>Trades:</strong> {(me.lastDayReport.tradeEvents ?? []).join(' · ')}
                </div>
              )}
              {me.lastDayReport.stipendAdded ? (
                <div>
                  <strong>Income:</strong> +${me.lastDayReport.stipendAdded}
                </div>
              ) : null}
              {me.lastDayReport.deliveredItems.length > 0 && (
                <div>
                  <strong>Delivered:</strong> {me.lastDayReport.deliveredItems.join(', ')}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Machines — Market-style slate-grey zone */}
      <section className="scf-zone scf-zone-machine flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold" style={{ color: 'var(--mch-accent)' }}>
            Machines
          </h2>
          <span className="scf-badge scf-badge-machine">
            {me.machines.length} of {me.maxSlots} slots
          </span>
        </div>

        <div className="flex flex-wrap gap-6 items-start">
          {[...me.machines]
            .sort((a, b) => a.slot - b.slot)
            .map((machine) => {
              const baseCard = MACHINE_BY_ID[machine.cardId];
              const effectiveCard =
                machine.attachedUpgrade === 'retool_frame' && machine.retoolRecipe
                  ? MACHINE_BY_ID[machine.retoolRecipe]
                  : baseCard;
              const upgradeLabel = machine.attachedUpgrade
                ? UPGRADE_DEFS[machine.attachedUpgrade].name
                : null;
              const hasOverdrive = machine.attachedUpgrade === 'overdrive';
              const runChoices: Array<{ key: RunSetting; label: string }> = hasOverdrive
                ? [
                    { key: 'off', label: 'Off' },
                    { key: 'once', label: '1' },
                    { key: 'twice', label: '2' },
                    { key: 'three', label: '3' },
                  ]
                : [
                    { key: 'off', label: 'Off' },
                    { key: 'once', label: 'Once' },
                    { key: 'twice', label: 'Twice' },
                  ];

              return (
                <CardWithControls
                  key={machine.instanceId}
                  card={
                    <GameCard
                      topLeft={MACHINE_TYPE_LABELS[baseCard.type]}
                      markKind="machine"
                      art={getMachineArt(effectiveCard)}
                      name={baseCard.name}
                      rule={`${describeMachineRecipe(effectiveCard)}${
                        upgradeLabel ? ` · ${upgradeLabel}` : ''
                      }`}
                      footerLeft={`Pass ${effectiveCard.pass ?? '—'}`}
                      footerRight={`Slot ${machine.slot}`}
                    />
                  }
                  controls={
                    <>
                      <div
                        className="scf-segmented"
                        style={{ gridTemplateColumns: `repeat(${runChoices.length}, minmax(0, 1fr))` }}
                        role="group"
                        aria-label={`${baseCard.name} run setting`}
                      >
                        {runChoices.map((rc) => (
                          <button
                            key={rc.key}
                            type="button"
                            className={machine.runSetting === rc.key ? 'is-active' : ''}
                            disabled={busy || me.finalized}
                            onClick={() =>
                              onAction({
                                type: 'setMachine',
                                instanceId: machine.instanceId,
                                runSetting: rc.key,
                              })
                            }
                          >
                            {rc.label}
                          </button>
                        ))}
                      </div>

                      {machine.attachedUpgrade === 'retool_frame' && (
                        <select
                          className="scf-select w-full text-[13px]"
                          value={machine.retoolRecipe ?? machine.cardId}
                          disabled={busy || me.finalized}
                          onChange={(e) =>
                            onAction({
                              type: 'setRetoolRecipe',
                              instanceId: machine.instanceId,
                              recipeCardId: Number(e.target.value) as BasicMachineCardId,
                            })
                          }
                        >
                          {BASIC_MACHINE_IDS.map((id) => (
                            <option key={id} value={id}>
                              {MACHINE_BY_ID[id].name}
                            </option>
                          ))}
                        </select>
                      )}

                      <button
                        type="button"
                        className="scf-btn scf-btn-ghost scf-btn-sm w-full"
                        disabled={busy || me.finalized}
                        onClick={() =>
                          onAction({ type: 'throwAwayMachine', instanceId: machine.instanceId })
                        }
                      >
                        Throw away
                      </button>
                    </>
                  }
                />
              );
            })}

          {Array.from({ length: visibleEmptySlots }).map((_, i) => (
            <EmptyCardSlot key={`empty-${i}`} label="Empty slot" />
          ))}

          {extraEmptySlots > 0 && (
            <EmptyCardSlot label={`+${extraEmptySlots} more empty`} />
          )}
        </div>
      </section>

      {/* Unattached upgrades — only rendered when owned */}
      {me.unattachedUpgrades.length > 0 && (
        <section className="scf-zone scf-zone-upgrade flex flex-col gap-3.5">
          <h2 className="font-display text-xl font-bold" style={{ color: 'var(--upg-accent)' }}>
            Unattached upgrades
          </h2>
          <div className="flex flex-wrap gap-5">
            {me.unattachedUpgrades.map((uType: MachineUpgradeType, idx) => {
              const def = UPGRADE_DEFS[uType];
              const eligibleMachines = me.machines.filter((m) => {
                if (m.attachedUpgrade !== null) return false;
                const card = MACHINE_BY_ID[m.cardId];
                if (uType === 'retool_frame') return card.type === 'basic';
                if (uType === 'lean_design') {
                  return Object.values(card.inputs).some((q) => (q ?? 0) >= 2);
                }
                return true;
              });
              const chosenMachineId =
                attachTarget[idx] || eligibleMachines[0]?.instanceId || '';
              const chosenMachine = eligibleMachines.find(
                (m) => m.instanceId === chosenMachineId
              );
              const leanOptions =
                uType === 'lean_design' && chosenMachine
                  ? (Object.entries(MACHINE_BY_ID[chosenMachine.cardId].inputs)
                      .filter(([, q]) => (q ?? 0) >= 2)
                      .map(([mat]) => mat) as MaterialId[])
                  : [];
              const chosenLeanInput = leanInputMap[idx] || leanOptions[0];

              return (
                <CardWithControls
                  key={`${uType}-${idx}`}
                  card={
                    <GameCard
                      topLeft="Machine upg."
                      markKind="upgrade"
                      art={uType === 'overdrive' ? 'overdrive' : 'upgrade_machine'}
                      name={def.name}
                      rule={def.effect}
                      footerLeft="Attach"
                      footerRight="Waiting"
                    />
                  }
                  controls={
                    eligibleMachines.length === 0 ? (
                      <span className="text-[13px] text-[var(--muted)] text-center">
                        No eligible machine
                      </span>
                    ) : (
                      <>
                        <select
                          className="scf-select w-full text-[13px]"
                          value={chosenMachineId}
                          onChange={(e) =>
                            setAttachTarget((prev) => ({ ...prev, [idx]: e.target.value }))
                          }
                        >
                          {eligibleMachines.map((m) => (
                            <option key={m.instanceId} value={m.instanceId}>
                              Slot {m.slot}: {MACHINE_BY_ID[m.cardId].name}
                            </option>
                          ))}
                        </select>
                        {uType === 'lean_design' && leanOptions.length > 0 && (
                          <select
                            className="scf-select w-full text-[13px]"
                            value={chosenLeanInput}
                            onChange={(e) =>
                              setLeanInputMap((prev) => ({
                                ...prev,
                                [idx]: e.target.value as MaterialId,
                              }))
                            }
                          >
                            {leanOptions.map((mat) => (
                              <option key={mat} value={mat}>
                                Save 1 {MATERIAL_META[mat].name}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          className="scf-btn scf-btn-primary scf-btn-sm w-full"
                          disabled={busy || me.finalized || !chosenMachineId}
                          onClick={() =>
                            onAction({
                              type: 'attachUpgrade',
                              upgradeType: uType,
                              instanceId: chosenMachineId,
                              leanInput: uType === 'lean_design' ? chosenLeanInput : undefined,
                            })
                          }
                        >
                          Attach to a machine
                        </button>
                      </>
                    )
                  }
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Stock — scannable 3-band organization: In stock / Coming tomorrow / Don't have */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold">Stock</h2>

        {/* Band 1: In stock right now */}
        <div
          className="scf-zone flex flex-col gap-3"
          style={{
            background: 'color-mix(in srgb, var(--card) 86%, transparent)',
            borderColor: 'var(--rule)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold">In stock</h3>
            <span className="scf-badge font-display">
              {totalInStockUnits} unit{totalInStockUnits === 1 ? '' : 's'}
            </span>
          </div>

          {inStockMaterials.length === 0 ? (
            <p className="text-[14px] text-[var(--muted)]">No stock on hand.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {inStockMaterials.map((mat) => {
                const meta = MATERIAL_META[mat];
                const style = getTierStyle(meta.tier);
                const qty = me.stock[mat];
                const delta = me.tomorrowStockDelta[mat];
                const reserved = me.reservedGoods[mat];

                return (
                  <div
                    key={mat}
                    className="scf-3d-tile px-3.5 py-3 flex flex-col gap-2"
                    style={{ '--tile-accent': meta.color } as React.CSSProperties}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <CornerMark kind="material" materialId={mat} size={17} />
                        <span className="font-display font-bold text-[15px] truncate">
                          {meta.name}
                        </span>
                      </div>
                      <span
                        className="font-display text-lg font-bold leading-none rounded-full px-2.5 py-1 shrink-0"
                        style={{
                          background: meta.color,
                          color: '#FFFDF7',
                        }}
                      >
                        ×{qty}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[12px]">
                      <span className="font-semibold text-[var(--muted)]">
                        {style.label} · ${style.value}
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {reserved > 0 && (
                          <span
                            className="rounded-full px-2 py-px font-semibold border border-[var(--rule)]"
                            style={{ background: 'var(--card)', color: 'var(--ink)' }}
                          >
                            {reserved} reserved
                          </span>
                        )}
                        {delta !== 0 && (
                          <span
                            className="rounded-full px-2 py-px font-semibold"
                            style={{
                              background: `color-mix(in srgb, ${meta.color} 20%, var(--card))`,
                              color: 'var(--ink)',
                            }}
                          >
                            {delta > 0 ? `+${delta}` : delta} tomorrow
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Show more toggle for Coming tomorrow & Don't have */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="scf-btn scf-btn-sm"
            onClick={() => setShowTomorrowStock((v) => !v)}
            aria-expanded={showTomorrowStock}
          >
            {showTomorrowStock
              ? 'Show less ↑'
              : `Show tomorrow's stock (+${totalIncomingUnits} incoming${
                  missingMaterials.length > 0 ? ` · ${missingMaterials.length} missing` : ''
                }) ↓`}
          </button>
        </div>

        {showTomorrowStock && (
          <>
            {/* Band 2: Coming tomorrow */}
            <div
              className="scf-zone flex flex-col gap-3"
              style={{
                background: 'color-mix(in srgb, var(--upg-bg) 55%, var(--card))',
                borderColor: 'var(--upg-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold" style={{ color: 'var(--upg-accent)' }}>
                  Coming tomorrow
                </h3>
                <span className="scf-badge scf-badge-upgrade font-display">
                  +{totalIncomingUnits} incoming
                </span>
              </div>

              {incomingTomorrow.length === 0 ? (
                <p className="text-[14px] text-[var(--muted)]">Nothing arriving tomorrow.</p>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {incomingTomorrow.map((mat) => {
                    const meta = MATERIAL_META[mat];
                    const qty = me.stock[mat];
                    const delta = me.tomorrowStockDelta[mat];

                    return (
                      <div
                        key={mat}
                        className="scf-3d-tile px-3 py-2 flex items-center gap-2.5"
                        style={{ '--tile-accent': meta.color } as React.CSSProperties}
                      >
                        <CornerMark kind="material" materialId={mat} size={15} />
                        <span className="font-display font-bold text-[14px]">{meta.name}</span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[12px] font-bold font-display"
                          style={{ background: meta.color, color: '#FFFDF7' }}
                        >
                          +{delta}
                        </span>
                        <span className="text-[12.5px] text-[var(--muted)] font-medium">
                          {qty === 0 ? 'New' : `×${qty} → ×${qty + delta}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {outgoingTomorrow.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-[12.5px] text-[var(--muted)]">
                  <span className="font-medium">Used / shipped tomorrow:</span>
                  {outgoingTomorrow.map((mat) => (
                    <MaterialChip
                      key={mat}
                      materialId={mat}
                      label={`${me.tomorrowStockDelta[mat]} ${MATERIAL_META[mat].name.toLowerCase()}`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Band 3: Don't have */}
            {missingMaterials.length > 0 && (
              <div
                className="rounded-xl border-[1.5px] border-dashed px-4 py-3 flex flex-wrap items-center gap-2.5"
                style={{
                  background: 'color-mix(in srgb, var(--subtle-bg) 70%, transparent)',
                  borderColor: 'var(--rule)',
                }}
              >
                <span className="font-display font-bold text-[14px] text-[var(--muted)] mr-1">
                  Don&apos;t have ({missingMaterials.length})
                </span>
                {missingMaterials.map((mat) => {
                  const meta = MATERIAL_META[mat];
                  const style = getTierStyle(meta.tier);
                  return (
                    <span
                      key={mat}
                      className="inline-flex items-center gap-1.5 rounded-full border border-dashed px-2.5 py-0.5 text-[13px] text-[var(--muted)]"
                      style={{
                        background: 'var(--card)',
                        borderColor: 'var(--rule)',
                      }}
                    >
                      <CornerMark kind="material" materialId={mat} size={13} />
                      <span>{meta.name}</span>
                      <span className="text-[11.5px] opacity-75">${style.value}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
