'use client';

import React, { useState } from 'react';
import {
  BASIC_MACHINE_IDS,
  COMPANIES,
  MACHINE_BY_ID,
  MATERIAL_META,
  ORDER_BY_ID,
  RAW_MATERIALS,
  type BasicMachineCardId,
  type ClientGameView,
  type CrateChoice,
  type RawMaterial,
} from '@/engine';
import { OrderTicket } from './BoardTickets';
import { EventGantt } from './EventGantt';
import { CardWithControls, GameCard } from './GameCard';
import { SoundToggleButton } from './SoundToggleButton';
import { playClick } from '@/lib/soundEffects';

interface CrateSelectScreenProps {
  view: ClientGameView;
  busy: boolean;
  error: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onChooseCrate: (choice: CrateChoice) => Promise<void>;
  onLeaveGame: () => void;
}

export function CrateSelectScreen({
  view,
  busy,
  error,
  theme,
  onToggleTheme,
  onChooseCrate,
  onLeaveGame,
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
  const activePlayers = view.room.playerIds
    .map((id) => view.room.players[id])
    .filter((p) => !p.removed);
  const readyCount = activePlayers.filter((p) => p.finalized).length;

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 flex flex-col gap-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            Choose your starting crate
          </h1>
          <p className="text-[15px] text-[var(--muted)] mt-1">
            You are <strong className="text-[var(--ink)]">{company?.name}</strong> · Starts with $100,{' '}
            {company?.mines.map((m) => MATERIAL_META[m].name.toLowerCase()).join(' & ')} mines (3/day each),{' '}
            {MACHINE_BY_ID[company?.startingMachineCardId ?? 1].name}, and 2{' '}
            {company ? MATERIAL_META[company.startingProduct].name.toLowerCase() : ''}.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="scf-badge scf-badge-upgrade">
            {readyCount} of {activePlayers.length} ready
          </span>
          <button
            type="button"
            onClick={() => {
              playClick();
              onToggleTheme();
            }}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="w-8 h-8 rounded-full border border-[var(--rule)] flex items-center justify-center cursor-pointer transition hover:bg-[var(--subtle-bg)]"
            style={{ background: 'var(--card)', color: 'var(--ink)' }}
          >
            {theme === 'light' ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            )}
          </button>
          <SoundToggleButton />
          <button type="button" className="scf-btn scf-btn-sm" onClick={onLeaveGame}>
            Leave game
          </button>
        </div>
      </div>

      {error && (
        <div className="scf-panel p-3 border-dashed text-[14px] font-medium">{error}</div>
      )}

      {/* Secret crate options directly on the table */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b" style={{ borderColor: 'var(--rule)' }}>
          <h2 className="font-display text-xl font-bold">Pick one crate in secret</h2>
        </div>

        <div className="flex flex-wrap gap-6">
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

      {/* Preview 15-day events Gantt chart & 3-column public orders */}
      <section className="scf-zone scf-zone-event flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold" style={{ color: 'var(--ev-accent)' }}>
            15-day events timeline
          </h2>
        </div>
        <EventGantt
          round={1}
          currentEvent={null}
          upcomingEvents={view.room.upcomingEvents}
          pastEvents={[]}
        />
      </section>

      <section className="scf-zone scf-zone-order flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold" style={{ color: 'var(--ord-accent)' }}>
          Public orders
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {view.room.publicOrders.map((slot) => {
            if (slot.cardId === null) return null;
            const o = ORDER_BY_ID[slot.cardId];
            return (
              <OrderTicket
                key={slot.slot}
                order={o}
                variant={o.pile === 'big' ? 'big' : 'small'}
                slotLabel={slot.slot}
              />
            );
          })}
        </div>
      </section>
    </main>
  );
}
