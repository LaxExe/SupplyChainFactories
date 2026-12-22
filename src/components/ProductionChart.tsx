'use client';

import React, { useMemo, useState } from 'react';
import {
  GAME_CONSTANTS,
  MACHINE_CARDS,
  MATERIAL_META,
  describeMachineRecipe,
  type AnonymizedContractView,
  type AnonymousPostView,
  type CardRowSlot,
  type MaterialId,
  type OwnedMachine,
  type RawBag,
  type RawMaterial,
} from '@/engine';
import { MaterialChip } from './BoardTickets';

interface ProductionChartProps {
  myMachines?: OwnedMachine[];
  marketRow?: CardRowSlot[];
  hasPurchasingOffice?: boolean;
  effectiveMines?: RawBag;
  vendorRawPrice?: number;
  vendorClosed?: boolean;
  vendorRemaining?: number;
  myContracts?: AnonymizedContractView[];
  marketPosts?: AnonymousPostView[];
}

interface FlowNode {
  id: MaterialId;
  x: number;
  y: number;
  w: number;
  h: number;
  tier: 'raw' | 'product' | 'advanced';
  lines?: string[];
}

interface FlowEdge {
  from: MaterialId;
  to: MaterialId;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx1: number;
  cx2: number;
  badge?: string;
}

const RAW_NODES: FlowNode[] = [
  { id: 'iron_ore', x: 28, y: 52, w: 174, h: 52, tier: 'raw' },
  { id: 'coal', x: 28, y: 118, w: 174, h: 52, tier: 'raw' },
  { id: 'copper_ore', x: 28, y: 184, w: 174, h: 52, tier: 'raw' },
  { id: 'bauxite', x: 28, y: 250, w: 174, h: 52, tier: 'raw' },
];

const PRODUCT_NODES: FlowNode[] = [
  { id: 'steel', x: 374, y: 52, w: 212, h: 52, tier: 'product', lines: ['1 iron + 1 coal'] },
  { id: 'motor_parts', x: 374, y: 118, w: 212, h: 52, tier: 'product', lines: ['1 iron + 1 copper'] },
  { id: 'aluminum', x: 374, y: 184, w: 212, h: 52, tier: 'product', lines: ['1 bauxite + 1 coal'] },
  { id: 'bronze', x: 374, y: 250, w: 212, h: 52, tier: 'product', lines: ['1 bauxite + 1 copper'] },
];

const ADVANCED_NODES: FlowNode[] = [
  {
    id: 'cable',
    x: 754,
    y: 68,
    w: 178,
    h: 86,
    tier: 'advanced',
    lines: ['Steel + 2 copper', 'Motor + 2 coal', 'or 3× product → 2'],
  },
  {
    id: 'alloy',
    x: 754,
    y: 200,
    w: 178,
    h: 86,
    tier: 'advanced',
    lines: ['Alum. + 2 copper', 'Bronze + 2 coal', 'or 3× product → 2'],
  },
];

const ALL_NODES: FlowNode[] = [...RAW_NODES, ...PRODUCT_NODES, ...ADVANCED_NODES];
const NODE_MAP: Record<MaterialId, FlowNode> = Object.fromEntries(
  ALL_NODES.map((n) => [n.id, n])
) as Record<MaterialId, FlowNode>;

function makeEdge(
  from: MaterialId,
  to: MaterialId,
  y1Offset = 0,
  y2Offset = 0,
  badge?: string
): FlowEdge {
  const a = NODE_MAP[from];
  const b = NODE_MAP[to];
  const x1 = a.x + a.w;
  const y1 = a.y + a.h / 2 + y1Offset;
  const x2 = b.x - 1;
  const y2 = b.y + b.h / 2 + y2Offset;
  const dx = (x2 - x1) * 0.46;
  return {
    from,
    to,
    x1,
    y1,
    x2,
    y2,
    cx1: x1 + dx,
    cx2: x2 - dx,
    badge,
  };
}

