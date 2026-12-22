'use client';

import React from 'react';
import {
  ALL_MATERIALS,
  EVENT_BY_ID,
  MATERIAL_META,
  type ActiveEvent,
  type MaterialBag,
  type MaterialId,
  type OrderCard,
} from '@/engine';
import { formatEventEffect } from '@/lib/formatters';
import { CornerMark } from './CornerMark';
import { CardWithControls, GameCard } from './GameCard';

export function MaterialChip({
  materialId,
  label,
  haveQty,
  needQty,
  inverted = false,
}: {
  materialId: MaterialId;
  label?: string;
  haveQty?: number;
  needQty?: number;
  inverted?: boolean;
}) {
  const meta = MATERIAL_META[materialId];
  const short = haveQty !== undefined && needQty !== undefined && haveQty < needQty;

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-medium border"
      style={
        inverted
          ? {
              borderColor: 'currentColor',
              background: 'rgba(255,255,255,0.14)',
            }
          : short
          ? {
              borderColor: 'var(--rule)',
              borderStyle: 'dashed',
              background: 'transparent',
              color: 'var(--muted)',
            }
          : {
              borderColor: 'var(--rule)',
              background: 'var(--table)',
              color: 'var(--ink)',
            }
      }
    >
      <CornerMark kind="material" materialId={materialId} size={13} />
      <span>{label ?? meta.name}</span>
    </span>
  );
}

