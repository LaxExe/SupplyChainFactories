import React from 'react';

export type ArtKind =
  | 'order'
  | 'order_big'
  | 'furnace'
  | 'smelter'
  | 'foundry'
  | 'motor'
  | 'cable'
  | 'alloy'
  | 'mine'
  | 'upgrade_machine'
  | 'upgrade_factory'
  | 'overdrive'
  | 'event_power'
  | 'event_mine'
  | 'event_vendor'
  | 'event_orders'
  | 'event_contract'
  | 'material_raw'
  | 'material_product'
  | 'material_advanced'
  | 'supply'
  | 'swap'
  | 'loan'
  | 'iou'
  | 'deed'
  | 'crate';

/**
 * Super simple 2px round-stroke ink line drawings.
 * No fills, no shading, no colour — automatically inverts on hover/picked.
 */
export function CardArt({ kind }: { kind: ArtKind }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  return (
    <svg width="64" height="56" viewBox="0 0 64 56" aria-hidden="true">
      {(kind === 'furnace' || kind === 'smelter') && (
        <g {...common}>
          <path d="M14 46V26l14-10 14 10v20z" />
          <path d="M36 22V10h6v16" />
          <path d="M24 46V35h8v11" />
        </g>
      )}
      {kind === 'foundry' && (
        <g {...common}>
          <path d="M14 20h28l-4 22H18z" />
          <path d="M42 26h8v-6" />
          <path d="M22 46h20" />
          <path d="M24 14v-4M32 14v-4" />
        </g>
      )}
      {kind === 'motor' && (
        <g {...common}>
          <circle cx="32" cy="28" r="11" />
          <circle cx="32" cy="28" r="4" />
          <path d="M32 12v5M32 39v5M16 28h5M43 28h5M21 17l3.5 3.5M39.5 35.5L43 39M43 17l-3.5 3.5M24.5 35.5L21 39" />
        </g>
      )}
      {kind === 'cable' && (
        <g {...common}>
          <path d="M10 38c8-18 16 18 24 0s16 0 20-16" />
          <circle cx="10" cy="38" r="3" />
          <circle cx="54" cy="22" r="3" />
        </g>
      )}
      {kind === 'alloy' && (
        <g {...common}>
          <polygon points="32,8 50,18 50,38 32,48 14,38 14,18" />
          <path d="M32 8v40M14 18l36 20M50 18L14 38" />
        </g>
      )}
      {(kind === 'mine' || kind === 'event_mine') && (
        <g {...common}>
          <path d="M18 44L42 20" />
          <path d="M28 12c10 0 18 8 20 18" />
          <path d="M36 14l6 6" />
        </g>
      )}
      {kind === 'order' && (
        <g {...common}>
          <rect x="18" y="10" width="28" height="36" rx="3" />
          <path d="M24 20h16M24 28h16M24 36h10" />
        </g>
      )}
      {kind === 'order_big' && (
        <g {...common}>
          <path d="M10 40h44" />
          <path d="M16 40V24h8v16M40 40V24h8v16" />
          <path d="M20 24c4-12 20-12 24 0" />
        </g>
      )}
      {kind === 'overdrive' && (
        <g {...common}>
          <path d="M36 8L18 30h14l-4 18 18-22H32z" />
        </g>
      )}
      {kind === 'upgrade_machine' && (
        <g {...common}>
          <path d="M20 40l18-18" />
          <circle cx="42" cy="18" r="7" />
          <path d="M16 38l-4 8 8-4" />
        </g>
      )}
      {kind === 'upgrade_factory' && (
        <g {...common}>
          <path d="M12 44V26l12 8V26l12 8V14h16v30z" />
          <path d="M22 44v-6h6v6" />
        </g>
      )}
      {kind === 'event_power' && (
        <g {...common}>
          <path d="M36 6L16 30h14l-4 20 22-26H32z" />
        </g>
      )}
      {kind === 'event_vendor' && (
        <g {...common}>
          <path d="M14 22h36l-3 22H17z" />
          <path d="M12 22l4-10h32l4 10" />
          <path d="M26 32h12" />
        </g>
      )}
      {kind === 'event_orders' && (
        <g {...common}>
          <polygon points="32,8 39,22 54,24 43,34 46,48 32,41 18,48 21,34 10,24 25,22" />
        </g>
      )}
      {kind === 'event_contract' && (
        <g {...common}>
          <rect x="14" y="14" width="36" height="28" rx="3" />
          <path d="M22 24h20M22 32h12" />
        </g>
      )}
      {kind === 'material_raw' && (
        <g {...common}>
          <polygon points="20,40 16,24 28,14 44,16 48,32 36,44" />
        </g>
      )}
      {kind === 'material_product' && (
        <g {...common}>
          <polygon points="14,34 24,20 48,20 40,34" />
          <path d="M14 34v8h26l8-14v-8" />
        </g>
      )}
      {kind === 'material_advanced' && (
        <g {...common}>
          <polygon points="32,10 50,28 32,46 14,28" />
          <polygon points="32,20 40,28 32,36 24,28" />
        </g>
      )}
      {kind === 'supply' && (
        <g {...common}>
          <path d="M12 22h28" />
          <path d="M33 15l7 7-7 7" />
          <path d="M52 36H24" />
          <path d="M31 29l-7 7 7 7" />
        </g>
      )}
      {kind === 'swap' && (
        <g {...common}>
          <path d="M14 20h34M41 13l7 7-7 7" />
          <path d="M50 38H16M23 31l-7 7 7 7" />
        </g>
      )}
      {kind === 'loan' && (
        <g {...common}>
          <circle cx="32" cy="28" r="17" />
          <path d="M32 17v22M26 23c0-3 3-4 6-4s6 1 6 4-3 4-6 5-6 2-6 5 3 4 6 4 6-1 6-4" />
        </g>
      )}
      {kind === 'iou' && (
        <g {...common}>
          <path d="M18 12h22l8 8v26H18z" />
          <path d="M40 12v8h8" />
          <path d="M24 28h16M24 36h10" />
        </g>
      )}
      {kind === 'deed' && (
        <g {...common}>
          <path d="M18 10h22l8 8v28H18z" />
          <path d="M40 10v8h8" />
          <circle cx="32" cy="30" r="6" />
          <path d="M29 35l-2 7 5-3 5 3-2-7" />
        </g>
      )}
      {kind === 'crate' && (
        <g {...common}>
          <rect x="14" y="16" width="36" height="28" rx="2" />
          <path d="M14 26h36M32 16v28" />
        </g>
      )}
    </svg>
  );
}
