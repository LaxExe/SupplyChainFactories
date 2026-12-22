'use client';

import React, { useRef } from 'react';
import { MATERIAL_META, type MaterialId } from '@/engine';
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
  accentColor?: string;
}

function getCardAccent(art: ArtKind, markKind: DeckMarkKind, materialId?: MaterialId): string {
  if (materialId) return MATERIAL_META[materialId].color;
  switch (art) {
    case 'iron_ore':
      return '#64748B';
    case 'coal':
      return '#3F3F46';
    case 'bauxite':
      return '#C25934';
    case 'copper_ore':
      return '#C86428';
    case 'furnace':
      return '#C85A32';
    case 'smelter':
      return '#5E7C99';
    case 'foundry':
      return '#C48A2C';
    case 'motor':
      return '#3F72AF';
    case 'cable':
      return '#D26932';
    case 'alloy':
      return '#7E57C2';
    case 'mine':
    case 'event_mine':
      return '#9B6B43';
    case 'overdrive':
      return '#D98A1A';
    case 'upgrade_machine':
    case 'upgrade_factory':
      return '#3D8B63';
    case 'deed':
      return '#B9382C';
    case 'order':
      return '#387699';
    case 'order_big':
      return '#2C5978';
    case 'crate':
      return '#B57B3F';
    case 'loan':
      return '#C68B22';
    default:
      if (markKind === 'contract') return '#7E62A8';
      if (markKind === 'order') return '#387699';
      if (markKind === 'upgrade') return '#3D8B63';
      if (markKind === 'deed') return '#B9382C';
      return '#7A7468';
  }
}

/**
 * Compact 150 x 228 px physical tabletop card with 3D tilt, specular glare,
 * per-card color-tinted diorama art box, and 3D isometric object art.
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
  accentColor,
}: GameCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const resolvedAccent = accentColor ?? getCardAccent(art, markKind, materialId);

  const classes = ['scf-card'];
  if (onClick && !disabled) classes.push('scf-card-interactive');
  if (picked) classes.push('scf-card-picked');
  if (disabled) classes.push('scf-card-disabled');

  const cardStyle = {
    '--card-accent': resolvedAccent,
  } as React.CSSProperties;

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
      <span className="scf-card-accent-strip" aria-hidden="true" />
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
          style={cardStyle}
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
        style={cardStyle}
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
