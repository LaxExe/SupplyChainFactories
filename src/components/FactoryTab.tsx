'use client';

import React, { useState } from 'react';
import {
  ADVANCED_MATERIALS,
  BASIC_MACHINE_IDS,
  COMPANIES,
  MACHINE_BY_ID,
  MACHINE_TYPE_LABELS,
  MATERIAL_META,
  ORDER_BY_ID,
  PRODUCT_MATERIALS,
  RAW_MATERIALS,
  UPGRADE_DEFS,
  describeMachineRecipe,
  hasEnoughGoods,
  type BasicMachineCardId,
  type ClientGameView,
  type GameAction,
  type MachineUpgradeType,
  type MaterialId,
  type RunSetting,
} from '@/engine';
import { getMachineArt } from '@/lib/formatters';
import { MaterialChip, OrderTicket } from './BoardTickets';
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
  const [attachTarget, setAttachTarget] = useState<Record<number, string>>({});
  const [leanInputMap, setLeanInputMap] = useState<Record<number, MaterialId>>({});

  const emptySlotsCount = Math.max(0, me.maxSlots - me.machines.length);
  const visibleEmptySlots = Math.min(2, emptySlotsCount);
  const extraEmptySlots = Math.max(0, emptySlotsCount - visibleEmptySlots);
  const overflowCount = Math.max(0, me.machines.length - me.maxSlots);
  const privateOrder = me.privateOrderId ? ORDER_BY_ID[me.privateOrderId] : null;
  const canFillPrivate = privateOrder ? hasEnoughGoods(me.stock, privateOrder.needs) : false;
  const privatePicked = me.tonightOrderPick?.kind === 'private';

  const renderStockGroup = (
    title: string,
    materials: MaterialId[],
    zoneClass: string,
    accentVar: string,
    badgeClass: string,
    unitValue: number
  ) => (
    <div className={`scf-zone ${zoneClass} flex flex-col gap-3.5 h-full`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold" style={{ color: accentVar }}>
          {title}
        </h3>
        <span className={`scf-badge ${badgeClass} font-display`}>${unitValue}</span>
      </div>
      <div className="flex flex-wrap gap-4">
        {materials.map((mat) => {
          const meta = MATERIAL_META[mat];
          const qty = me.stock[mat];
          const delta = me.tomorrowStockDelta[mat];
          const deltaStr = delta >= 0 ? `+${delta}` : `${delta}`;
          const tierLabel =
            meta.tier === 'raw' ? 'Raw' : meta.tier === 'product' ? 'Product' : 'Advanced';
          const art =
            meta.tier === 'raw'
              ? 'material_raw'
              : meta.tier === 'product'
              ? 'material_product'
              : 'material_advanced';
          const reserved = me.reservedGoods[mat];
          return (
            <GameCard
              key={mat}
              topLeft={tierLabel}
              markKind="material"
              materialId={mat}
              art={art}
              name={meta.name}
              rule={`Tomorrow ${deltaStr}${reserved > 0 ? ` · ${reserved} reserved` : ''}`}
              footerLeft="In stock"
              footerRight={`×${qty}`}
            />
          );
        })}
      </div>
    </div>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {me.privateOrderCandidates.map((oid) => {
              const o = ORDER_BY_ID[oid];
              return (
                <OrderTicket
                  key={oid}
                  order={o}
                  variant="private"
                  stock={me.stock}
                  actionLabel="Keep this order →"
                  onClick={() => onAction({ type: 'choosePrivateOrder', cardId: oid })}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Top natural command strip: Private Order + Mines & Upgrades */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="scf-zone scf-zone-order lg:col-span-6 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold" style={{ color: 'var(--ord-accent)' }}>
              Private order
            </h2>
            <span className="scf-badge scf-badge-order">−1 pt</span>
          </div>
          {privateOrder ? (
            <OrderTicket
              order={privateOrder}
              variant="private"
              stock={me.stock}
              picked={privatePicked}
              canFill={canFillPrivate}
              disabled={me.finalized || (!canFillPrivate && !privatePicked)}
              actionLabel={
                privatePicked
                  ? 'Picked · tap to undo'
                  : canFillPrivate
                  ? 'Fill tonight →'
                  : 'Need goods'
              }
              onClick={() =>
                onAction({
                  type: 'pickOrder',
                  pick: privatePicked ? null : { kind: 'private' },
                })
              }
            />
          ) : (
            <div className="text-[14px] text-[var(--muted)]">No private order assigned.</div>
          )}
        </section>

        <section className="scf-zone scf-zone-upgrade flex flex-col gap-3 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold" style={{ color: 'var(--upg-accent)' }}>
              Daily mines &amp; upgrades
            </h2>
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

          <div className="flex flex-wrap gap-2">
            {RAW_MATERIALS.map((raw) => {
              const base = me.mines[raw];
              const eff = me.effectiveMines[raw];
              return (
                <MaterialChip
                  key={raw}
                  materialId={raw}
                  label={`${MATERIAL_META[raw].name} +${eff}/day${eff !== base ? ` (${base})` : ''}`}
                />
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
              {me.lastDayReport.contractEvents.length > 0 && (
                <div>
                  <strong>Contracts:</strong> {me.lastDayReport.contractEvents.join(' · ')}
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

      {/* Stock — color-coded tier zones */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold">Stock</h2>

        <div className="flex flex-col gap-5">
          {renderStockGroup(
            'Raw ores',
            RAW_MATERIALS,
            'scf-zone-raw',
            'var(--raw-accent)',
            'scf-badge-raw',
            10
          )}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
            <div className="xl:col-span-8">
              {renderStockGroup(
                'Products',
                PRODUCT_MATERIALS,
                'scf-zone-product',
                'var(--prd-accent)',
                'scf-badge-product',
                40
              )}
            </div>
            <div className="xl:col-span-4">
              {renderStockGroup(
                'Advanced goods',
                ADVANCED_MATERIALS,
                'scf-zone-advanced',
                'var(--adv-accent)',
                'scf-badge-advanced',
                80
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
