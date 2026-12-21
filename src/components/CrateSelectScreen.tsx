'use client';

import React, { useState } from 'react';
import {
  BASIC_MACHINE_IDS,
  COMPANIES,
  EVENT_BY_ID,
  MACHINE_BY_ID,
  MATERIAL_META,
  ORDER_BY_ID,
  RAW_MATERIALS,
  type BasicMachineCardId,
  type ClientGameView,
  type CrateChoice,
  type RawMaterial,
} from '@/engine';
import { formatEventEffect, formatOrderNeeds, getEventArt, getOrderArt } from '@/lib/formatters';
import { CardWithControls, GameCard } from './GameCard';

interface CrateSelectScreenProps {
  view: ClientGameView;
  busy: boolean;
  error: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onChooseCrate: (choice: CrateChoice) => Promise<void>;
}

export function CrateSelectScreen({
  view,
  busy,
  error,
  theme,
  onToggleTheme,
  onChooseCrate,
}: CrateSelectScreenProps) {
  const company = view.me.company ? COMPANIES[view.me.company] : null;
  const otherBasicMachines = BASIC_MACHINE_IDS.filter(
    (id) => id !== company?.startingMachineCardId
  );
  const otherRawMaterials = RAW_MATERIALS.filter(
    (mat) => !company?.mines.includes(mat)
  );

  const [selectedMachine, setSelectedMachine] = useState<BasicMachineCardId>(
    otherBasicMachines[0] ?? 1
  );
  const [selectedRaw, setSelectedRaw] = useState<RawMaterial>(
    otherRawMaterials[0] ?? 'iron_ore'
  );

  const chosenType = view.me.crateChoice?.type ?? null;
  const readyCount = view.room.playerIds.filter((id) => view.room.players[id].finalized).length;

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-6">
      <div className="scf-panel p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Choose your starting crate</h1>
          <p className="text-[15px] text-[var(--muted)]">
            You are <strong className="text-[var(--ink)]">{company?.name}</strong> · Starts with $100,{' '}
            {company?.mines.map((m) => MATERIAL_META[m].name.toLowerCase()).join(' & ')} mines (3/day each),{' '}
            {MACHINE_BY_ID[company?.startingMachineCardId ?? 1].name}, and 2{' '}
            {company ? MATERIAL_META[company.startingProduct].name.toLowerCase() : ''}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="scf-badge">
            {readyCount} of {view.room.playerIds.length} ready
          </span>
          <button type="button" className="scf-btn scf-btn-sm" onClick={onToggleTheme}>
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>
        </div>
      </div>

      {error && (
        <div className="scf-panel p-3 border-dashed text-[14px] font-medium">{error}</div>
      )}

      {/* Secret crate options */}
      <section className="scf-panel p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Pick one crate in secret</h2>
          <span className="text-[14px] text-[var(--muted)]">
            All choices are revealed together once everyone chooses.
          </span>
        </div>

        <div className="flex flex-wrap gap-6 justify-center sm:justify-start">
          <CardWithControls
            card={
              <GameCard
                topLeft="Crate · Goods"
                markKind="material"
                materialId={company?.startingProduct}
                art="crate"
                name="Extra goods"
                rule="1 each of the three products your company doesn't make."
                footerLeft="Instant"
                footerRight="+3 goods"
                picked={chosenType === 'extra_goods'}
                onClick={() => onChooseCrate({ type: 'extra_goods' })}
              />
            }
            controls={
              <button
                type="button"
                className={`scf-btn scf-btn-sm w-full ${chosenType === 'extra_goods' ? 'scf-btn-active' : ''}`}
                disabled={busy}
                onClick={() => onChooseCrate({ type: 'extra_goods' })}
              >
                {chosenType === 'extra_goods' ? 'Picked' : 'Choose'}
              </button>
            }
          />

          <CardWithControls
            card={
              <GameCard
                topLeft="Crate · Machine"
                markKind="machine"
                art="furnace"
                name="Extra machine"
                rule="One basic machine of another company in slot 2, plus $80."
                footerLeft="Slot 2"
                footerRight="+$80"
                picked={chosenType === 'extra_machine'}
                onClick={() =>
                  onChooseCrate({ type: 'extra_machine', machineCardId: selectedMachine })
                }
              />
            }
            controls={
              <>
                <select
                  className="scf-select w-full text-[13px]"
                  value={selectedMachine}
                  onChange={(e) => setSelectedMachine(Number(e.target.value) as BasicMachineCardId)}
                >
                  {otherBasicMachines.map((id) => (
                    <option key={id} value={id}>
                      {MACHINE_BY_ID[id].name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className={`scf-btn scf-btn-sm w-full ${chosenType === 'extra_machine' ? 'scf-btn-active' : ''}`}
                  disabled={busy}
                  onClick={() =>
                    onChooseCrate({ type: 'extra_machine', machineCardId: selectedMachine })
                  }
                >
                  {chosenType === 'extra_machine' ? 'Picked' : 'Choose'}
                </button>
              </>
            }
          />

          <CardWithControls
            card={
              <GameCard
                topLeft="Crate · Mine"
                markKind="machine"
                markFilled
                art="mine"
                name="Extra mine"
                rule="+1 unit a day of a raw material your company doesn't mine."
                footerLeft="No slot"
                footerRight="+1/day"
                picked={chosenType === 'extra_mine'}
                onClick={() =>
                  onChooseCrate({ type: 'extra_mine', rawMaterial: selectedRaw })
                }
              />
            }
            controls={
              <>
                <select
                  className="scf-select w-full text-[13px]"
                  value={selectedRaw}
                  onChange={(e) => setSelectedRaw(e.target.value as RawMaterial)}
                >
                  {otherRawMaterials.map((mat) => (
                    <option key={mat} value={mat}>
                      {MATERIAL_META[mat].name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className={`scf-btn scf-btn-sm w-full ${chosenType === 'extra_mine' ? 'scf-btn-active' : ''}`}
                  disabled={busy}
                  onClick={() =>
                    onChooseCrate({ type: 'extra_mine', rawMaterial: selectedRaw })
                  }
                >
                  {chosenType === 'extra_mine' ? 'Picked' : 'Choose'}
                </button>
              </>
            }
          />
        </div>
      </section>

      {/* Preview public orders & first 2 events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="scf-panel p-5 flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold">Public orders</h2>
          <div className="flex flex-wrap gap-4">
            {view.room.publicOrders.map((slot) => {
              if (slot.cardId === null) return null;
              const o = ORDER_BY_ID[slot.cardId];
              return (
                <GameCard
                  key={slot.slot}
                  topLeft={`Order · ${o.pile === 'big' ? 'Big' : 'Small'}`}
                  markKind="order"
                  markFilled={o.pile === 'big'}
                  art={getOrderArt(o)}
                  name={o.name}
                  rule={formatOrderNeeds(o)}
                  footerLeft={`$${o.pays}`}
                  footerRight={`${o.points} pts`}
                />
              );
            })}
          </div>
        </section>

        <section className="scf-panel p-5 flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold">First two events</h2>
          <div className="flex flex-wrap gap-4">
            {view.room.upcomingEvents.map((ev, idx) => {
              const def = EVENT_BY_ID[ev.cardId];
              return (
                <GameCard
                  key={`${ev.cardId}-${idx}`}
                  topLeft={`Event · Rd ${ev.startsRound}`}
                  markKind="event"
                  art={getEventArt(ev.cardId)}
                  name={def.name}
                  rule={formatEventEffect(ev)}
                  footerLeft={ev.target ? MATERIAL_META[ev.target].name : 'Everyone'}
                  footerRight={`${def.rounds} rds`}
                />
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
