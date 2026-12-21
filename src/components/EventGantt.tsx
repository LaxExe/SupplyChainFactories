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

type EventTone = 'hazard' | 'boost' | 'shift';

function getEventTone(eventId: ActiveEvent['cardId']): EventTone {
  if (eventId === 'power_cut' || eventId === 'mine_strike' || eventId === 'vendor_closed') {
    return 'hazard';
  }
  if (eventId === 'big_projects' || eventId === 'open_contracts') {
    return 'shift';
  }
  return 'boost';
}

const TONE_META: Record<EventTone, { pillBg: string; border: string; accent: string }> = {
  hazard: { pillBg: 'var(--vnd-pill)', border: 'var(--vnd-border)', accent: 'var(--vnd-accent)' },
  boost: { pillBg: 'var(--upg-pill)', border: 'var(--upg-border)', accent: 'var(--upg-accent)' },
  shift: { pillBg: 'var(--ord-pill)', border: 'var(--ord-border)', accent: 'var(--ord-accent)' },
};

const TOTAL_DAYS = GAME_CONSTANTS.ROUNDS; // 15
const DAYS = Array.from({ length: TOTAL_DAYS }, (_, i) => i + 1);

function GanttEventIcon({ eventId }: { eventId: ActiveEvent['cardId'] }) {
  const props = {
    width: 14,
    height: 14,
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
      <div className="overflow-x-auto pb-0.5">
        <div className="min-w-[820px] flex flex-col gap-2">
          {/* Sleek 15-day ruler strip with active day indicator notch */}
          <div
            className="grid gap-1 rounded-xl border p-1"
            style={{
              gridTemplateColumns: `repeat(${TOTAL_DAYS}, minmax(0, 1fr))`,
              background: 'color-mix(in srgb, var(--card) 72%, transparent)',
              borderColor: 'color-mix(in srgb, var(--ev-border) 55%, transparent)',
            }}
          >
            {DAYS.map((d) => {
              const isToday = d === round;
              const isPast = d < round;
              return (
                <div
                  key={d}
                  className={`relative flex items-center justify-center rounded-lg py-1 text-[13px] font-display font-bold transition ${
                    isPast ? 'text-[var(--muted)] opacity-55' : ''
                  }`}
                  style={
                    isToday
                      ? { background: 'var(--ev-accent)', color: 'var(--card)' }
                      : isPast
                      ? { background: 'color-mix(in srgb, var(--ev-border) 12%, transparent)' }
                      : { color: 'var(--ev-accent)' }
                  }
                >
                  D{d}
                  {isToday && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-[7px] left-1/2 -translate-x-1/2 w-0 h-0"
                      style={{
                        borderLeft: '5px solid transparent',
                        borderRight: '5px solid transparent',
                        borderTop: '6px solid var(--ev-accent)',
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Single unified 15-column Gantt track (subtle bg tint only, no slicing borders) */}
          <div className="relative py-1">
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
                    className="rounded-lg"
                    style={{
                      background: isToday
                        ? 'color-mix(in srgb, var(--ev-accent) 16%, transparent)'
                        : 'color-mix(in srgb, var(--ev-border) 7%, transparent)',
                    }}
                  />
                );
              })}
            </div>

            <div
              className="relative z-10 grid gap-1 items-stretch"
              style={{ gridTemplateColumns: `repeat(${TOTAL_DAYS}, minmax(0, 1fr))` }}
            >
              {entries.map((entry) => {
                const spanStyle = {
                  gridColumn: `${entry.start} / ${entry.end + 1}`,
                  gridRow: 1,
                };

                if (entry.kind === 'quiet') {
                  return (
                    <div
                      key={entry.key}
                      className="scf-gantt-bar-empty min-h-[54px]"
                      style={spanStyle}
                    >
                      Calm · D{entry.start}–{entry.end}
                    </div>
                  );
                }

                if (entry.kind === 'unknown') {
                  return (
                    <div
                      key={entry.key}
                      className="scf-gantt-bar-empty min-h-[54px]"
                      style={spanStyle}
                      title={`Unrevealed events (Days ${entry.start}–${entry.end})`}
                    >
                      Unrevealed · D{entry.start}–{entry.end}
                    </div>
                  );
                }

                const ev = entry.event!;
                const def = EVENT_BY_ID[ev.cardId];
                const tone = getEventTone(ev.cardId);
                const isNow = entry.kind === 'now';
                const isPast = entry.kind === 'past';
                const isSelected = activeEntry?.key === entry.key;
                const totalLen = Math.max(1, entry.end - entry.start + 1);
                const elapsed = Math.min(totalLen, Math.max(1, round - entry.start + 1));
                const progressPct = Math.round((elapsed / totalLen) * 100);
                const roundsLeft = isNow ? Math.max(0, ev.endsRound - round + 1) : def.rounds;
                const subLabel = isNow
                  ? `LIVE · ${roundsLeft}d left`
                  : isPast
                  ? `Ended D${entry.start}–${entry.end}`
                  : `D${entry.start}–${entry.end}`;
                const effectText = formatEventEffect(ev);

                return (
                  <button
                    key={entry.key}
                    type="button"
                    style={spanStyle}
                    title={`${def.name} (D${entry.start}–${entry.end}): ${effectText}`}
                    onClick={() => setSelectedKey(entry.key)}
                    className={`scf-gantt-bar min-h-[54px] scf-gantt-tone-${tone} ${
                      isNow ? 'scf-gantt-bar-now' : isPast ? 'scf-gantt-bar-past' : ''
                    } ${isSelected ? 'scf-gantt-bar-selected' : ''}`}
                  >
                    <div className="flex items-center gap-1.5 font-display font-bold text-[13.5px] leading-tight min-w-0">
                      <GanttEventIcon eventId={ev.cardId} />
                      <span className="truncate">{def.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[12.5px] opacity-90 whitespace-nowrap overflow-hidden">
                      <span className="truncate">{subLabel}</span>
                      {ev.target && (
                        <span className="inline-flex items-center gap-1 shrink-0 font-semibold">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-current inline-block"
                            style={{ background: MATERIAL_META[ev.target].color }}
                          />
                          <span>{MATERIAL_META[ev.target].name}</span>
                        </span>
                      )}
                    </div>
                    {isNow && (
                      <div className="scf-gantt-progress" aria-hidden="true">
                        <div
                          className="scf-gantt-progress-fill"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Event Spotlight readout card */}
      {activeEntry?.event && (() => {
        const ev = activeEntry.event;
        const tone = getEventTone(ev.cardId);
        const toneMeta = TONE_META[tone];
        const statusText =
          activeEntry.kind === 'now'
            ? 'Active now'
            : activeEntry.kind === 'past'
            ? 'Ended'
            : `Starts Day ${ev.startsRound}`;

        return (
          <div
            className="rounded-xl border-[1.5px] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-[13.5px]"
            style={{
              background: 'var(--card)',
              borderColor: activeEntry.kind === 'past' ? 'var(--rule)' : toneMeta.border,
              boxShadow:
                activeEntry.kind === 'past'
                  ? undefined
                  : `2px 2px 0 color-mix(in srgb, ${toneMeta.border} 55%, transparent)`,
            }}
          >
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                style={{
                  background: activeEntry.kind === 'past' ? 'var(--subtle-bg)' : toneMeta.pillBg,
                  color: activeEntry.kind === 'past' ? 'var(--muted)' : toneMeta.accent,
                }}
              >
                <GanttEventIcon eventId={ev.cardId} />
              </span>
              <span
                className="rounded-full border px-2.5 py-0.5 text-[12px] font-bold shrink-0"
                style={{
                  background: activeEntry.kind === 'now' ? toneMeta.accent : toneMeta.pillBg,
                  borderColor: activeEntry.kind === 'past' ? 'var(--rule)' : toneMeta.border,
                  color:
                    activeEntry.kind === 'now'
                      ? 'var(--card)'
                      : activeEntry.kind === 'past'
                      ? 'var(--muted)'
                      : toneMeta.accent,
                }}
              >
                {statusText}
              </span>
              <strong className="font-display text-[15px]">
                {EVENT_BY_ID[ev.cardId].name}
              </strong>
              <span className="text-[var(--muted)] text-[13px]">
                Days {activeEntry.start}–{activeEntry.end}
              </span>
              <span className="leading-snug">— {formatEventEffect(ev)}</span>
            </div>
            {ev.target && <MaterialChip materialId={ev.target} />}
          </div>
        );
      })()}
    </div>
  );
}
