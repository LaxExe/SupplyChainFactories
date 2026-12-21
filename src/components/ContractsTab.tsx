'use client';

import React, { useState } from 'react';
import {
  ALL_MATERIALS,
  GAME_CONSTANTS,
  MATERIAL_META,
  type ClientGameView,
  type ContractTerms,
  type ContractType,
  type GameAction,
  type MaterialId,
  type PosterSide,
} from '@/engine';
import { formatContractTerms } from '@/lib/formatters';
import { CardWithControls, EmptyCardSlot, GameCard } from './GameCard';
import { ContractEmptyArt } from './SceneBackdrop';

interface ContractsTabProps {
  view: ClientGameView;
  busy: boolean;
  onAction: (action: GameAction) => Promise<{ ok: boolean }>;
}

export function ContractsTab({ view, busy, onAction }: ContractsTabProps) {
  const { me, posts } = view;
  const activeContracts = me.myContracts.filter((c) => c.status === 'active');
  const freeContractSlots = Math.max(0, me.maxSignedContracts - activeContracts.length);
  const myOpenPosts = posts.filter((p) => p.isMine);
  const marketPosts = posts.filter((p) => !p.isMine && !p.declinedByMe);

  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [counterTerms, setCounterTerms] = useState<ContractTerms | null>(null);

  const [rateContractId, setRateContractId] = useState<string | null>(null);
  const [ratePrice, setRatePrice] = useState<number>(30);
  const [rateDays, setRateDays] = useState<number>(2);
  const [rateFee, setRateFee] = useState<number>(10);

  const [cType, setCType] = useState<ContractType>('supply');
  const [supplySeller, setSupplySeller] = useState<'seller' | 'buyer'>('seller');
  const [material, setMaterial] = useState<MaterialId>('coal');
  const [otherMaterial, setOtherMaterial] = useState<MaterialId>('iron_ore');
  const [qty, setQty] = useState(2);
  const [otherQty, setOtherQty] = useState(2);
  const [price, setPrice] = useState(30);
  const [repayment, setRepayment] = useState(120);
  const [days, setDays] = useState(3);
  const [fee, setFee] = useState(10);
  const [loanSide, setLoanSide] = useState<'lender' | 'borrower'>('lender');
  const [iouSide, setIouSide] = useState<'giver' | 'debtor'>('giver');
  const [iouUpfrontKind, setIouUpfrontKind] = useState<'cash' | 'goods'>('cash');

  const handlePostContract = async (e: React.FormEvent) => {
    e.preventDefault();
    let posterSide: PosterSide = supplySeller;
    let terms: ContractTerms;

    if (cType === 'supply') {
      posterSide = supplySeller;
      terms = {
        kind: 'supply',
        material,
        qtyPerDay: qty,
        pricePerDay: price,
        days,
        feePerDayLeft: fee,
      };
    } else if (cType === 'swap') {
      posterSide = 'sideA';
      terms = {
        kind: 'swap',
        posterMaterial: material,
        posterQtyPerDay: qty,
        otherMaterial,
        otherQtyPerDay: otherQty,
        days,
        feePerDayLeft: fee,
      };
    } else if (cType === 'loan') {
      posterSide = loanSide;
      terms = {
        kind: 'loan',
        principal: price,
        repayment,
        dueDays: days,
        lateFeePerDay: fee,
      };
    } else {
      posterSide = iouSide;
      terms = {
        kind: 'iou',
        upfrontKind: iouUpfrontKind,
        upfrontCash: iouUpfrontKind === 'cash' ? price : 0,
        upfrontMaterial: iouUpfrontKind === 'goods' ? material : null,
        upfrontQty: iouUpfrontKind === 'goods' ? qty : 0,
        owedMaterial: otherMaterial,
        owedQty: otherQty,
        dueDays: days,
        lateFeePerDay: fee,
      };
    }

    await onAction({ type: 'postContract', posterSide, terms });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 items-start">
      {/* Left main trading table */}
      <div className="lg:col-span-8 flex flex-col gap-6">
        {/* Offers on your posts — Plum zone */}
        <section className="scf-zone scf-zone-contract flex flex-col gap-3.5">
          <h2 className="font-display text-xl font-bold" style={{ color: 'var(--ctr-accent)' }}>
            Offers on your posts
          </h2>
          {myOpenPosts.length === 0 ? (
            <div className="flex items-center gap-4 py-1" style={{ color: 'var(--ctr-accent)' }}>
              <ContractEmptyArt kind="posts" />
              <p className="text-[14px]">
                You have no open posts right now. Use the form on the right to post anonymously.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {myOpenPosts.map((post) => {
                const info = formatContractTerms(post.terms, post.posterSide, 'poster');
                const incoming = me.receivedOffers.filter((o) => o.postId === post.id);
                return (
                  <div
                    key={post.id}
                    className="flex flex-wrap gap-5 items-start pb-4 border-b last:border-b-0 last:pb-0"
                    style={{ borderColor: 'var(--ctr-border)' }}
                  >
                    <GameCard
                      topLeft={info.topLine}
                      markKind="contract"
                      art={info.art}
                      name={`Your ${info.name}`}
                      rule={info.rule}
                      footerLeft="Your post"
                      footerRight={`Rd ${post.roundPosted}`}
                    />
                    {incoming.length === 0 ? (
                      <div
                        className="flex items-center h-[270px] text-[14px] px-2"
                        style={{ color: 'var(--ctr-accent)' }}
                      >
                        {me.factoryUpgrades.includes('broker')
                          ? 'No offers yet tonight.'
                          : 'Offers arrive tomorrow night.'}
                      </div>
                    ) : (
                      incoming.map((offer) => {
                        const oInfo = formatContractTerms(offer.terms, post.posterSide, 'viewer');
                        return (
                          <CardWithControls
                            key={offer.id}
                            card={
                              <GameCard
                                topLeft="Offer · Private"
                                markKind="contract"
                                art={oInfo.art}
                                name={`${oInfo.name} offer`}
                                rule={oInfo.rule}
                                footerLeft={offer.status}
                                footerRight={
                                  offer.terms.kind === 'supply' || offer.terms.kind === 'swap'
                                    ? `${offer.terms.days}d`
                                    : `${offer.terms.dueDays}d`
                                }
                              />
                            }
                            controls={
                              offer.status === 'pending' && (
                                <button
                                  type="button"
                                  className="scf-btn scf-btn-primary scf-btn-sm w-full"
                                  disabled={busy || me.finalized}
                                  onClick={() => onAction({ type: 'acceptOffer', offerId: offer.id })}
                                >
                                  Accept
                                </button>
                              )
                            }
                          />
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Public market — open on tabletop */}
        <section className="flex flex-col gap-3.5">
          <div
            className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b"
            style={{ borderColor: 'var(--rule)' }}
          >
            <h2 className="font-display text-xl font-bold">Public market</h2>
            <span className="scf-badge scf-badge-contract">
              Anonymous · {me.openOffersCount}/{GAME_CONSTANTS.MAX_OPEN_OFFERS} offers sent
            </span>
          </div>

          {marketPosts.length === 0 ? (
            <div className="flex items-center gap-4 py-2 text-[var(--muted)]">
              <ContractEmptyArt kind="market" />
              <p className="text-[14px]">
                No rival posts on the market tonight.
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-5">
              {marketPosts.map((post) => {
                const info = formatContractTerms(post.terms, post.posterSide, 'viewer');
                const sent = me.sentOffers.find(
                  (o) => o.postId === post.id && o.status === 'pending'
                );
                const isEditing = editingPostId === post.id && counterTerms;

                return (
                  <CardWithControls
                    key={post.id}
                    card={
                      <GameCard
                        topLeft={info.topLine}
                        markKind="contract"
                        art={info.art}
                        name={info.name}
                        rule={info.rule}
                        footerLeft="Market"
                        footerRight={
                          post.terms.kind === 'supply' || post.terms.kind === 'swap'
                            ? `${post.terms.days} days`
                            : `${post.terms.dueDays} days`
                        }
                        picked={Boolean(sent)}
                      />
                    }
                    controls={
                      sent ? (
                        <>
                          <span className="text-[13px] font-semibold">Offer sent</span>
                          {sent.canWithdraw && (
                            <button
                              type="button"
                              className="scf-btn scf-btn-sm w-full"
                              disabled={busy || me.finalized}
                              onClick={() => onAction({ type: 'withdrawOffer', offerId: sent.id })}
                            >
                              Withdraw
                            </button>
                          )}
                        </>
                      ) : isEditing ? (
                        <div className="w-full flex flex-col gap-1.5 p-2 rounded-lg border border-[var(--ink)] bg-[var(--card)] text-[13px]">
                          {counterTerms.kind === 'supply' && (
                            <>
                              <label className="flex justify-between items-center gap-1">
                                Qty
                                <input
                                  type="number"
                                  min={1}
                                  max={10}
                                  value={counterTerms.qtyPerDay}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, qtyPerDay: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                              <label className="flex justify-between items-center gap-1">
                                $/day
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  value={counterTerms.pricePerDay}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, pricePerDay: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                              <label className="flex justify-between items-center gap-1">
                                Days
                                <input
                                  type="number"
                                  min={1}
                                  max={5}
                                  value={counterTerms.days}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, days: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                              <label className="flex justify-between items-center gap-1">
                                Fee
                                <input
                                  type="number"
                                  min={0}
                                  max={20}
                                  value={counterTerms.feePerDayLeft}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, feePerDayLeft: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                            </>
                          )}
                          {counterTerms.kind === 'swap' && (
                            <>
                              <label className="flex justify-between items-center gap-1">
                                Poster
                                <input
                                  type="number"
                                  min={1}
                                  max={10}
                                  value={counterTerms.posterQtyPerDay}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, posterQtyPerDay: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                              <label className="flex justify-between items-center gap-1">
                                You
                                <input
                                  type="number"
                                  min={1}
                                  max={10}
                                  value={counterTerms.otherQtyPerDay}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, otherQtyPerDay: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                              <label className="flex justify-between items-center gap-1">
                                Days
                                <input
                                  type="number"
                                  min={1}
                                  max={5}
                                  value={counterTerms.days}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, days: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                            </>
                          )}
                          {counterTerms.kind === 'loan' && (
                            <>
                              <label className="flex justify-between items-center gap-1">
                                Loan $
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  value={counterTerms.principal}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, principal: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                              <label className="flex justify-between items-center gap-1">
                                Repay $
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  value={counterTerms.repayment}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, repayment: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                            </>
                          )}
                          {counterTerms.kind === 'iou' && (
                            <>
                              <label className="flex justify-between items-center gap-1">
                                Owed
                                <input
                                  type="number"
                                  min={1}
                                  max={10}
                                  value={counterTerms.owedQty}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, owedQty: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                              <label className="flex justify-between items-center gap-1">
                                Days
                                <input
                                  type="number"
                                  min={1}
                                  max={5}
                                  value={counterTerms.dueDays}
                                  onChange={(e) =>
                                    setCounterTerms({ ...counterTerms, dueDays: Number(e.target.value) })
                                  }
                                  className="scf-input w-14 !py-0.5 !px-1 text-[13px]"
                                />
                              </label>
                            </>
                          )}
                          <div className="flex gap-1">
                            <button
                              type="button"
                              className="scf-btn scf-btn-primary scf-btn-sm flex-1"
                              disabled={busy || me.finalized}
                              onClick={async () => {
                                const r = await onAction({
                                  type: 'sendOffer',
                                  postId: post.id,
                                  terms: counterTerms,
                                });
                                if (r.ok) {
                                  setEditingPostId(null);
                                  setCounterTerms(null);
                                }
                              }}
                            >
                              Send
                            </button>
                            <button
                              type="button"
                              className="scf-btn scf-btn-sm"
                              onClick={() => {
                                setEditingPostId(null);
                                setCounterTerms(null);
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1 w-full">
                          <button
                            type="button"
                            className="scf-btn scf-btn-primary scf-btn-sm w-full"
                            disabled={busy || me.finalized}
                            onClick={() =>
                              onAction({ type: 'sendOffer', postId: post.id, terms: post.terms })
                            }
                          >
                            Offer as is
                          </button>
                          <button
                            type="button"
                            className="scf-btn scf-btn-sm w-full"
                            disabled={busy || me.finalized}
                            onClick={() => {
                              setEditingPostId(post.id);
                              setCounterTerms({ ...post.terms });
                            }}
                          >
                            Counter
                          </button>
                          <button
                            type="button"
                            className="scf-btn scf-btn-ghost scf-btn-sm w-full"
                            disabled={busy || me.finalized}
                            onClick={() => onAction({ type: 'declinePost', postId: post.id })}
                          >
                            Decline
                          </button>
                        </div>
                      )
                    }
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* Signed contracts */}
        <section className="flex flex-col gap-3.5">
          <div
            className="flex items-baseline justify-between gap-2 pb-1.5 border-b"
            style={{ borderColor: 'var(--rule)' }}
          >
            <h2 className="font-display text-xl font-bold">Signed contracts</h2>
            <span className="scf-badge">
              {activeContracts.length} of {me.maxSignedContracts} slots
            </span>
          </div>

          <div className="flex flex-wrap gap-5 items-start">
            {activeContracts.map((c) => {
              const info = formatContractTerms(c.terms, 'seller', 'role', c.myRole);
              const footerRight =
                c.type === 'supply' || c.type === 'swap'
                  ? `${c.daysLeft}d left`
                  : `Due day ${c.dueDay}`;
              const statusLabel =
                c.type === 'supply' || c.type === 'swap'
                  ? 'Ready to ship'
                  : c.dueDay !== null && c.dueDay <= view.room.round
                  ? 'Due today'
                  : `${Math.max(0, (c.dueDay ?? 0) - view.room.round)}d to go`;
              const rc = c.pendingRateChange;

              return (
                <CardWithControls
                  key={c.id}
                  card={
                    <GameCard
                      topLeft={`Contract · ${c.myRole}`}
                      markKind="contract"
                      markFilled
                      art={info.art}
                      name={info.name}
                      rule={`${info.rule} · Partner anonymous`}
                      footerLeft={statusLabel}
                      footerRight={footerRight}
                    />
                  }
                  controls={
                    <div className="flex flex-col gap-1 w-full">
                      {rc && rc.visibleNow && !rc.proposedByMe && (
                        <div className="flex flex-col gap-1 p-1.5 border border-[var(--ink)] rounded text-[13px]">
                          <span>
                            New rate:{' '}
                            {rc.pricePerDay !== undefined ? `$${rc.pricePerDay}/d ` : ''}
                            {rc.days !== undefined ? `${rc.days}d ` : ''}
                            {rc.feePerDayLeft !== undefined ? `fee $${rc.feePerDayLeft}` : ''}
                          </span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              className="scf-btn scf-btn-primary scf-btn-sm flex-1"
                              disabled={busy || me.finalized}
                              onClick={() =>
                                onAction({ type: 'answerRateChange', contractId: c.id, accept: true })
                              }
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              className="scf-btn scf-btn-sm flex-1"
                              disabled={busy || me.finalized}
                              onClick={() =>
                                onAction({ type: 'answerRateChange', contractId: c.id, accept: false })
                              }
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      )}

                      {(c.type === 'supply' || c.type === 'swap') && (
                        <>
                          {rateContractId === c.id ? (
                            <div className="flex flex-col gap-1 p-1.5 border border-[var(--ink)] rounded text-[13px]">
                              {c.terms.kind === 'supply' && (
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  value={ratePrice}
                                  onChange={(e) => setRatePrice(Number(e.target.value))}
                                  placeholder="$/day"
                                  className="scf-input !py-0.5 !px-1 text-[13px]"
                                />
                              )}
                              <input
                                type="number"
                                min={1}
                                max={5}
                                value={rateDays}
                                onChange={(e) => setRateDays(Number(e.target.value))}
                                placeholder="Days"
                                className="scf-input !py-0.5 !px-1 text-[13px]"
                              />
                              <input
                                type="number"
                                min={0}
                                max={20}
                                value={rateFee}
                                onChange={(e) => setRateFee(Number(e.target.value))}
                                placeholder="Fee"
                                className="scf-input !py-0.5 !px-1 text-[13px]"
                              />
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  className="scf-btn scf-btn-primary scf-btn-sm flex-1"
                                  disabled={busy || me.finalized}
                                  onClick={async () => {
                                    await onAction({
                                      type: 'proposeRateChange',
                                      contractId: c.id,
                                      pricePerDay: c.terms.kind === 'supply' ? ratePrice : undefined,
                                      days: rateDays,
                                      feePerDayLeft: rateFee,
                                    });
                                    setRateContractId(null);
                                  }}
                                >
                                  Send
                                </button>
                                <button
                                  type="button"
                                  className="scf-btn scf-btn-sm"
                                  onClick={() => setRateContractId(null)}
                                >
                                  X
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="scf-btn scf-btn-sm w-full"
                              disabled={busy || me.finalized}
                              onClick={() => {
                                setRateContractId(c.id);
                                if (c.terms.kind === 'supply') {
                                  setRatePrice(c.terms.pricePerDay);
                                  setRateDays(c.daysLeft);
                                  setRateFee(c.terms.feePerDayLeft);
                                } else if (c.terms.kind === 'swap') {
                                  setRateDays(c.daysLeft);
                                  setRateFee(c.terms.feePerDayLeft);
                                }
                              }}
                            >
                              New rate
                            </button>
                          )}
                          <button
                            type="button"
                            className="scf-btn scf-btn-ghost scf-btn-sm w-full"
                            disabled={busy || me.finalized}
                            onClick={() => onAction({ type: 'cancelContract', contractId: c.id })}
                          >
                            Cancel (${c.cancelFee ?? 0})
                          </button>
                        </>
                      )}
                    </div>
                  }
                />
              );
            })}

            {freeContractSlots > 0 && (
              <EmptyCardSlot
                label={
                  freeContractSlots === 1
                    ? '1 free slot'
                    : `${freeContractSlots} free slots`
                }
              />
            )}
          </div>
        </section>
      </div>

      {/* Right sticky New Contract form */}
      <aside className="lg:col-span-4 lg:sticky lg:top-[84px]">
        <div className="scf-panel p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span style={{ color: 'var(--ctr-accent)' }}>
                <ContractEmptyArt kind="new" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold leading-tight">New contract</h2>
                <p className="text-[13px] text-[var(--muted)]">
                  Posted anonymously. Offers arrive tomorrow night.
                </p>
              </div>
            </div>
            <span className="scf-badge scf-badge-contract shrink-0">
              {me.openPostsCount}/{GAME_CONSTANTS.MAX_OPEN_POSTS}
            </span>
          </div>

          <form onSubmit={handlePostContract} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-[14px]">
              Type
              <select
                className="scf-select"
                value={cType}
                onChange={(e) => setCType(e.target.value as ContractType)}
              >
                <option value="supply">Supply</option>
                <option value="swap">Swap</option>
                <option value="loan">Loan</option>
                <option value="iou">IOU</option>
              </select>
            </label>

            {cType === 'supply' && (
              <>
                <label className="flex flex-col gap-1 text-[14px]">
                  Side
                  <select
                    className="scf-select"
                    value={supplySeller}
                    onChange={(e) => setSupplySeller(e.target.value as 'seller' | 'buyer')}
                  >
                    <option value="seller">I&apos;m selling</option>
                    <option value="buyer">I&apos;m buying</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[14px]">
                  Material
                  <select
                    className="scf-select"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value as MaterialId)}
                  >
                    {ALL_MATERIALS.map((m) => (
                      <option key={m} value={m}>{MATERIAL_META[m].name}</option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[14px]">
                    Units/day
                    <input
                      type="number"
                      min={1}
                      max={10}
                      className="scf-input"
                      value={qty}
                      onChange={(e) => setQty(Number(e.target.value))}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[14px]">
                    $/day
                    <input
                      type="number"
                      min={0}
                      max={500}
                      className="scf-input"
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                    />
                  </label>
                </div>
              </>
            )}

            {cType === 'swap' && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[14px]">
                    I send
                    <select
                      className="scf-select"
                      value={material}
                      onChange={(e) => setMaterial(e.target.value as MaterialId)}
                    >
                      {ALL_MATERIALS.map((m) => (
                        <option key={m} value={m}>{MATERIAL_META[m].name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[14px]">
                    Qty/day
                    <input type="number" min={1} max={10} className="scf-input" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[14px]">
                    I get
                    <select
                      className="scf-select"
                      value={otherMaterial}
                      onChange={(e) => setOtherMaterial(e.target.value as MaterialId)}
                    >
                      {ALL_MATERIALS.map((m) => (
                        <option key={m} value={m}>{MATERIAL_META[m].name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[14px]">
                    Qty/day
                    <input type="number" min={1} max={10} className="scf-input" value={otherQty} onChange={(e) => setOtherQty(Number(e.target.value))} />
                  </label>
                </div>
              </>
            )}

            {cType === 'loan' && (
              <>
                <label className="flex flex-col gap-1 text-[14px]">
                  Side
                  <select className="scf-select" value={loanSide} onChange={(e) => setLoanSide(e.target.value as 'lender' | 'borrower')}>
                    <option value="lender">I&apos;m lending</option>
                    <option value="borrower">I&apos;m borrowing</option>
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[14px]">
                    Principal $
                    <input type="number" min={0} max={500} className="scf-input" value={price} onChange={(e) => setPrice(Number(e.target.value))} />
                  </label>
                  <label className="flex flex-col gap-1 text-[14px]">
                    Repay $
                    <input type="number" min={0} max={500} className="scf-input" value={repayment} onChange={(e) => setRepayment(Number(e.target.value))} />
                  </label>
                </div>
              </>
            )}

            {cType === 'iou' && (
              <>
                <label className="flex flex-col gap-1 text-[14px]">
                  Side
                  <select className="scf-select" value={iouSide} onChange={(e) => setIouSide(e.target.value as 'giver' | 'debtor')}>
                    <option value="giver">I give up-front</option>
                    <option value="debtor">I owe goods</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[14px]">
                  Up-front kind
                  <select className="scf-select" value={iouUpfrontKind} onChange={(e) => setIouUpfrontKind(e.target.value as 'cash' | 'goods')}>
                    <option value="cash">Cash</option>
                    <option value="goods">Goods</option>
                  </select>
                </label>
                {iouUpfrontKind === 'cash' ? (
                  <label className="flex flex-col gap-1 text-[14px]">
                    Up-front $
                    <input type="number" min={0} max={500} className="scf-input" value={price} onChange={(e) => setPrice(Number(e.target.value))} />
                  </label>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="flex flex-col gap-1 text-[14px]">
                      Material
                      <select className="scf-select" value={material} onChange={(e) => setMaterial(e.target.value as MaterialId)}>
                        {ALL_MATERIALS.map((m) => (
                          <option key={m} value={m}>{MATERIAL_META[m].name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[14px]">
                      Qty
                      <input type="number" min={1} max={10} className="scf-input" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
                    </label>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[14px]">
                    Owed mat.
                    <select className="scf-select" value={otherMaterial} onChange={(e) => setOtherMaterial(e.target.value as MaterialId)}>
                      {ALL_MATERIALS.map((m) => (
                        <option key={m} value={m}>{MATERIAL_META[m].name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[14px]">
                    Owed qty
                    <input type="number" min={1} max={10} className="scf-input" value={otherQty} onChange={(e) => setOtherQty(Number(e.target.value))} />
                  </label>
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[14px]">
                Days (1–5)
                <input type="number" min={1} max={5} className="scf-input" value={days} onChange={(e) => setDays(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1 text-[14px]">
                Fee/day $
                <input type="number" min={0} max={20} className="scf-input" value={fee} onChange={(e) => setFee(Number(e.target.value))} />
              </label>
            </div>

            <button
              type="submit"
              className="scf-btn scf-btn-primary py-2.5 mt-1 w-full"
              disabled={busy || me.finalized || me.openPostsCount >= GAME_CONSTANTS.MAX_OPEN_POSTS}
            >
              Post contract
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
