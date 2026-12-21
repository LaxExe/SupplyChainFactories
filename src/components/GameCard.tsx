'use client';

import React from 'react';
import type { MaterialId } from '@/engine';
import { CardArt, type ArtKind } from './CardArt';
import { CornerMark, type DeckMarkKind } from './CornerMark';

export interface GameCardProps {
  topLeft: string;
  markKind: DeckMarkKind;
  markFilled?: boolean;
  materialId?: MaterialId;
  art: ArtKind;
  name: string;
  rule: string;
  footerLeft: string;
  footerRight: string;
  picked?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  title?: string;
}

/**
 * Exact 150 x 270 px portrait card with the 5 parts from card-and-screen-design.md.
 * Controls MUST be placed underneath using CardWithControls, never inside the card.
 */
export function GameCard({
  topLeft,
  markKind,
  markFilled = false,
  materialId,
  art,
  name,
  rule,
  footerLeft,
  footerRight,
  picked = false,
  disabled = false,
  onClick,
  title,
}: GameCardProps) {
  const classes = ['scf-card'];
  if (onClick && !disabled) classes.push('scf-card-interactive');
  if (picked) classes.push('scf-card-picked');
  if (disabled) classes.push('scf-card-disabled');

  const content = (
    <>
      <div className="scf-card-top">
        <span className="truncate">{topLeft}</span>
        <CornerMark kind={markKind} filled={markFilled} materialId={materialId} />
      </div>
      <div className="scf-card-art-box">
        <CardArt kind={art} />
      </div>
      <div className="scf-card-name">{name}</div>
      <div className="scf-card-rule">{rule}</div>
      <div className="scf-card-divider" />
      <div className="scf-card-footer">
        <span className="scf-card-muted truncate">{footerLeft}</span>
        <span className="font-display font-bold shrink-0">{footerRight}</span>
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={classes.join(' ')}
        onClick={disabled ? undefined : onClick}
        disabled={disabled}
        title={title}
        aria-pressed={picked}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={classes.join(' ')} title={title}>
      {content}
    </div>
  );
}

export function EmptyCardSlot({ label = 'Empty slot' }: { label?: string }) {
  return <div className="scf-card-empty">{label}</div>;
}

export function CardWithControls({
  card,
  controls,
}: {
  card: React.ReactNode;
  controls?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 w-[150px] shrink-0">
      {card}
      {controls && <div className="w-full flex flex-col gap-1.5 items-center">{controls}</div>}
    </div>
  );
}
