import React from 'react';
import { MATERIAL_META, type MaterialId } from '@/engine';

export type DeckMarkKind =
  | 'order'
  | 'machine'
  | 'upgrade'
  | 'event'
  | 'contract'
  | 'deed'
  | 'material';

interface CornerMarkProps {
  kind: DeckMarkKind;
  filled?: boolean;
  materialId?: MaterialId;
  size?: number;
}

export function CornerMark({
  kind,
  filled = false,
  materialId,
  size = 15,
}: CornerMarkProps) {
  if (kind === 'material' && materialId) {
    const meta = MATERIAL_META[materialId];
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 18 18"
        aria-label={meta.name}
        className="shrink-0"
      >
        {meta.markShape === 'circle' && (
          <circle
            cx="9"
            cy="9"
            r="6.5"
            fill={meta.color}
            stroke="currentColor"
            strokeWidth="1.5"
          />
        )}
        {meta.markShape === 'square' && (
          <rect
            x="2.5"
            y="2.5"
            width="13"
            height="13"
            rx="1.5"
            fill={meta.color}
            stroke="currentColor"
            strokeWidth="1.5"
          />
        )}
        {meta.markShape === 'diamond' && (
          <polygon
            points="9,1.5 16.5,9 9,16.5 1.5,9"
            fill={meta.color}
            stroke="currentColor"
            strokeWidth="1.5"
          />
        )}
      </svg>
    );
  }

  const fill = filled ? 'currentColor' : 'none';

  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true" className="shrink-0">
      {kind === 'order' && (
        <circle cx="9" cy="9" r="6" fill={fill} stroke="currentColor" strokeWidth="1.7" />
      )}
      {kind === 'machine' && (
        <rect x="3" y="3" width="12" height="12" rx="1.5" fill={fill} stroke="currentColor" strokeWidth="1.7" />
      )}
      {kind === 'upgrade' && (
        <polygon points="9,2.5 16,15 2,15" fill={fill} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      )}
      {kind === 'event' && (
        <polygon points="9,2 16,9 9,16 2,9" fill={fill} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      )}
      {kind === 'contract' && (
        <polygon
          points="9,1.8 15.5,5.4 15.5,12.6 9,16.2 2.5,12.6 2.5,5.4"
          fill={fill}
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      )}
      {kind === 'deed' && (
        <g stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill={fill}>
          <path d="M4 2.5h7l3 3V15.5H4z" />
          <path d="M11 2.5V5.5H14" fill="none" />
        </g>
      )}
    </svg>
  );
}
