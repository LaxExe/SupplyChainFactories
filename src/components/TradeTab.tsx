'use client';

import React, { useState } from 'react';
import {
  ALL_MATERIALS,
  GAME_CONSTANTS,
  MATERIAL_META,
  type ClientGameView,
  type GameAction,
  type MaterialId,
  type TalkView,
  type TradeOfferView,
  type TradeSide,
} from '@/engine';
import type { ArtKind } from './CardArt';
import { CardWithControls, GameCard } from './GameCard';
import { ContractEmptyArt } from './SceneBackdrop';

interface TradeTabProps {
  view: ClientGameView;
  busy: boolean;
  onAction: (action: GameAction) => Promise<{ ok: boolean }>;
}

function materialArt(m: MaterialId): ArtKind {
  if (m === 'motor_parts') return 'motor';
  return m as ArtKind;
}

function tierLabel(m: MaterialId): string {
  const t = MATERIAL_META[m].tier;
  return t === 'raw' ? 'Raw' : t === 'product' ? 'Product' : 'Advanced';
}

function fairPrice(m: MaterialId, qty: number): number {
  return MATERIAL_META[m].value * qty;
}

/** Tactile elevated price & amount popover directly beneath a card */
function PriceForm({
  material,
  initialQty,
  initialPrice,
  sendLabel,
  busy,
  onSend,
  onCancel,
}: {
  material: MaterialId;
  initialQty: number;
  initialPrice: number;
  sendLabel: string;
  busy: boolean;
  onSend: (qty: number, price: number) => void;
  onCancel: () => void;
}) {
  const [qty, setQty] = useState(initialQty);
  const [price, setPrice] = useState(initialPrice);
  const clampQty = (n: number) =>
    Math.max(GAME_CONSTANTS.MIN_TRADE_UNITS, Math.min(GAME_CONSTANTS.MAX_TRADE_UNITS, n));
  const clampPrice = (n: number) =>
    Math.max(GAME_CONSTANTS.MIN_TRADE_CASH, Math.min(GAME_CONSTANTS.MAX_TRADE_CASH, Math.round(n)));

  return (
    <div
      className="w-full rounded-xl border-[1.5px] p-2.5 flex flex-col gap-2 text-[12.5px]"
      style={{
        background: 'var(--card)',
        borderColor: 'var(--ink)',
        boxShadow: '0 2px 0 var(--ink)',
      }}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="text-[var(--muted)] font-medium">Qty</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="scf-btn scf-btn-sm !px-2 !py-0"
            onClick={() => setQty(clampQty(qty - 1))}
          >
            −
          </button>
          <span className="w-5 text-center font-display font-bold">{qty}</span>
          <button
            type="button"
            className="scf-btn scf-btn-sm !px-2 !py-0"
            onClick={() => setQty(clampQty(qty + 1))}
          >
            +
          </button>
        </div>
      </div>

      <label className="flex items-center justify-between gap-1">
        <span className="text-[var(--muted)] font-medium">Total $</span>
        <input
          type="number"
          min={GAME_CONSTANTS.MIN_TRADE_CASH}
          max={GAME_CONSTANTS.MAX_TRADE_CASH}
          value={price}
          onChange={(e) => setPrice(clampPrice(Number(e.target.value) || 0))}
          className="scf-input w-[68px] text-[13px] !py-0.5 !px-1.5 font-display font-bold"
        />
      </label>

      <div className="text-[11.5px] text-[var(--muted)] text-center">
        Fair: ${fairPrice(material, qty)}
      </div>

      <div className="flex flex-col gap-1">
        <button
          type="button"
          className="scf-btn scf-btn-primary scf-btn-sm w-full"
          disabled={busy}
          onClick={() => onSend(qty, price)}
        >
          {sendLabel}
        </button>
        <button type="button" className="scf-btn scf-btn-sm w-full" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function talkStatusLine(t: TalkView): { footerLeft: string; footerRight: string; rule: string } {
  const name = MATERIAL_META[t.material].name.toLowerCase();
  const deal = t.latest ? `${t.latest.qty} ${name} for $${t.latest.price}` : '';
  switch (t.status) {
    case 'accepted':
      return { rule: `Deal: ${deal}. Swaps at reveal.`, footerLeft: 'Agreed', footerRight: 'Tonight' };
    case 'traded':
      return { rule: `Traded ${deal}.`, footerLeft: 'Traded', footerRight: '✓' };
    case 'failed':
      return { rule: t.endReason ?? 'Trade fell through.', footerLeft: 'Failed', footerRight: '—' };
    case 'walked':
      return { rule: 'Walked away.', footerLeft: 'Ended', footerRight: '—' };
    case 'expired':
      return { rule: 'No reply for 2 nights.', footerLeft: 'Expired', footerRight: '—' };
    case 'ended':
      return { rule: t.endReason ?? 'Talk ended.', footerLeft: 'Ended', footerRight: '—' };
    default:
      if (t.canAnswer && t.latest) {
        return { rule: `Offered ${deal}.`, footerLeft: 'Your turn', footerRight: `$${t.latest.price}` };
      }
      return {
        rule: t.latest ? `Sent ${deal}. Waiting for reply.` : 'Waiting for reply.',
        footerLeft: 'Waiting',
        footerRight: t.latest ? `$${t.latest.price}` : '',
      };
  }
}

export function TradeTab({ view, busy, onAction }: TradeTabProps) {
  const { me, tradeOffers } = view;
  const locked = me.finalized;

  const [interestIn, setInterestIn] = useState<string | null>(null);
  const [counterOn, setCounterOn] = useState<string | null>(null);
  const [showPastTalks, setShowPastTalks] = useState(false);
  const [newSide, setNewSide] = useState<TradeSide>('sell');
  const [newMat, setNewMat] = useState<MaterialId>('steel');

  const myOffers = tradeOffers.filter((o) => o.isMine);
  const selling = tradeOffers.filter((o) => !o.isMine && o.side === 'sell');
  const buying = tradeOffers.filter((o) => !o.isMine && o.side === 'buy');
  const openTalks = me.talks.filter((t) => t.status === 'open' || t.status === 'accepted');
  const finishedTalks = me.talks.filter((t) => t.status !== 'open' && t.status !== 'accepted');
  const needsReplyCount = openTalks.filter((t) => t.canAnswer).length;
  const talksFull = me.openTalksCount >= me.maxTalks;
  const duplicateNewOffer = myOffers.some((o) => o.side === newSide && o.material === newMat);

  const renderTalk = (t: TalkView) => {
    const info = talkStatusLine(t);
    const isOpen = t.status === 'open';
    return (
      <CardWithControls
        key={t.id}
        card={
          <GameCard
            topLeft={t.myRole === 'buyer' ? 'Buy talk' : 'Sell talk'}
            markKind="contract"
            markFilled={t.status === 'accepted' || t.status === 'traded'}
            materialId={t.material}
            art={materialArt(t.material)}
            name={MATERIAL_META[t.material].name}
            rule={info.rule}
            footerLeft={info.footerLeft}
            footerRight={info.footerRight}
            picked={t.canAnswer || t.status === 'accepted'}
          />
        }
        controls={
          isOpen || t.status === 'accepted' ? (
            counterOn === t.id && t.latest ? (
              <PriceForm
                material={t.material}
                initialQty={t.latest.qty}
                initialPrice={t.latest.price}
                sendLabel="Send price"
                busy={busy || locked}
                onCancel={() => setCounterOn(null)}
                onSend={async (qty, price) => {
                  const res = await onAction({
                    type: 'answerTalk',
                    talkId: t.id,
                    response: 'counter',
                    qty,
                    price,
                  });
                  if (res.ok) setCounterOn(null);
                }}
              />
            ) : (
              <>
                {t.canAnswer && (
                  <>
                    <button
                      type="button"
                      className="scf-btn scf-btn-primary scf-btn-sm w-full"
                      disabled={busy || locked}
                      onClick={() =>
                        onAction({ type: 'answerTalk', talkId: t.id, response: 'accept' })
                      }
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="scf-btn scf-btn-sm w-full"
                      disabled={busy || locked}
                      onClick={() => setCounterOn(t.id)}
                    >
                      New price
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="scf-btn scf-btn-sm w-full !border-dashed"
                  disabled={busy || locked}
                  onClick={() =>
                    onAction({ type: 'answerTalk', talkId: t.id, response: 'walk' })
                  }
                >
                  Walk away
                </button>
              </>
            )
          ) : null
        }
      />
    );
  };

  const renderMarketOffer = (o: TradeOfferView) => {
    const theySell = o.side === 'sell';
    const v = MATERIAL_META[o.material].value;
    return (
      <CardWithControls
        key={o.id}
        card={
          <GameCard
            topLeft={theySell ? 'Selling' : 'Buying'}
            markKind="contract"
            materialId={o.material}
            art={materialArt(o.material)}
            name={MATERIAL_META[o.material].name}
            rule={`In stock: ×${me.stock[o.material]}`}
            footerLeft={tierLabel(o.material)}
            footerRight={`$${v} fair`}
            picked={o.talkingNow || interestIn === o.id}
            onClick={
              o.talkingNow || busy || locked || talksFull
                ? undefined
                : () => setInterestIn(interestIn === o.id ? null : o.id)
            }
          />
        }
        controls={
          o.talkingNow ? (
            <span className="scf-badge scf-badge-contract !text-[11.5px] !py-0.5">
              In talks ↑
            </span>
          ) : interestIn === o.id ? (
            <PriceForm
              material={o.material}
              initialQty={2}
              initialPrice={fairPrice(o.material, 2)}
              sendLabel="Send offer"
              busy={busy || locked}
              onCancel={() => setInterestIn(null)}
              onSend={async (qty, price) => {
                const res = await onAction({ type: 'startTalk', offerId: o.id, qty, price });
                if (res.ok) setInterestIn(null);
              }}
            />
          ) : (
            <button
              type="button"
              className="scf-btn scf-btn-primary scf-btn-sm w-full"
              disabled={busy || locked || talksFull}
              title={talksFull ? `You already have ${me.maxTalks} talks going.` : undefined}
              onClick={() => setInterestIn(o.id)}
            >
              I&apos;m interested
            </button>
          )
        }
      />
    );
  };

  return (
    <div className="flex flex-col gap-6 pt-2">
      {/* 1. Active Talks — Plum zone */}
      <section className="scf-zone scf-zone-contract flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--ctr-accent)' }}>
              Your talks
            </h2>
            <span className="scf-badge scf-badge-contract">
              {me.openTalksCount} of {me.maxTalks} active
            </span>
            {needsReplyCount > 0 && (
              <span className="scf-badge scf-badge-event-solid">
                {needsReplyCount} to answer
              </span>
            )}
          </div>
          {finishedTalks.length > 0 && (
            <button
              type="button"
              className="scf-btn scf-btn-sm"
              onClick={() => setShowPastTalks((v) => !v)}
              aria-expanded={showPastTalks}
            >
              {showPastTalks ? 'Hide past ↑' : `Past talks (${finishedTalks.length}) ↓`}
            </button>
          )}
        </div>

        {openTalks.length === 0 ? (
          <div className="flex items-center gap-4 py-1" style={{ color: 'var(--ctr-accent)' }}>
            <ContractEmptyArt kind="posts" />
            <p className="text-[14px]">
              No active talks. Tap <strong>I&apos;m interested</strong> on any offer below to send a price.
            </p>
          </div>
        ) : (
          <div className="scf-card-rail">{openTalks.map(renderTalk)}</div>
        )}

        {showPastTalks && finishedTalks.length > 0 && (
          <div className="pt-2 border-t flex flex-col gap-2" style={{ borderColor: 'var(--ctr-border)' }}>
            <span className="text-[12.5px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              Past talks
            </span>
            <div className="scf-card-rail opacity-85">{finishedTalks.map(renderTalk)}</div>
          </div>
        )}
      </section>

      {/* 2. Anonymous Market Board — Selling & Buying side by side in matching colored zones */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <section className="scf-zone scf-zone-upgrade xl:col-span-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--upg-accent)' }}>
              Others selling
            </h2>
            <span className="scf-badge scf-badge-upgrade">{selling.length} listed</span>
          </div>
          {selling.length === 0 ? (
            <div className="flex items-center gap-4 py-1" style={{ color: 'var(--upg-accent)' }}>
              <ContractEmptyArt kind="market" />
              <p className="text-[14px]">Nobody is selling right now.</p>
            </div>
          ) : (
            <div className="scf-card-rail">{selling.map(renderMarketOffer)}</div>
          )}
        </section>

        <section className="scf-zone scf-zone-order xl:col-span-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--ord-accent)' }}>
              Others buying
            </h2>
            <span className="scf-badge scf-badge-order">{buying.length} listed</span>
          </div>
          {buying.length === 0 ? (
            <div className="flex items-center gap-4 py-1" style={{ color: 'var(--ord-accent)' }}>
              <ContractEmptyArt kind="market" />
              <p className="text-[14px]">Nobody is buying right now.</p>
            </div>
          ) : (
            <div className="scf-card-rail">{buying.map(renderMarketOffer)}</div>
          )}
        </section>
      </div>

      {/* 3. Your Offers — Side-by-side layout matching the Vendor section (cards left, Post panel right) */}
      <section className="scf-zone scf-zone-vendor flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--vnd-accent)' }}>
              Your listings
            </h2>
            <span className="scf-badge scf-badge-vendor">{myOffers.length} active</span>
          </div>
          <span className="scf-badge scf-badge-vendor font-display">
            Unreserved: ${me.availableCash}
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Your active offer cards */}
          <div className="xl:col-span-8 min-w-0">
            {myOffers.length === 0 ? (
              <p className="text-[14px] text-[var(--muted)] py-2">
                No listings posted yet. Add one on the right.
              </p>
            ) : (
              <div className="scf-card-rail">
                {myOffers.map((o) => (
                  <CardWithControls
                    key={o.id}
                    card={
                      <GameCard
                        topLeft={o.side === 'sell' ? 'Your sell' : 'Your buy'}
                        markKind="contract"
                        materialId={o.material}
                        art={materialArt(o.material)}
                        name={MATERIAL_META[o.material].name}
                        rule={`In stock: ×${me.stock[o.material]}`}
                        footerLeft={tierLabel(o.material)}
                        footerRight={o.side === 'sell' ? 'Selling' : 'Buying'}
                      />
                    }
                    controls={
                      <button
                        type="button"
                        className="scf-btn scf-btn-sm w-full"
                        disabled={busy || locked}
                        onClick={() => onAction({ type: 'removeTradeOffer', offerId: o.id })}
                      >
                        Remove
                      </button>
                    }
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right: Dedicated Post a listing panel (matches Vendor Sell panel) */}
          <div
            className="xl:col-span-4 rounded-xl border-[1.5px] p-4 flex flex-col gap-3"
            style={{ background: 'var(--card)', borderColor: 'var(--vnd-border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="font-display font-bold text-[16px]"
                style={{ color: 'var(--vnd-accent)' }}
              >
                Add a listing
              </span>
              <span className="text-[12.5px] font-semibold text-[var(--muted)]">
                Anonymous
              </span>
            </div>

            <div className="scf-segmented" style={{ gridTemplateColumns: '1fr 1fr' }}>
              {(['sell', 'buy'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  className={newSide === side ? 'is-active' : ''}
                  onClick={() => setNewSide(side)}
                >
                  {side === 'sell' ? 'Sell' : 'Buy'}
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-1 text-[13px] font-medium">
              <span className="text-[var(--muted)]">Material</span>
              <select
                value={newMat}
                onChange={(e) => setNewMat(e.target.value as MaterialId)}
                className="scf-select text-[14px] w-full"
              >
                {ALL_MATERIALS.map((m) => (
                  <option key={m} value={m}>
                    {MATERIAL_META[m].name} (×{me.stock[m]} in stock · ${MATERIAL_META[m].value})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="scf-btn scf-btn-primary w-full mt-1"
              disabled={busy || locked || duplicateNewOffer}
              onClick={() => onAction({ type: 'addTradeOffer', side: newSide, material: newMat })}
            >
              {duplicateNewOffer
                ? 'Already listed'
                : `Post ${newSide === 'sell' ? 'sell' : 'buy'} listing`}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