const EDGES: FlowEdge[] = [
  // Raw -> Products (staggered entry offsets so incoming arrows never collide)
  makeEdge('iron_ore', 'steel', -6, -7),
  makeEdge('iron_ore', 'motor_parts', 6, -7),
  makeEdge('coal', 'steel', -6, 7),
  makeEdge('coal', 'aluminum', 6, -7),
  makeEdge('copper_ore', 'motor_parts', -6, 7),
  makeEdge('copper_ore', 'bronze', 6, -7),
  makeEdge('bauxite', 'aluminum', -6, 7),
  makeEdge('bauxite', 'bronze', 6, 7),

  // Products -> Advanced (zero crossings)
  makeEdge('steel', 'cable', 0, -15, '+2 copper'),
  makeEdge('motor_parts', 'cable', 0, 15, '+2 coal'),
  makeEdge('aluminum', 'alloy', 0, -15, '+2 copper'),
  makeEdge('bronze', 'alloy', 0, 15, '+2 coal'),
];

function getEdgeColor(from: MaterialId): string {
  if (from === 'coal') return 'var(--ink)';
  if (from === 'aluminum') return '#6D7882';
  return MATERIAL_META[from].color;
}

function getBezierMidpoint(e: FlowEdge): { x: number; y: number } {
  const t = 0.5;
  const mt = 1 - t;
  const x =
    mt * mt * mt * e.x1 +
    3 * mt * mt * t * e.cx1 +
    3 * mt * t * t * e.cx2 +
    t * t * t * e.x2;
  const y =
    mt * mt * mt * e.y1 +
    3 * mt * mt * t * e.y1 +
    3 * mt * t * t * e.y2 +
    t * t * t * e.y2;
  return { x, y };
}

function NodeShape({
  id,
  cx,
  cy,
}: {
  id: MaterialId;
  cx: number;
  cy: number;
}) {
  const meta = MATERIAL_META[id];
  if (meta.markShape === 'circle') {
    return (
      <circle
        cx={cx}
        cy={cy}
        r={7}
        fill={meta.color}
        stroke="var(--ink)"
        strokeWidth={1.5}
      />
    );
  }
  if (meta.markShape === 'square') {
    return (
      <rect
        x={cx - 6.5}
        y={cy - 6.5}
        width={13}
        height={13}
        rx={2}
        fill={meta.color}
        stroke="var(--ink)"
        strokeWidth={1.5}
      />
    );
  }
  return (
    <polygon
      points={`${cx},${cy - 8} ${cx + 8},${cy} ${cx},${cy + 8} ${cx - 8},${cy}`}
      fill={meta.color}
      stroke="var(--ink)"
      strokeWidth={1.5}
    />
  );
}

