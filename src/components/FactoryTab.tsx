'use client';

import React, { useState } from 'react';
import {
  ALL_MATERIALS,
  BASIC_MACHINE_IDS,
  COMPANIES,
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
  type RunSetting,
} from '@/engine';
import { formatOrderNeeds, getMachineArt, getOrderArt } from '@/lib/formatters';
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
  const overflowCount = Math.max(0, me.machines.length - me.maxSlots);
  const privateOrder = me.privateOrderId ? ORDER_BY_ID[me.privateOrderId] : null;
  const canFillPrivate = privateOrder ? hasEnoughGoods(me.stock, privateOrder.needs) : false;
  const privatePicked = me.tonightOrderPick?.kind === 'private';

  return (
    <div className="flex flex-col gap-5">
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
        <div className="scf-panel p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display font-bold">Deep shafts arrived!</p>
            <p className="text-[14px] text-[var(--muted)]">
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
        <div className="scf-panel p-4 flex flex-col gap-3">
          <div>
            <p className="font-display font-bold">Private client: choose 1 private order</p>
            <p className="text-[14px] text-[var(--muted)]">
              If you finalize without choosing, you keep the first card drawn.
            </p>
          </div>
          <div className="flex flex-wrap gap-5">
            {me.privateOrderCandidates.map((oid) => {
              const o = ORDER_BY_ID[oid];
              return (
                <CardWithControls
                  key={oid}
                  card={
                    <GameCard
                      topLeft="Order · Private"
                      markKind="order"
                      art={getOrderArt(o)}
                      name={o.name}
                      rule={formatOrderNeeds(o)}
                      footerLeft={`$${o.pays}`}
                      footerRight={`${Math.max(0, o.points - 1)} ${Math.max(0, o.points - 1) === 1 ? 'pt' : 'pts'}`}
                      onClick={() => onAction({ type: 'choosePrivateOrder', cardId: oid })}
                    />
                  }
                  controls={
                    <button
                      type="button"
                      className="scf-btn scf-btn-primary scf-btn-sm w-full"
                      disabled={busy || me.finalized}
                      onClick={() => onAction({ type: 'choosePrivateOrder', cardId: oid })}
                    >
                      Keep this order
                    </button>
                  }
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Last day report */}
      {me.lastDayReport && (
        <div className="scf-panel p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display font-bold">
              Day {me.lastDayReport.round} Report
            </span>
            <button
              type="button"
              className="scf-btn scf-btn-sm"
              onClick={() => setShowReport((v) => !v)}
            >
              {showReport ? 'Hide' : 'Show details'}
            </button>
          </div>
          {showReport && (
            <div className="text-[14px] flex flex-col gap-1.5 pt-2 border-t border-[var(--rule)]">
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
              {me.lastDayReport.deliveredItems.length > 0 && (
                <div>
                  <strong>Delivered:</strong> {me.lastDayReport.deliveredItems.join(', ')}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Machines */}
      <section className="scf-panel p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Machines</h2>
          <span className="scf-badge">
            {me.machines.length} of {me.maxSlots} slots
          </span>
        </div>

        <div className="flex flex-wrap gap-5">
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
                      topLeft={`${MACHINE_TYPE_LABELS[baseCard.type]}`}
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
                      <div className="flex flex-nowrap gap-1 justify-center w-full">
                        {runChoices.map((rc) => (
                          <button
                            key={rc.key}
                            type="button"
                            className={`scf-btn scf-btn-sm !px-2 !py-0.5 flex-1 min-w-0 ${
                              machine.runSetting === rc.key ? 'scf-btn-active' : ''
                            }`}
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
                        className="scf-btn scf-btn-sm w-full"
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

          {Array.from({ length: emptySlotsCount }).map((_, i) => (
            <EmptyCardSlot key={`empty-${i}`} label="Empty slot" />
          ))}
        </div>
      </section>

      {/* Private order + Unattached upgrades + Factory upgrades */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="scf-panel p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Private order</h2>
            <span className="text-[14px] text-[var(--muted)]">
              Scores card points − 1
            </span>
          </div>
          {privateOrder ? (
            <CardWithControls
              card={
                <GameCard
                  topLeft="Order · Private"
                  markKind="order"
                  art={getOrderArt(privateOrder)}
                  name={privateOrder.name}
                  rule={formatOrderNeeds(privateOrder)}
                  footerLeft={`$${privateOrder.pays}`}
                  footerRight={`${Math.max(0, privateOrder.points - 1)} ${Math.max(0, privateOrder.points - 1) === 1 ? 'pt' : 'pts'}`}
                  picked={privatePicked}
                  disabled={!canFillPrivate && !privatePicked}
                  onClick={() =>
                    onAction({
                      type: 'pickOrder',
                      pick: privatePicked ? null : { kind: 'private' },
                    })
                  }
                />
              }
              controls={
                <button
                  type="button"
                  className={`scf-btn scf-btn-sm w-full ${privatePicked ? 'scf-btn-active' : ''}`}
                  disabled={busy || me.finalized || (!canFillPrivate && !privatePicked)}
                  onClick={() =>
                    onAction({
                      type: 'pickOrder',
                      pick: privatePicked ? null : { kind: 'private' },
                    })
                  }
                >
                  {privatePicked ? 'Picked tonight' : canFillPrivate ? 'Fill tonight' : 'Need goods'}
                </button>
              }
            />
          ) : (
            <EmptyCardSlot label="No order" />
          )}
        </section>

        <section className="scf-panel p-5 flex flex-col gap-4">
          <h2 className="font-display text-xl font-bold">Upgrades</h2>

          {me.factoryUpgrades.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {me.factoryUpgrades.map((fu) => (
                <span key={fu} className="scf-badge scf-badge-solid">
                  {UPGRADE_DEFS[fu].name}
                </span>
              ))}
            </div>
          )}

          {me.unattachedUpgrades.length === 0 ? (
            <p className="text-[14px] text-[var(--muted)]">
              No unattached machine upgrades waiting.
            </p>
          ) : (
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
                        topLeft="Upgrade · Machine"
                        markKind="upgrade"
                        art={uType === 'overdrive' ? 'overdrive' : 'upgrade_machine'}
                        name={def.name}
                        rule={def.effect}
                        footerLeft="Attach"
                        footerRight="Unattached"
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
          )}
        </section>
      </div>

      {/* Mines */}
      <section className="scf-panel p-5 flex flex-col gap-3">
        <h2 className="font-display text-xl font-bold">Mines</h2>
        <div className="flex flex-wrap gap-3">
          {RAW_MATERIALS.map((raw) => {
            const base = me.mines[raw];
            const eff = me.effectiveMines[raw];
            const meta = MATERIAL_META[raw];
            return (
              <div
                key={raw}
                className="rounded-lg border-[1.5px] border-[var(--ink)] bg-[var(--table)] px-4 py-2.5 flex items-center gap-2.5"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-[var(--ink)] inline-block"
                  style={{ background: meta.color }}
                />
                <span className="font-medium">{meta.name}</span>
                <strong className="font-display">
                  +{eff}/day{eff !== base ? ` (base ${base})` : ''}
                </strong>
              </div>
            );
          })}
        </div>
      </section>

      {/* Stock — 10 material cards */}
      <section className="scf-panel p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Stock</h2>
          <span className="text-[14px] text-[var(--muted)]">
            No storage limit · Material colours mark each tier
          </span>
        </div>
        <div className="flex flex-wrap gap-4">
          {ALL_MATERIALS.map((mat) => {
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
      </section>
    </div>
  );
}
