'use client';

import React, { useState } from 'react';
import {
  EVENT_BY_ID,
  GAME_CONSTANTS,
  MATERIAL_META,
  type ActiveEvent,
} from '@/engine';
import { formatEventEffect } from '@/lib/formatters';
import { MaterialChip } from './BoardTickets';

interface EventGanttProps {
  round: number;
  currentEvent: ActiveEvent | null;
  upcomingEvents: ActiveEvent[];
  pastEvents?: ActiveEvent[];
}

interface GanttEntry {
  key: string;
  kind: 'quiet' | 'past' | 'now' | 'upcoming' | 'unknown';
  start: number;
  end: number;
  event?: ActiveEvent;
}

const TOTAL_DAYS = GAME_CONSTANTS.ROUNDS; // 15
const DAYS = Array.from({ length: TOTAL_DAYS }, (_, i) => i + 1);

function GanttEventIcon({ eventId }: { eventId: ActiveEvent['cardId'] }) {
  const props = {
    width: 15,
    height: 15,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'shrink-0',
  };

  if (eventId === 'power_cut' || eventId === 'cheap_power') {
    return (
      <svg {...props}>
        <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
      </svg>
    );
  }
  if (eventId === 'mine_strike' || eventId === 'rich_vein') {
    return (
      <svg {...props}>
        <path d="M14 4l6 6M6 20l9-9M10 4c4 0 8 3 10 8" />
      </svg>
    );
  }
  if (eventId === 'vendor_closed' || eventId === 'vendor_sale' || eventId === 'surplus_sale') {
    return (
      <svg {...props}>
        <path d="M4 9h16l-1.5 11h-13zM3 9l2-5h14l2 5" />
      </svg>
    );
  }
  if (eventId === 'open_contracts' || eventId === 'builders_week') {
    return (
      <svg {...props}>
        <rect x="4" y="5" width="16" height="14" rx="2" />
        <path d="M8 10h8M8 14h5" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <polygon points="12,3 15,9 21,10 16.5,14.5 17.5,21 12,18 6.5,21 7.5,14.5 3,10 9,9" />
    </svg>
  );
}

export function EventGantt({
  round,
  currentEvent,
  upcomingEvents,
  pastEvents = [],
}: EventGanttProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const entries: GanttEntry[] = [
    { key: 'quiet-1-2', kind: 'quiet', start: 1, end: 2 },
  ];

  let lastEnd = 2;

  for (const ev of pastEvents) {
    if (ev.startsRound > TOTAL_DAYS) continue;
    const start = Math.max(1, ev.startsRound);
    const end = Math.min(TOTAL_DAYS, ev.endsRound);
    entries.push({
      key: `past-${ev.cardId}-${ev.startsRound}`,
      kind: 'past',
      start,
      end,
      event: ev,
    });
    lastEnd = Math.max(lastEnd, end);
  }

  if (currentEvent && currentEvent.startsRound <= TOTAL_DAYS) {
    const start = Math.max(1, currentEvent.startsRound);
    const end = Math.min(TOTAL_DAYS, currentEvent.endsRound);
    entries.push({
      key: `now-${currentEvent.cardId}-${currentEvent.startsRound}`,
      kind: 'now',
      start,
      end,
      event: currentEvent,
    });
    lastEnd = Math.max(lastEnd, end);
  }

  for (const ev of upcomingEvents) {
    if (ev.startsRound > TOTAL_DAYS) continue;
    const start = Math.max(1, ev.startsRound);
    const end = Math.min(TOTAL_DAYS, ev.endsRound);
    entries.push({
      key: `up-${ev.cardId}-${ev.startsRound}`,
      kind: 'upcoming',
      start,
      end,
      event: ev,
    });
    lastEnd = Math.max(lastEnd, end);
  }

  if (lastEnd < TOTAL_DAYS) {
    entries.push({
      key: `unknown-${lastEnd + 1}`,
      kind: 'unknown',
      start: lastEnd + 1,
      end: TOTAL_DAYS,
    });
  }

  const activeEntry =
    entries.find((e) => e.key === selectedKey && e.event) ??
    entries.find((e) => e.kind === 'now' && e.event) ??
    entries.find((e) => e.kind === 'upcoming' && e.event) ??
    null;

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[820px] flex flex-col gap-2">
          {/* 15-day header */}
          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(${TOTAL_DAYS}, minmax(0, 1fr))` }}
          >
            {DAYS.map((d) => {
              const isToday = d === round;
              const isPast = d < round;
              return (
                <div
                  key={d}
                  className={`flex flex-col items-center justify-center rounded-md py-1 text-[13px] font-display font-bold transition ${
                    isToday
                      ? 'bg-[var(--ev-accent)] text-[#FFFDF7] dark:text-[#151515]'
                      : isPast
                      ? 'text-[var(--muted)] opacity-65'
                      : 'text-[var(--ev-accent)]'
                  }`}
                  style={
                    isToday
                      ? { background: 'var(--ev-accent)', color: 'var(--card)' }
                      : undefined
                  }
                >
                  <span>D{d}</span>
                </div>
              );
            })}
          </div>

          {/* Gantt lanes layered over 15-day column gridlines */}
          <div className="relative flex flex-col gap-2 py-1">
            {/* Vertical column guides + subtle current-day column highlight */}
            <div
              className="pointer-events-none absolute inset-0 grid gap-1"
              style={{ gridTemplateColumns: `repeat(${TOTAL_DAYS}, minmax(0, 1fr))` }}
              aria-hidden="true"
            >
              {DAYS.map((d) => {
                const isToday = d === round;
                return (
                  <div
                    key={d}
                    className="rounded-md"
                    style={{
                      background: isToday
                        ? 'color-mix(in srgb, var(--ev-accent) 13%, transparent)'
                        : 'color-mix(in srgb, var(--ev-border) 8%, transparent)',
                      borderLeft: isToday ? '1.5px dashed var(--ev-accent)' : undefined,
                      borderRight: isToday ? '1.5px dashed var(--ev-accent)' : undefined,
                    }}
                  />
                );
              })}
            </div>

            {entries.map((entry) => {
              const spanStyle = {
                gridColumn: `${entry.start} / ${entry.end + 1}`,
              };

              if (entry.kind === 'quiet') {
                return (
                  <div
                    key={entry.key}
                    className="relative z-10 grid gap-1"
                    style={{ gridTemplateColumns: `repeat(${TOTAL_DAYS}, minmax(0, 1fr))` }}
                  >
                    <div className="scf-gantt-bar-empty" style={spanStyle}>
                      No event
                    </div>
                  </div>
                );
              }

              if (entry.kind === 'unknown') {
                return (
                  <div
                    key={entry.key}
                    className="relative z-10 grid gap-1"
                    style={{ gridTemplateColumns: `repeat(${TOTAL_DAYS}, minmax(0, 1fr))` }}
                  >
                    <div className="scf-gantt-bar-empty" style={spanStyle}>
                      Later events · revealed as rounds advance (Days {entry.start}–{entry.end})
                    </div>
                  </div>
                );
              }

              const ev = entry.event!;
              const def = EVENT_BY_ID[ev.cardId];
              const isNow = entry.kind === 'now';
              const isPast = entry.kind === 'past';
              const isSelected = activeEntry?.key === entry.key;
              const roundsLeft = isNow ? Math.max(0, ev.endsRound - round + 1) : def.rounds;
              const fullRange = `Rd ${ev.startsRound}–${Math.min(TOTAL_DAYS, ev.endsRound)}`;
              const spanLabel = isNow
                ? `NOW · ${roundsLeft} left`
                : isPast
                ? `Ended · ${fullRange}`
                : `Starts Rd ${ev.startsRound} (${def.rounds}d)`;
              const effectText = formatEventEffect(ev);

              return (
                <div
                  key={entry.key}
                  className="relative z-10 grid gap-1"
                  style={{ gridTemplateColumns: `repeat(${TOTAL_DAYS}, minmax(0, 1fr))` }}
                >
                  <button
                    type="button"
                    style={spanStyle}
                    title={`${def.name} (${fullRange}): ${effectText}`}
                    onClick={() => setSelectedKey(entry.key)}
                    className={`scf-gantt-bar ${
                      isNow ? 'scf-gantt-bar-now' : isPast ? 'scf-gantt-bar-past' : ''
                    } ${isSelected ? 'scf-gantt-bar-selected' : ''}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 min-w-0">
                      <span className="inline-flex items-center gap-1.5 font-display font-bold text-[14px] leading-tight truncate">
                        <GanttEventIcon eventId={ev.cardId} />
                        <span className="truncate">{def.name}</span>
                      </span>
                      <span className="text-[13px] font-semibold opacity-90 whitespace-nowrap">
                        {spanLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[13px] leading-snug opacity-95">
                      <span className="truncate">{effectText}</span>
                      {ev.target && (
                        <span className="shrink-0">
                          <MaterialChip
                            materialId={ev.target}
                            label={MATERIAL_META[ev.target].name}
                            inverted={isNow}
                          />
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected / Active event full-text readout inside the chart */}
      {activeEntry?.event && (
        <div
          className="rounded-lg border px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[14px]"
          style={{
            background: 'var(--card)',
            borderColor: 'var(--ev-border)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className={activeEntry.kind === 'now' ? 'scf-badge scf-badge-event-solid' : 'scf-badge scf-badge-event'}>
              {activeEntry.kind === 'now'
                ? 'Active now'
                : activeEntry.kind === 'past'
                ? 'Completed'
                : `Starts Day ${activeEntry.event.startsRound}`}
            </span>
            <strong className="font-display">
              {EVENT_BY_ID[activeEntry.event.cardId].name}
            </strong>
            <span className="text-[var(--muted)]">
              (Days {activeEntry.start}–{activeEntry.end})
            </span>
            <span>— {formatEventEffect(activeEntry.event)}</span>
          </div>
          {activeEntry.event.target && (
            <MaterialChip materialId={activeEntry.event.target} />
          )}
        </div>
      )}
    </div>
  );
}
