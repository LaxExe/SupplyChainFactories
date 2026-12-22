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

/**
 * Tactile 3D-shaded tabletop resource tokens (faceted gems, beveled ingots, glossy ore nuggets)
 * and deck corner stamps.
 */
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
          <g>
            {/* 3D glossy ore sphere */}
            <circle cx="9.4" cy="9.7" r="6.3" fill="rgba(0,0,0,0.22)" />
            <circle
              cx="9"
              cy="8.8"
              r="6.2"
              fill={meta.color}
              stroke="#1A1917"
              strokeWidth="1.4"
            />
            <ellipse cx="7.1" cy="6.6" rx="2.3" ry="1.5" fill="rgba(255,255,255,0.48)" transform="rotate(-25 7.1 6.6)" />
          </g>
        )}
        {meta.markShape === 'square' && (
          <g>
            {/* 3D beveled metallic ingot block */}
            <rect x="2.8" y="3.4" width="12.8" height="12.6" rx="2.2" fill="rgba(0,0,0,0.24)" />
            <rect
              x="2.3"
              y="2.3"
              width="12.8"
              height="12.6"
              rx="2"
              fill={meta.color}
              stroke="#1A1917"
              strokeWidth="1.4"
            />
            <path d="M3.6 3.8 H13.8 L12.2 5.6 H5.2 Z" fill="rgba(255,255,255,0.42)" />
            <path d="M13.8 3.8 V13.6 L12.2 12.1 V5.6 Z" fill="rgba(0,0,0,0.22)" />
          </g>
        )}
        {meta.markShape === 'diamond' && (
          <g>
            {/* 3D faceted crystal gem */}
            <polygon points="9.3,2.1 16.5,9.3 9.3,16.7 2.1,9.3" fill="rgba(0,0,0,0.22)" />
            <polygon
              points="9,1.5 16.2,8.8 9,16.2 1.8,8.8"
              fill={meta.color}
              stroke="#1A1917"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <polygon points="9,2.4 13.5,8.8 9,8.8" fill="rgba(255,255,255,0.42)" />
            <polygon points="9,8.8 15.2,8.8 9,15.2" fill="rgba(0,0,0,0.22)" />
          </g>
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
        <rect x="3" y="3" width="12" height="12" rx="1.8" fill={fill} stroke="currentColor" strokeWidth="1.7" />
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
