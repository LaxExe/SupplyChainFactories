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
import { CardWithControls, GameCard } from './GameCard';
import type { ArtKind } from './CardArt';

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

function matName(m: MaterialId, qty = 2): string {
  const n = MATERIAL_META[m].name.toLowerCase();
  return qty === 1 ? n : n;
}

function fairPrice(m: MaterialId, qty: number): number {
  return MATERIAL_META[m].value * qty;
}

/** A small amount + price picker used for "I'm interested" and "New price". */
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
    <div className="w-full flex flex-col gap-1.5 text-[13px]">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[var(--muted)]">Amount</span>
        <div className="flex items-center gap-1">
          <button type="button" className="scf-btn scf-btn-sm !px-2 !py-0" onClick={() => setQty(clampQty(qty - 1))}>
            −
          </button>
          <span className="w-6 text-center font-display font-bold">{qty}</span>
          <button type="button" className="scf-btn scf-btn-sm !px-2 !py-0" onClick={() => setQty(clampQty(qty + 1))}>
            +
          </button>
        </div>
      </div>
      <label className="flex items-center justify-between gap-1">
        <span className="text-[var(--muted)]">Total $</span>
        <input
          type="number"
          min={GAME_CONSTANTS.MIN_TRADE_CASH}
          max={GAME_CONSTANTS.MAX_TRADE_CASH}
          value={price}
          onChange={(e) => setPrice(clampPrice(Number(e.target.value) || 0))}
          className="scf-input w-[72px] text-[13px] !py-0.5"
        />
      </label>
      <span className="text-[12px] text-[var(--muted)]">
        Fair value: ${fairPrice(material, qty)}
      </span>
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
  );
}