export function ProductionChart({
  myMachines = [],
  marketRow = [],
  hasPurchasingOffice = false,
  effectiveMines,
  vendorRawPrice = GAME_CONSTANTS.VENDOR_RAW_PRICE,
  vendorClosed = false,
  vendorRemaining = GAME_CONSTANTS.VENDOR_RAW_LIMIT,
  myContracts = [],
  marketPosts = [],
}: ProductionChartProps = {}) {
  const [hoveredId, setHoveredId] = useState<MaterialId | null>(null);
  const [pinnedId, setPinnedId] = useState<MaterialId | null>(null);

  const activeId = hoveredId ?? pinnedId;

  const ownedCardIds = useMemo(() => {
    const set = new Set<number>();
    for (const m of myMachines) {
      set.add(m.cardId);
      if (m.attachedUpgrade === 'retool_frame' && m.retoolRecipe) {
        set.add(m.retoolRecipe);
      }
    }
    return set;
  }, [myMachines]);

  const marketPriceByCardId = useMemo(() => {
    const map = new Map<number, number>();
    for (const slot of marketRow) {
      const price = hasPurchasingOffice
        ? Math.max(GAME_CONSTANTS.MIN_CARD_PRICE, slot.price - GAME_CONSTANTS.PURCHASING_OFFICE_DISCOUNT)
        : slot.price;
      const existing = map.get(slot.cardId);
      if (existing === undefined || price < existing) {
        map.set(slot.cardId, price);
      }
    }
    return map;
  }, [marketRow, hasPurchasingOffice]);

  const { relatedNodes, relatedEdges } = useMemo(() => {
    if (!activeId) {
      return {
        relatedNodes: new Set<MaterialId>(),
        relatedEdges: new Set<string>(),
      };
    }

    const nodes = new Set<MaterialId>([activeId]);
    const edges = new Set<string>();

    // Walk upstream
    const upQueue: MaterialId[] = [activeId];
    while (upQueue.length > 0) {
      const cur = upQueue.shift()!;
      for (const e of EDGES) {
        if (e.to === cur) {
          edges.add(`${e.from}->${e.to}`);
          if (!nodes.has(e.from)) {
            nodes.add(e.from);
            upQueue.push(e.from);
          }
        }
      }
    }

    // Walk downstream
    const downQueue: MaterialId[] = [activeId];
    while (downQueue.length > 0) {
      const cur = downQueue.shift()!;
      for (const e of EDGES) {
        if (e.from === cur) {
          edges.add(`${e.from}->${e.to}`);
          if (!nodes.has(e.to)) {
            nodes.add(e.to);
            downQueue.push(e.to);
          }
        }
      }
    }

    return { relatedNodes: nodes, relatedEdges: edges };
  }, [activeId]);

  const activeMachines = useMemo(() => {
    if (!activeId) return [];
    const meta = MATERIAL_META[activeId];
    const list =
      meta.tier === 'raw'
        ? MACHINE_CARDS.filter((m) => (m.inputs[activeId] ?? 0) > 0 && m.type !== 'from_scratch')
        : MACHINE_CARDS.filter((m) => (m.outputs[activeId] ?? 0) > 0);

    return [...list].sort((a, b) => {
      const aRank = ownedCardIds.has(a.id) ? 0 : marketPriceByCardId.has(a.id) ? 1 : 2;
      const bRank = ownedCardIds.has(b.id) ? 0 : marketPriceByCardId.has(b.id) ? 1 : 2;
      return aRank - bRank || a.id - b.id;
    });
  }, [activeId, ownedCardIds, marketPriceByCardId]);

  const getTierColors = (tier: FlowNode['tier']) => {
    if (tier === 'raw') return { border: 'var(--raw-border)', accent: 'var(--raw-accent)' };
    if (tier === 'product') return { border: 'var(--prd-border)', accent: 'var(--prd-accent)' };
    return { border: 'var(--adv-border)', accent: 'var(--adv-accent)' };
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto pb-0.5">
        <svg
          viewBox="0 0 960 332"
          className="w-full min-w-[740px] h-auto block select-none"
          role="img"
          aria-label="Production flow chart from raw ores to products to cable and alloy"
          onClick={() => setPinnedId(null)}
        >
          {/* 3 tinted tier column backdrops */}
          <rect
            x={12}
            y={10}
            width={206}
            height={312}
            rx={12}
            fill="var(--raw-bg)"
            stroke="var(--raw-border)"
            strokeWidth={1.25}
          />
          <text
            x={28}
            y={36}
            fill="var(--raw-accent)"
            fontSize={12.5}
            fontWeight={700}
            letterSpacing="0.06em"
            className="font-display"
          >
            RAW · $10
          </text>

          <rect
            x={358}
            y={10}
            width={244}
            height={312}
            rx={12}
            fill="var(--prd-bg)"
            stroke="var(--prd-border)"
            strokeWidth={1.25}
          />
          <text
            x={374}
            y={36}
            fill="var(--prd-accent)"
            fontSize={12.5}
            fontWeight={700}
            letterSpacing="0.06em"
            className="font-display"
          >
            PRODUCTS · $40
          </text>

          <rect
            x={738}
            y={10}
            width={210}
            height={312}
            rx={12}
            fill="var(--adv-bg)"
            stroke="var(--adv-border)"
            strokeWidth={1.25}
          />
          <text
            x={754}
            y={36}
            fill="var(--adv-accent)"
            fontSize={12.5}
            fontWeight={700}
            letterSpacing="0.06em"
            className="font-display"
          >
            ADVANCED · $80
          </text>

          {/* Cubic Bezier connector paths + explicit arrowheads */}
          <g>
            {EDGES.map((e) => {
              const key = `${e.from}->${e.to}`;
              const isRelated = !activeId || relatedEdges.has(key);
              const color = getEdgeColor(e.from);
              const d = `M ${e.x1} ${e.y1} C ${e.cx1} ${e.y1}, ${e.cx2} ${e.y2}, ${e.x2 - 5} ${e.y2}`;
              const arrowPoints = `${e.x2},${e.y2} ${e.x2 - 7},${e.y2 - 4} ${e.x2 - 7},${e.y2 + 4}`;

              return (
                <g
                  key={key}
                  style={{
                    opacity: isRelated ? (activeId ? 1 : 0.78) : 0.14,
                    transition: 'opacity 140ms ease',
                  }}
                >
                  <path
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={activeId && isRelated ? 2.8 : 2}
                    strokeLinecap="round"
                  />
                  <polygon points={arrowPoints} fill={color} />
                </g>
              );
            })}
          </g>

          {/* Pill badges on Products -> Advanced edges */}
          <g>
            {EDGES.filter((e) => e.badge).map((e) => {
              const key = `${e.from}->${e.to}`;
              const isRelated = !activeId || relatedEdges.has(key);
              const mid = getBezierMidpoint(e);
              const pillW = 74;
              const pillH = 20;
              return (
                <g
                  key={`badge-${key}`}
                  style={{
                    opacity: isRelated ? 1 : 0.2,
                    transition: 'opacity 140ms ease',
                    pointerEvents: 'none',
                  }}
                >
                  <rect
                    x={mid.x - pillW / 2}
                    y={mid.y - pillH / 2}
                    width={pillW}
                    height={pillH}
                    rx={10}
                    fill="var(--card)"
                    stroke={getEdgeColor(e.from)}
                    strokeWidth={1.25}
                  />
                  <text
                    x={mid.x}
                    y={mid.y + 4}
                    textAnchor="middle"
                    fill="var(--ink)"
                    fontSize={11.5}
                    fontWeight={600}
                  >
                    {e.badge}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Interactive material nodes */}
          <g>
            {ALL_NODES.map((node) => {
              const meta = MATERIAL_META[node.id];
              const isSelected = activeId === node.id;
              const isRelated = !activeId || relatedNodes.has(node.id);
              const tierColors = getTierColors(node.tier);
              const rawMineOutput =
                node.tier === 'raw' && effectiveMines
                  ? effectiveMines[node.id as RawMaterial]
                  : null;
              const nodeLines =
                node.lines ??
                (rawMineOutput !== null
                  ? [rawMineOutput > 0 ? `Mines +${rawMineOutput}/day` : 'Vendor / Contracts']
                  : undefined);
              const shapeCy =
                node.tier === 'advanced' ? node.y + 22 : node.y + (nodeLines ? 19 : 26);

              return (
                <g
                  key={node.id}
                  style={{
                    opacity: isRelated ? 1 : 0.36,
                    cursor: 'pointer',
                    transition: 'opacity 140ms ease',
                  }}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setPinnedId((prev) => (prev === node.id ? null : node.id));
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${meta.name} (${node.tier})`}
                  aria-pressed={pinnedId === node.id}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      ev.preventDefault();
                      setPinnedId((prev) => (prev === node.id ? null : node.id));
                    }
                  }}
                >
                  <rect
                    x={node.x}
                    y={node.y}
                    width={node.w}
                    height={node.h}
                    rx={10}
                    fill="var(--card)"
                    stroke={isSelected ? 'var(--ink)' : tierColors.border}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                  />
                  <NodeShape id={node.id} cx={node.x + 20} cy={shapeCy} />
                  <text
                    x={node.x + 36}
                    y={shapeCy + 5}
                    fill="var(--ink)"
                    fontSize={14}
                    fontWeight={700}
                    className="font-display"
                  >
                    {meta.name}
                  </text>
                  {nodeLines?.map((line, idx) => (
                    <text
                      key={line}
                      x={node.x + 14}
                      y={node.tier === 'advanced' ? node.y + 44 + idx * 15 : node.y + 40}
                      fill={
                        rawMineOutput && rawMineOutput > 0
                          ? 'var(--upg-accent)'
                          : 'var(--muted)'
                      }
                      fontSize={12}
                      fontWeight={rawMineOutput && rawMineOutput > 0 ? 600 : 500}
                    >
                      {line}
                    </text>
                  ))}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Live recipe & raw input sources strip for hovered/pinned material */}
      {activeId && (
        <div
          className="rounded-xl border px-3.5 py-2.5 flex flex-col gap-2.5 text-[13px]"
          style={{ background: 'var(--card)', borderColor: 'var(--rule)' }}
        >
          {/* Raw material input sources */}
          {MATERIAL_META[activeId].tier === 'raw' && (() => {
            const rawId = activeId as RawMaterial;
            const myMineOut = effectiveMines ? effectiveMines[rawId] : 0;
            const marketMineCards = MACHINE_CARDS.filter(
              (m) => m.mineOutput?.material === rawId && marketPriceByCardId.has(m.id)
            );
            const incomingContracts = myContracts.filter((c) => {
              if (c.status !== 'active') return false;
              if (c.terms.kind === 'supply') {
                return c.myRole === 'Buyer' && c.terms.material === rawId;
              }
              if (c.terms.kind === 'swap') {
                const recvMat = c.myRole === 'Side A' ? c.terms.otherMaterial : c.terms.posterMaterial;
                return recvMat === rawId;
              }
              if (c.terms.kind === 'iou') {
                return c.myRole === 'Giver' && c.terms.owedMaterial === rawId;
              }
              return false;
            });
            const relevantPosts = marketPosts.filter((p) => {
              if (p.terms.kind === 'supply') {
                return p.posterSide === 'seller' && p.terms.material === rawId;
              }
              if (p.terms.kind === 'swap') {
                return p.terms.posterMaterial === rawId;
              }
              if (p.terms.kind === 'iou') {
                return p.posterSide === 'debtor' && p.terms.owedMaterial === rawId;
              }
              return false;
            });

            return (
              <div className="flex flex-col gap-1.5 pb-2 border-b" style={{ borderColor: 'var(--rule)' }}>
                <div className="flex flex-wrap items-center gap-2">
                  <MaterialChip materialId={activeId} />
                  <span className="text-[var(--muted)] font-medium">Input sources:</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {myMineOut > 0 && (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium"
                      style={{
                        background: 'var(--upg-pill)',
                        borderColor: 'var(--upg-accent)',
                        color: 'var(--upg-accent)',
                      }}
                    >
                      <strong className="font-display">Your mines</strong>
                      <span>+{myMineOut}/day</span>
                      <span
                        className="rounded-full px-1.5 py-px text-[11px] font-bold leading-tight"
                        style={{ background: 'var(--upg-accent)', color: 'var(--card)' }}
                      >
                        Owned
                      </span>
                    </span>
                  )}

                  {marketMineCards.map((mc) => (
                    <span
                      key={mc.id}
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium"
                      style={{
                        background: 'var(--ev-pill)',
                        borderColor: 'var(--ev-accent)',
                        color: 'var(--ev-accent)',
                      }}
                    >
                      <strong className="font-display">{mc.name}</strong>
                      <span>+{mc.mineOutput?.amount}/day</span>
                      <span
                        className="rounded-full px-1.5 py-px text-[11px] font-bold leading-tight"
                        style={{ background: 'var(--ev-accent)', color: 'var(--card)' }}
                      >
                        Market · ${marketPriceByCardId.get(mc.id)}
                      </span>
                    </span>
                  ))}

                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium"
                    style={{
                      background: 'var(--vnd-pill)',
                      borderColor: 'var(--vnd-border)',
                      color: 'var(--vnd-accent)',
                    }}
                  >
                    <strong className="font-display">Vendor</strong>
                    <span>
                      {vendorClosed
                        ? 'Closed'
                        : `$${vendorRawPrice}/ea (${vendorRemaining} left)`}
                    </span>
                  </span>

                  {incomingContracts.map((c) => {
                    const label =
                      c.terms.kind === 'supply'
                        ? `+${c.terms.qtyPerDay}/day`
                        : c.terms.kind === 'swap'
                        ? `+${c.myRole === 'Side A' ? c.terms.otherQtyPerDay : c.terms.posterQtyPerDay}/day`
                        : c.terms.kind === 'iou'
                        ? `+${c.terms.owedQty} on due day`
                        : '';
                    return (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium"
                        style={{
                          background: 'var(--ctr-pill)',
                          borderColor: 'var(--ctr-accent)',
                          color: 'var(--ctr-accent)',
                        }}
                      >
                        <strong className="font-display">Active contract</strong>
                        <span>{label}</span>
                      </span>
                    );
                  })}

                  {relevantPosts.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium"
                      style={{
                        background: 'var(--ctr-pill)',
                        borderColor: 'var(--ctr-border)',
                        color: 'var(--ctr-accent)',
                      }}
                    >
                      <strong className="font-display">Market contract</strong>
                      <span>
                        {p.terms.kind === 'supply'
                          ? `${p.terms.qtyPerDay}/day · $${p.terms.pricePerDay}`
                          : p.terms.kind === 'swap'
                          ? `Swap ${p.terms.posterQtyPerDay}/day`
                          : 'Open offer'}
                      </span>
                    </span>
                  ))}

                  {incomingContracts.length === 0 && relevantPosts.length === 0 && (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border border-dashed px-2.5 py-0.5 text-[12.5px] font-medium"
                      style={{
                        background: 'var(--ctr-bg)',
                        borderColor: 'var(--ctr-border)',
                        color: 'var(--ctr-accent)',
                      }}
                    >
                      <strong className="font-display">Contracts</strong>
                      <span>Post a Supply/Swap deal</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          {activeMachines.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {MATERIAL_META[activeId].tier !== 'raw' && <MaterialChip materialId={activeId} />}
                  <span className="text-[var(--muted)] font-medium">
                    {MATERIAL_META[activeId].tier === 'raw' ? 'Used by:' : 'Recipes:'}
                  </span>
                </div>
                {(myMachines.length > 0 || marketRow.length > 0) && (
                  <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ background: 'var(--upg-accent)' }}
                      />
                      In warehouse
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ background: 'var(--ev-accent)' }}
                      />
                      In market
                    </span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeMachines.map((m) => {
                  const isOwned = ownedCardIds.has(m.id);
                  const marketPrice = marketPriceByCardId.get(m.id);
                  const inMarket = marketPrice !== undefined;

                  const pillStyle: React.CSSProperties = isOwned
                    ? {
                        background: 'var(--upg-pill)',
                        borderColor: 'var(--upg-accent)',
                        color: 'var(--upg-accent)',
                      }
                    : inMarket
                    ? {
                        background: 'var(--ev-pill)',
                        borderColor: 'var(--ev-accent)',
                        color: 'var(--ev-accent)',
                      }
                    : {
                        background: 'var(--table)',
                        borderColor: 'var(--rule)',
                        color: 'var(--ink)',
                      };

                  return (
                    <span
                      key={m.id}
                      className="inline-flex flex-wrap items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12.5px]"
                      style={pillStyle}
                    >
                      <strong className="font-display">{m.name}</strong>
                      <span className="opacity-85">{describeMachineRecipe(m)}</span>
                      {isOwned && (
                        <span
                          className="rounded-full px-1.5 py-px text-[11px] font-bold leading-tight"
                          style={{
                            background: 'var(--upg-accent)',
                            color: 'var(--card)',
                          }}
                        >
                          Owned
                        </span>
                      )}
                      {inMarket && (
                        <span
                          className="rounded-full px-1.5 py-px text-[11px] font-bold leading-tight"
                          style={{
                            background: 'var(--ev-accent)',
                            color: 'var(--card)',
                          }}
                        >
                          Market · ${marketPrice}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
