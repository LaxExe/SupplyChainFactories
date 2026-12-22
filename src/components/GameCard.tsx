'use client';

import React, { useRef } from 'react';
import type { MaterialId } from '@/engine';
import { playCardPick } from '@/lib/soundEffects';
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
 * Exact 150 x 270 px physical tabletop card with 3D tilt, specular lighting sheen,
 * and 3D isometric object art. Controls MUST be placed underneath using CardWithControls.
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
  const cardRef = useRef<HTMLElement | null>(null);

  const classes = ['scf-card'];
  if (onClick && !disabled) classes.push('scf-card-interactive');
  if (picked) classes.push('scf-card-picked');
  if (disabled) classes.push('scf-card-disabled');

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (disabled) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 14;
    const rx = (0.5 - py) * 12;
    el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    el.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
  };

  const handleMouseLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--glare-x', '50%');
    el.style.setProperty('--glare-y', '20%');
  };

  const content = (
    <>
      <span className="scf-card-glare" aria-hidden="true" />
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
      <div className="scf-card-stage">
        <button
          ref={cardRef as React.RefObject<HTMLButtonElement>}
          type="button"
          className={classes.join(' ')}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onClick={
            disabled
              ? undefined
              : () => {
                  playCardPick();
                  onClick();
                }
          }
          disabled={disabled}
          title={title}
          aria-pressed={picked}
        >
          {content}
        </button>
      </div>
    );
  }

  return (
    <div className="scf-card-stage">
      <div
        ref={cardRef as React.RefObject<HTMLDivElement>}
        className={classes.join(' ')}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        title={title}
      >
        {content}
      </div>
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