function talkStatusLine(t: TalkView): { footerLeft: string; footerRight: string; rule: string } {
  const deal = t.latest ? `${t.latest.qty} ${matName(t.material)} for $${t.latest.price}` : '';
  switch (t.status) {
    case 'accepted':
      return { rule: `Deal: ${deal}. It happens at the reveal.`, footerLeft: 'Deal', footerRight: 'Tonight' };
    case 'traded':
      return { rule: `Done: ${deal}.`, footerLeft: 'Traded', footerRight: '✓' };
    case 'failed':
      return { rule: t.endReason ?? 'The trade fell through.', footerLeft: 'Fell through', footerRight: '—' };
    case 'walked':
      return { rule: 'Someone walked away.', footerLeft: 'Ended', footerRight: '—' };
    case 'expired':
      return { rule: 'No answer for 2 nights.', footerLeft: 'Ended', footerRight: '—' };
    case 'ended':
      return { rule: t.endReason ?? 'This talk ended.', footerLeft: 'Ended', footerRight: '—' };
    default:
      if (t.canAnswer && t.latest) {
        return { rule: `They offer ${deal}.`, footerLeft: 'Your turn', footerRight: `$${t.latest.price}` };
      }
      return {
        rule: t.latest ? `You offered ${deal}. Their answer comes tomorrow night.` : 'Waiting.',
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
  const [newSide, setNewSide] = useState<TradeSide>('sell');
  const [newMat, setNewMat] = useState<MaterialId>('coal');

  const myOffers = tradeOffers.filter((o) => o.isMine);
  const selling = tradeOffers.filter((o) => !o.isMine && o.side === 'sell');
  const buying = tradeOffers.filter((o) => !o.isMine && o.side === 'buy');
  const openTalks = me.talks.filter((t) => t.status === 'open' || t.status === 'accepted');
  const finishedTalks = me.talks.filter((t) => t.status !== 'open' && t.status !== 'accepted');
  const talksFull = me.openTalksCount >= me.maxTalks;

  const renderTalk = (t: TalkView) => {
    const info = talkStatusLine(t);
    const isOpen = t.status === 'open';
    return (
      <CardWithControls
        key={t.id}
        card={
          <GameCard
            topLeft={t.myRole === 'buyer' ? 'Talk · You buy' : 'Talk · You sell'}
            markKind="contract"
            markFilled={t.status === 'accepted' || t.status === 'traded'}
            materialId={t.material}
            art={materialArt(t.material)}
            name={MATERIAL_META[t.material].name}
            rule={info.rule}
            footerLeft={info.footerLeft}
            footerRight={info.footerRight}
            picked={t.canAnswer}
          />
        }
        controls={
          isOpen || t.status === 'accepted' ? (
            counterOn === t.id && t.latest ? (
              <PriceForm
                material={t.material}
                initialQty={t.latest.qty}
                initialPrice={t.latest.price}
                sendLabel="Send new price"
                busy={busy || locked}
                onCancel={() => setCounterOn(null)}
                onSend={async (qty, price) => {
                  const res = await onAction({ type: 'answerTalk', talkId: t.id, response: 'counter', qty, price });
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
                      onClick={() => onAction({ type: 'answerTalk', talkId: t.id, response: 'accept' })}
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
                  onClick={() => onAction({ type: 'answerTalk', talkId: t.id, response: 'walk' })}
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
            topLeft={theySell ? 'Someone is selling' : 'Someone is buying'}
            markKind="contract"
            materialId={o.material}
            art={materialArt(o.material)}
            name={MATERIAL_META[o.material].name}
            rule={theySell ? `You'd buy it. You have ×${me.stock[o.material]}.` : `You'd sell it. You have ×${me.stock[o.material]}.`}
            footerLeft={tierLabel(o.material)}
            footerRight={`$${v} each`}
            picked={o.talkingNow || interestIn === o.id}
          />
        }
        controls={
          o.talkingNow ? (
            <span className="text-[12.5px] text-[var(--muted)] text-center">Talk going · see above</span>
          ) : interestIn === o.id ? (
            <PriceForm
              material={o.material}
              initialQty={2}
              initialPrice={fairPrice(o.material, 2)}
              sendLabel="Send"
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
      {/* 1. Talks */}
      <section className="scf-zone scf-zone-contract flex flex-col gap-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold" style={{ color: 'var(--ctr-accent)' }}>
            Your talks
          </h2>
          <span className="scf-badge scf-badge-contract">
            {me.openTalksCount} of {me.maxTalks} going · anonymous
          </span>
        </div>
        {openTalks.length === 0 && finishedTalks.length === 0 ? (
          <p className="text-[14px]" style={{ color: 'var(--ctr-accent)' }}>
            No talks yet. Press <strong>I&apos;m interested</strong> on an offer below to name your price.
            Each night, the other side can accept, send a new price, or walk away.
          </p>
        ) : (
          <div className="scf-card-rail">
            {openTalks.map(renderTalk)}
            {finishedTalks.map(renderTalk)}
          </div>
        )}
      </section>

      {/* 2. Market */}
      <section className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Market</h2>
          <span className="text-[13px] text-[var(--muted)]">
            What other players buy and sell. No names, no prices until you talk.
          </span>
        </div>
        <h3 className="font-display text-[15px] font-semibold">Selling</h3>
        {selling.length === 0 ? (
          <p className="text-[14px] text-[var(--muted)]">Nobody is selling right now.</p>
        ) : (
          <div className="scf-card-rail">{selling.map(renderMarketOffer)}</div>
        )}
        <h3 className="font-display text-[15px] font-semibold">Buying</h3>
        {buying.length === 0 ? (
          <p className="text-[14px] text-[var(--muted)]">Nobody is buying right now.</p>
        ) : (
          <div className="scf-card-rail">{buying.map(renderMarketOffer)}</div>
        )}
      </section>

      {/* 3. Your offers */}
      <section className="scf-zone scf-zone-contract flex flex-col gap-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold" style={{ color: 'var(--ctr-accent)' }}>
            Your offers
          </h2>
          <span className="text-[13px]" style={{ color: 'var(--ctr-accent)' }}>
            Everyone sees these, without your name.
          </span>
        </div>
        <div className="scf-card-rail">
          {myOffers.map((o) => (
            <CardWithControls
              key={o.id}
              card={
                <GameCard
                  topLeft={o.side === 'sell' ? 'You are selling' : 'You are buying'}
                  markKind="contract"
                  materialId={o.material}
                  art={materialArt(o.material)}
                  name={MATERIAL_META[o.material].name}
                  rule={`You have ×${me.stock[o.material]}.`}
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
          <div className="flex flex-col gap-2 w-[170px] shrink-0 p-3 rounded-lg border border-dashed border-[var(--line)] text-[13px] self-start">
            <span className="font-display font-semibold">Add an offer</span>
            <div className="flex gap-1">
              {(['sell', 'buy'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  className={`scf-btn scf-btn-sm flex-1 ${newSide === side ? 'scf-btn-active' : ''}`}
                  onClick={() => setNewSide(side)}
                >
                  {side === 'sell' ? 'Sell' : 'Buy'}
                </button>
              ))}
            </div>
            <select
              value={newMat}
              onChange={(e) => setNewMat(e.target.value as MaterialId)}
              className="scf-input text-[13px] !py-1"
            >
              {ALL_MATERIALS.map((m) => (
                <option key={m} value={m}>
                  {MATERIAL_META[m].name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="scf-btn scf-btn-primary scf-btn-sm w-full"
              disabled={
                busy ||
                locked ||
                myOffers.some((o) => o.side === newSide && o.material === newMat)
              }
              onClick={() => onAction({ type: 'addTradeOffer', side: newSide, material: newMat })}
            >
              Add
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