function EventIcon({ eventId }: { eventId: ActiveEvent['cardId'] }) {
  const props = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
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

export function EventTicket({
  event,
  status,
  round,
}: {
  event: ActiveEvent;
  status: 'now' | 'next' | 'later';
  round?: number;
}) {
  const def = EVENT_BY_ID[event.cardId];
  const isNow = status === 'now';
  const roundsLeft = isNow && round ? event.endsRound - round + 1 : def.rounds;

  return (
    <div className={`scf-ticket scf-ticket-event ${isNow ? 'scf-ticket-event-now' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
            style={{ background: 'var(--ev-pill)', color: 'var(--ev-accent)' }}
          >
            <EventIcon eventId={event.cardId} />
          </span>
          <span className="font-display font-bold text-[16px] leading-tight">
            {def.name}
          </span>
        </div>
        <span className={isNow ? 'scf-badge scf-badge-event-solid' : 'scf-badge scf-badge-event'}>
          {isNow
            ? `NOW · ${roundsLeft} ${roundsLeft === 1 ? 'rd' : 'rds'} left`
            : `Rd ${event.startsRound} · ${def.rounds} rds`}
        </span>
      </div>

      <p className="text-[14px] leading-snug m-0">{formatEventEffect(event)}</p>

      {event.target && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-[13px] font-medium" style={{ color: 'var(--ev-accent)' }}>
            Target:
          </span>
          <MaterialChip materialId={event.target} />
        </div>
      )}
    </div>
  );
}

export function EmptyEventTicket({ label }: { label: string }) {
  return (
    <div
      className="rounded-[10px] border-[1.5px] border-dashed px-4 py-3.5 text-[14px] font-medium"
      style={{ borderColor: 'var(--ev-border)', color: 'var(--ev-accent)' }}
    >
      {label}
    </div>
  );
}

export function OrderTicket({
  order,
  variant,
  slotLabel,
  stock,
  rushBonus = 0,
  picked = false,
  canFill = true,
  disabled = false,
  onClick,
  actionLabel,
}: {
  order: OrderCard;
  variant: 'small' | 'big' | 'private';
  slotLabel?: string;
  stock?: MaterialBag;
  rushBonus?: number;
  picked?: boolean;
  canFill?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  actionLabel?: string;
}) {
  const displayPoints =
    variant === 'private'
      ? Math.max(0, order.points - 1)
      : order.points + rushBonus;
  const ptsWord = displayPoints === 1 ? 'pt' : 'pts';
  const tagText =
    variant === 'private'
      ? 'Private'
      : variant === 'big'
      ? slotLabel ? `Slot ${slotLabel} · Big` : 'Big order'
      : slotLabel ? `Slot ${slotLabel} · Small` : 'Small order';

  const classes = ['scf-ticket', 'scf-ticket-order'];
  if (onClick && !disabled) classes.push('scf-ticket-interactive');
  if (picked) classes.push('scf-ticket-picked');
  if (disabled && !picked) classes.push('scf-ticket-disabled');

  const content = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={
              picked
                ? 'inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-semibold border border-current'
                : variant === 'big'
                ? 'scf-badge scf-badge-order-solid !py-0.5'
                : 'scf-badge scf-badge-order !py-0.5'
            }
          >
            {tagText}
          </span>
          <span className="font-display font-bold text-[16px] leading-tight">
            {order.name}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-display font-bold text-[15px]">${order.pays}</span>
          <span
            className={
              picked
                ? 'inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-bold border border-current'
                : 'scf-badge scf-badge-order !py-0.5 font-display'
            }
          >
            {displayPoints} {ptsWord}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {ALL_MATERIALS.map((mat) => {
            const need = order.needs[mat];
            if (!need) return null;
            return (
              <MaterialChip
                key={mat}
                materialId={mat}
                label={`${need} ${MATERIAL_META[mat].name.toLowerCase()}`}
                haveQty={stock ? stock[mat] : undefined}
                needQty={need}
                inverted={picked}
              />
            );
          })}
        </div>

        {actionLabel && (
          <span
            className="text-[13px] font-semibold shrink-0"
            style={
              picked
                ? undefined
                : { color: canFill ? 'var(--ord-accent)' : 'var(--muted)' }
            }
          >
            {actionLabel}
          </span>
        )}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={classes.join(' ')}
        onClick={disabled ? undefined : onClick}
        disabled={disabled && !picked}
        aria-pressed={picked}
      >
        {content}
      </button>
    );
  }

  return <div className={classes.join(' ')}>{content}</div>;
}

/**
 * Portrait 3D Order Card matching the exact 150 x 228 px size and style of all other game cards.
 */
export function OrderGameCard({
  order,
  variant,
  slotLabel,
  stock,
  rushBonus = 0,
  picked = false,
  canFill = true,
  disabled = false,
  onClick,
  actionLabel,
}: {
  order: OrderCard;
  variant: 'small' | 'big' | 'private';
  slotLabel?: string;
  stock?: MaterialBag;
  rushBonus?: number;
  picked?: boolean;
  canFill?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  actionLabel?: string;
}) {
  const displayPoints =
    variant === 'private'
      ? Math.max(0, order.points - 1)
      : order.points + rushBonus;
  const ptsWord = displayPoints === 1 ? 'pt' : 'pts';
  const topLeft =
    variant === 'private'
      ? 'Private'
      : variant === 'big'
      ? slotLabel ? `Slot ${slotLabel} · Big` : 'Big order'
      : slotLabel ? `Slot ${slotLabel} · Small` : 'Small order';

  const needsParts = ALL_MATERIALS.filter((mat) => (order.needs[mat] ?? 0) > 0).map(
    (mat) => `${order.needs[mat]} ${MATERIAL_META[mat].name.toLowerCase()}`
  );
  const missingCount = stock
    ? ALL_MATERIALS.filter((mat) => (order.needs[mat] ?? 0) > (stock[mat] ?? 0)).length
    : 0;
  const ruleText = needsParts.join(' + ');

  const card = (
    <GameCard
      topLeft={topLeft}
      markKind="order"
      markFilled={variant === 'big'}
      art={variant === 'big' ? 'order_big' : 'order'}
      accentColor={variant === 'big' ? '#2563EB' : variant === 'private' ? '#7E62A8' : '#2E7D9B'}
      name={order.name}
      rule={ruleText}
      footerLeft={`$${order.pays}`}
      footerRight={`${displayPoints} ${ptsWord}`}
      picked={picked}
      disabled={disabled && !picked}
      onClick={onClick}
      title={
        missingCount > 0
          ? `Needs ${ruleText} (missing ${missingCount} item${missingCount > 1 ? 's' : ''})`
          : `Needs ${ruleText}`
      }
    />
  );

  if (!onClick && !actionLabel) {
    return card;
  }

  return (
    <CardWithControls
      card={card}
      controls={
        onClick ? (
          <button
            type="button"
            className={`scf-btn scf-btn-sm w-full ${picked ? 'scf-btn-active' : canFill ? 'scf-btn-primary' : ''}`}
            disabled={disabled && !picked}
            onClick={onClick}
          >
            {actionLabel ?? (picked ? 'Picked · Undo' : canFill ? 'Pick order' : 'Need goods')}
          </button>
        ) : actionLabel ? (
          <span className="text-[12.5px] font-semibold text-[var(--muted)]">{actionLabel}</span>
        ) : null
      }
    />
  );
}
