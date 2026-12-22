'use client';

import React, { useState } from 'react';
import {
  ADVANCED_MATERIALS,
  COMPANIES,
  EVENT_BY_ID,
  GAME_CONSTANTS,
  MACHINE_BY_ID,
  MACHINE_TYPE_LABELS,
  MATERIAL_META,
  ORDER_BY_ID,
  PRODUCT_MATERIALS,
  RAW_MATERIALS,
  UPGRADE_DEFS,
  describeMachineRecipe,
} from '@/engine';
import { MaterialChip, OrderGameCard } from './BoardTickets';
import { CardWithControls, GameCard } from './GameCard';
import { playSwitchToggle, playTabSwitch } from '@/lib/soundEffects';

interface GuidedWalkthroughProps {
  onScrollToPlay?: () => void;
}

const SLIDE_META = [
  { id: 'goal', short: '1. Goal', title: 'Goal & Materials', zone: '' },
  { id: 'start', short: '2. Start', title: 'Company & Starting Crate', zone: 'scf-zone-upgrade' },
  { id: 'rounds', short: '3. Rounds', title: 'Night, Reveal & Day', zone: 'scf-zone-order' },
  { id: 'factory', short: '4. Factory', title: 'Running Machines', zone: 'scf-zone-machine' },
  { id: 'orders', short: '5. Orders', title: 'Orders & Tiebreaks', zone: 'scf-zone-order' },
  { id: 'market', short: '6. Market', title: 'Market, Upgrades & Deeds', zone: 'scf-zone-upgrade' },
  { id: 'deals', short: '7. Deals', title: 'Anonymous Deals', zone: 'scf-zone-contract' },
  { id: 'events', short: '8. Events', title: 'Events & Winning', zone: 'scf-zone-event' },
] as const;

type DemoRun = 'off' | 'once' | 'twice';

export function GuidedWalkthrough({ onScrollToPlay }: GuidedWalkthroughProps) {
  const [step, setStep] = useState(0);
  const [demoRun, setDemoRun] = useState<DemoRun>('off');

  const total = SLIDE_META.length;
  const current = SLIDE_META[step];
  const progressPct = Math.round(((step + 1) / total) * 100);

  const furnace = MACHINE_BY_ID[1];
  const smallCoalMine = MACHINE_BY_ID[43];
  const overdrive = UPGRADE_DEFS.overdrive;
  const drawbridge = ORDER_BY_ID[37];
  const powerCut = EVENT_BY_ID.power_cut;
  const steelworks = COMPANIES.steelworks;

  const goPrev = () => {
    setStep((s) => {
      if (s > 0) playTabSwitch();
      return Math.max(0, s - 1);
    });
  };
  const goNext = () => {
    setStep((s) => {
      if (s < total - 1) playTabSwitch();
      return Math.min(total - 1, s + 1);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    }
  };

  const demoStatus =
    demoRun === 'off'
      ? { label: 'Idle tomorrow', detail: '0 iron + 0 coal → 0 steel' }
      : demoRun === 'once'
      ? { label: 'Runs 1× tomorrow', detail: '1 iron + 1 coal → +1 steel' }
      : { label: 'Runs 2× tomorrow', detail: '2 iron + 2 coal → +2 steel' };

  return (
    <div
      className="scf-panel p-4 sm:p-5 flex flex-col gap-4 outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]"
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="Guided walkthrough slideshow"
      onKeyDown={handleKeyDown}
    >
      {/* Top walkthrough header & step pills */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
            Guided walkthrough · Step {step + 1} of {total}
          </p>
          <span className="scf-badge font-display">{current.short}</span>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Walkthrough steps">
          {SLIDE_META.map((slide, idx) => {
            const active = idx === step;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (idx !== step) playTabSwitch();
                  setStep(idx);
                }}
                className={`rounded-full px-3 py-1 text-[12.5px] font-semibold border cursor-pointer transition whitespace-nowrap ${
                  active
                    ? 'bg-[var(--ink)] text-[var(--card)] border-[var(--ink)]'
                    : 'bg-[var(--table)] text-[var(--ink)] border-[var(--rule)] hover:border-[var(--ink)]'
                }`}
              >
                {slide.short}
              </button>
            );
          })}
        </div>

        {/* Thin progress track */}
        <div
          className="h-1.5 w-full rounded-full overflow-hidden"
          style={{ background: 'var(--subtle-bg)' }}
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{ width: `${progressPct}%`, background: 'var(--ink)' }}
          />
        </div>
      </div>

      {/* Slide stage */}
      <div
        className={`rounded-xl border p-4 sm:p-5 min-h-[340px] flex flex-col justify-center ${
          current.zone ? `scf-zone ${current.zone}` : ''
        }`}
        style={
          current.zone
            ? undefined
            : { background: 'var(--table)', borderColor: 'var(--rule)' }
        }
        aria-live="polite"
      >
        {/* Slide 1: Goal & Materials */}
        {step === 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-6 flex flex-col gap-3">
              <h3 className="font-display text-2xl font-bold tracking-tight">{current.title}</h3>
              <p className="text-[14.5px] leading-relaxed">
                Run a factory for <strong>15 rounds</strong>. Dig raw ores, process them into
                products and advanced goods, and fill orders for points and cash.{' '}
                <strong>Most points wins.</strong>
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="scf-badge">3–4 players</span>
                <span className="scf-badge">Simultaneous turns</span>
                <span className="scf-badge scf-badge-upgrade">${GAME_CONSTANTS.STARTING_CASH} start</span>
                <span className="scf-badge scf-badge-event">+$20–$60 / day</span>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-2.5">
              <div
                className="rounded-xl border p-3 flex flex-col gap-1.5"
                style={{ background: 'var(--raw-bg)', borderColor: 'var(--raw-border)' }}
              >
                <div className="flex items-center justify-between text-[12.5px] font-bold" style={{ color: 'var(--raw-accent)' }}>
                  <span>1. RAW ORES</span>
                  <span>$10 each</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {RAW_MATERIALS.map((mat) => (
                    <MaterialChip key={mat} materialId={mat} label={MATERIAL_META[mat].name} />
                  ))}
                </div>
              </div>

              <div className="text-center text-[13px] font-bold text-[var(--muted)]" aria-hidden="true">
                ↓ refined by Pass 1 machines
              </div>

              <div
                className="rounded-xl border p-3 flex flex-col gap-1.5"
                style={{ background: 'var(--prd-bg)', borderColor: 'var(--prd-border)' }}
              >
                <div className="flex items-center justify-between text-[12.5px] font-bold" style={{ color: 'var(--prd-accent)' }}>
                  <span>2. PRODUCTS</span>
                  <span>$40 each</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRODUCT_MATERIALS.map((mat) => (
                    <MaterialChip key={mat} materialId={mat} label={MATERIAL_META[mat].name} />
                  ))}
                </div>
              </div>

              <div className="text-center text-[13px] font-bold text-[var(--muted)]" aria-hidden="true">
                ↓ upgraded by Pass 2 machines
              </div>

              <div
                className="rounded-xl border p-3 flex flex-col gap-1.5"
                style={{ background: 'var(--adv-bg)', borderColor: 'var(--adv-border)' }}
              >
                <div className="flex items-center justify-between text-[12.5px] font-bold" style={{ color: 'var(--adv-accent)' }}>
                  <span>3. ADVANCED GOODS</span>
                  <span>$80 each · 2× pts</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ADVANCED_MATERIALS.map((mat) => (
                    <MaterialChip key={mat} materialId={mat} label={MATERIAL_META[mat].name} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Slide 2: Company & Starting Crate */}
        {step === 1 && (
          <div className="flex flex-col lg:flex-row gap-5 items-center">
            <div className="flex-1 flex flex-col gap-3 min-w-0">
              <h3 className="font-display text-2xl font-bold tracking-tight" style={{ color: 'var(--upg-accent)' }}>
                {current.title}
              </h3>
              <p className="text-[14.5px] leading-relaxed">
                You are dealt one random company — like <strong>{steelworks.name}</strong> — with
                two mines (<strong>+3/day</strong> each), one starting machine,{' '}
                <strong>${GAME_CONSTANTS.STARTING_CASH}</strong>, 2 units of your product, and a
                private order.
              </p>
              <p className="text-[14px] text-[var(--muted)]">
                Before Night 1, everyone secretly picks <strong>1 starting crate</strong>:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px]">
                <div className="rounded-lg border border-[var(--upg-border)] bg-[var(--card)] p-3">
                  <div className="font-display font-bold mb-0.5">Extra goods</div>
                  <p className="text-[var(--muted)] leading-snug">
                    1 of each product your company doesn’t make.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--upg-border)] bg-[var(--card)] p-3">
                  <div className="font-display font-bold mb-0.5">Extra machine</div>
                  <p className="text-[var(--muted)] leading-snug">
                    Another starter machine + ${GAME_CONSTANTS.CRATE_EXTRA_MACHINE_CASH}.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--upg-border)] bg-[var(--card)] p-3">
                  <div className="font-display font-bold mb-0.5">Extra mine</div>
                  <p className="text-[var(--muted)] leading-snug">
                    +{GAME_CONSTANTS.CRATE_EXTRA_MINE_OUTPUT}/day of a raw ore you don’t mine.
                  </p>
                </div>
              </div>
            </div>

            <div className="shrink-0">
              <GameCard
                topLeft={MACHINE_TYPE_LABELS[furnace.type]}
                markKind="machine"
                art="furnace"
                name={furnace.name}
                rule={describeMachineRecipe(furnace)}
                footerLeft="Starts Off"
                footerRight="Slot 1"
              />
            </div>
          </div>
        )}

        {/* Slide 3: Night, Reveal & Day */}
        {step === 2 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-2xl font-bold tracking-tight" style={{ color: 'var(--ord-accent)' }}>
                {current.title}
              </h3>
              <span className="scf-badge scf-badge-order">No Day 15 — plan ahead!</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div className="rounded-xl border border-[var(--ord-border)] bg-[var(--card)] p-4 flex flex-col gap-2">
                <span className="scf-badge scf-badge-order self-start">1. Night</span>
                <p className="font-display font-bold text-[16px]">Plan in secret</p>
                <p className="text-[13.5px] text-[var(--muted)] leading-snug">
                  Pick 1 order, pick 1 market card or deed, toggle machines, trade with the vendor,
                  and post or accept deals. Press <strong>Finalize</strong> when ready.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--ord-border)] bg-[var(--card)] p-4 flex flex-col gap-2">
                <span className="scf-badge scf-badge-order-solid self-start">2. Reveal</span>
                <p className="font-display font-bold text-[16px]">Resolve together</p>
                <p className="text-[13.5px] text-[var(--muted)] leading-snug">
                  Once everyone finalizes: new deals are signed, orders are filled, cards are
                  bought, and the market rows shift left.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--upg-border)] bg-[var(--card)] p-4 flex flex-col gap-2">
                <span className="scf-badge scf-badge-upgrade self-start">3. Day</span>
                <p className="font-display font-bold text-[16px]">Factory runs automatically</p>
                <p className="text-[13.5px] text-[var(--muted)] leading-snug">
                  Mines dig, machines run (Pass 1 then Pass 2), deals deliver, and everyone gets a
                  shared random <strong>+$20–$60</strong> payout.
                </p>
              </div>
            </div>

            <p className="text-[13.5px] rounded-lg border border-dashed border-[var(--ord-border)] bg-[var(--card)] px-3.5 py-2 font-medium">
              The game ends right after the <strong>Round 15 Reveal</strong>. There is no Day 15,
              so produce your final order goods by Day 14.
            </p>
          </div>
        )}

        {/* Slide 4: Running Machines (Interactive Demo!) */}
        {step === 3 && (
          <div className="flex flex-col lg:flex-row gap-5 items-center">
            <div className="flex-1 flex flex-col gap-3 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-2xl font-bold tracking-tight" style={{ color: 'var(--mch-accent)' }}>
                  {current.title}
                </h3>
                <span className="scf-badge scf-badge-machine">Try the toggle →</span>
              </div>
              <p className="text-[14.5px] leading-relaxed">
                Every machine starts set to <strong>Off</strong> — turn on the ones you want to
                run. Machines that use only raw ores (<strong>Pass 1</strong>) always run before
                machines that use products (<strong>Pass 2</strong>).
              </p>
              <p className="text-[13.5px] text-[var(--muted)] leading-relaxed">
                You have <strong>{GAME_CONSTANTS.BASE_MACHINE_SLOTS} machine slots</strong>. Mine
                cards (<strong>+2/day</strong> or <strong>+1/day</strong>) take{' '}
                <strong>no slot</strong> and dig every day automatically.
              </p>

              <div
                className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-[13.5px]"
                style={{ background: 'var(--card)', borderColor: 'var(--mch-border)' }}
              >
                <span
                  className={
                    demoRun === 'off' ? 'scf-badge scf-badge-machine' : 'scf-badge scf-badge-upgrade'
                  }
                >
                  {demoStatus.label}
                </span>
                <span className="font-medium">{demoStatus.detail}</span>
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap justify-center gap-4 shrink-0">
              <CardWithControls
                card={
                  <GameCard
                    topLeft={MACHINE_TYPE_LABELS[furnace.type]}
                    markKind="machine"
                    art="furnace"
                    name={furnace.name}
                    rule={describeMachineRecipe(furnace)}
                    footerLeft="Pass 1"
                    footerRight="Slot 1"
                    picked={demoRun !== 'off'}
                  />
                }
                controls={
                  <div
                    className="scf-segmented"
                    style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
                    role="group"
                    aria-label="Demo Furnace run setting"
                  >
                    {(['off', 'once', 'twice'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={demoRun === mode ? 'is-active' : ''}
                        onClick={() => {
                          playSwitchToggle(mode === 'off' ? 0 : mode === 'once' ? 1 : 2);
                          setDemoRun(mode);
                        }}
                      >
                        {mode === 'off' ? 'Off' : mode === 'once' ? 'Once' : 'Twice'}
                      </button>
                    ))}
                  </div>
                }
              />

              <GameCard
                topLeft={MACHINE_TYPE_LABELS[smallCoalMine.type]}
                markKind="machine"
                markFilled
                art="mine"
                name={smallCoalMine.name}
                rule={describeMachineRecipe(smallCoalMine)}
                footerLeft="No slot"
                footerRight="$40"
              />
            </div>
          </div>
        )}

        {/* Slide 5: Orders & Tiebreaks */}
        {step === 4 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-6 flex flex-col gap-3">
              <h3 className="font-display text-2xl font-bold tracking-tight" style={{ color: 'var(--ord-accent)' }}>
                {current.title}
              </h3>
              <p className="text-[14.5px] leading-relaxed">
                Pick <strong>1 order per night</strong> if you already have its goods. Orders pay{' '}
                <strong>$95</strong> (2 pts) up to <strong>$290</strong> (6 pts); advanced goods
                count double.
              </p>
              <ul className="list-disc pl-5 text-[13.5px] flex flex-col gap-1">
                <li>
                  <strong>Public orders:</strong> 3 shared cards (2 small, 1 big). Anyone can pick
                  them.
                </li>
                <li>
                  <strong>Private order:</strong> guaranteed fill, scores <strong>1 pt less</strong>.
                </li>
              </ul>
              <div className="rounded-lg border border-[var(--ord-border)] bg-[var(--card)] px-3.5 py-2.5 text-[13px]">
                <strong>Tiebreak catch-up:</strong> Same card or order?{' '}
                <strong>Ana (4 pts)</strong> beats <strong>Sam (6 pts)</strong>. Ties flip a coin;
                the loser keeps their goods or cash.
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col items-center gap-2">
              <span
                className="text-[12px] font-semibold uppercase tracking-wide"
                style={{ color: 'var(--ord-accent)' }}
              >
                Example big public order
              </span>
              <OrderGameCard order={drawbridge} variant="big" slotLabel="C" />
            </div>
          </div>
        )}

        {/* Slide 6: Market, Upgrades & Deeds */}
        {step === 5 && (
          <div className="flex flex-col lg:flex-row gap-5 items-center">
            <div className="flex-1 flex flex-col gap-3 min-w-0">
              <h3 className="font-display text-2xl font-bold tracking-tight" style={{ color: 'var(--upg-accent)' }}>
                {current.title}
              </h3>
              <p className="text-[14.5px] leading-relaxed">
                You get <strong>1 card pick per night</strong> across machines, upgrades, or deeds.
                Cards slide left toward cheaper prices every round!
              </p>
              <div className="flex flex-wrap gap-1.5 items-center text-[12.5px] font-display font-bold">
                {GAME_CONSTANTS.MACHINE_ROW_PRICES.map((p) => (
                  <span
                    key={p}
                    className="rounded-full border px-2.5 py-0.5"
                    style={{
                      background: p === 40 ? 'var(--upg-pill)' : 'var(--card)',
                      borderColor: 'var(--upg-border)',
                      color: 'var(--upg-accent)',
                    }}
                  >
                    ${p}
                  </span>
                ))}
                <span className="font-sans font-medium text-[var(--muted)]">
                  ← 1 or 2 leftmost pushed out daily
                </span>
              </div>
              <ul className="list-disc pl-5 text-[13.5px] flex flex-col gap-1">
                <li>
                  <strong>Upgrades:</strong> 3 cards ($40 / $50 / $60) — attach to machines or
                  boost your whole factory.
                </li>
                <li>
                  <strong>Deeds:</strong> $100, $130, $160, $190, $220 (1 pt each, max 5, safe).
                </li>
                <li>
                  <strong>Vendor:</strong> instant raw ores at ${GAME_CONSTANTS.VENDOR_RAW_PRICE}{' '}
                  (up to {GAME_CONSTANTS.VENDOR_RAW_LIMIT}/night); buys anything at half value.
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap justify-center gap-3.5 shrink-0">
              <GameCard
                topLeft="Upgrade"
                markKind="upgrade"
                art="overdrive"
                name={overdrive.name}
                rule={overdrive.effect}
                footerLeft="Machine"
                footerRight="$50"
              />
              <GameCard
                topLeft="Deed"
                markKind="deed"
                markFilled
                art="deed"
                name="Deed"
                rule="Worth 1 point. Never taken away. Max 5."
                footerLeft="1 of 5"
                footerRight="$100"
              />
            </div>
          </div>
        )}

        {/* Slide 7: Anonymous Deals */}
        {step === 6 && (
          <div className="flex flex-col lg:flex-row gap-5 items-center">
            <div className="flex-1 flex flex-col gap-3 min-w-0">
              <h3 className="font-display text-2xl font-bold tracking-tight" style={{ color: 'var(--ctr-accent)' }}>
                {current.title}
              </h3>
              <p className="text-[14.5px] leading-relaxed">
                Post anonymous <strong>Supply</strong>, <strong>Swap</strong>, <strong>Loan</strong>
                , or <strong>IOU</strong> deals (up to 3 active at once). You never see who is on
                the other side.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[13px]">
                <div className="rounded-lg border border-[var(--ctr-border)] bg-[var(--card)] p-2.5">
                  <div className="font-display font-bold">Night 1</div>
                  <p className="text-[var(--muted)] leading-snug">Post deal; rivals send offers.</p>
                </div>
                <div className="rounded-lg border border-[var(--ctr-border)] bg-[var(--card)] p-2.5">
                  <div className="font-display font-bold">Night 2</div>
                  <p className="text-[var(--muted)] leading-snug">Accept your favorite offer.</p>
                </div>
                <div className="rounded-lg border border-[var(--ctr-border)] bg-[var(--card)] p-2.5">
                  <div className="font-display font-bold">Each Day</div>
                  <p className="text-[var(--muted)] leading-snug">Auto-delivers at end of day.</p>
                </div>
              </div>
              <p className="text-[13.5px] text-[var(--muted)]">
                Breaking a deal charges <strong>fee × days left</strong>, even below $0. While below
                $0, you cannot buy anything.
              </p>
            </div>

            <div className="shrink-0">
              <GameCard
                topLeft="Supply"
                markKind="contract"
                art="supply"
                name="Supply"
                rule="Selling 3 coal a day, $33 a day, fee $10"
                footerLeft="Market"
                footerRight="4 days"
              />
            </div>
          </div>
        )}

        {/* Slide 8: Events & Winning */}
        {step === 7 && (
          <div className="flex flex-col lg:flex-row gap-5 items-center">
            <div className="flex-1 flex flex-col gap-3 min-w-0">
              <h3 className="font-display text-2xl font-bold tracking-tight" style={{ color: 'var(--ev-accent)' }}>
                {current.title}
              </h3>
              <p className="text-[14.5px] leading-relaxed">
                From <strong>Round 3</strong>, one global event applies for a few rounds. The{' '}
                <strong>Events timeline</strong> on the Public tab previews what is active now and
                the next two coming.
              </p>

              <div className="grid grid-cols-3 gap-1.5 text-[12.5px] font-display font-bold">
                <div
                  className="rounded-lg border border-dashed px-2.5 py-2 text-center"
                  style={{ borderColor: 'var(--ev-border)', color: 'var(--ev-accent)' }}
                >
                  Calm · D1–2
                </div>
                <div
                  className="rounded-lg border-l-4 border px-2.5 py-2 text-center"
                  style={{
                    background: 'var(--vnd-pill)',
                    borderColor: 'var(--vnd-border)',
                    borderLeftColor: 'var(--vnd-accent)',
                    color: 'var(--vnd-accent)',
                  }}
                >
                  Power cut · D3–5
                </div>
                <div
                  className="rounded-lg border-l-4 border px-2.5 py-2 text-center"
                  style={{
                    background: 'var(--upg-pill)',
                    borderColor: 'var(--upg-border)',
                    borderLeftColor: 'var(--upg-accent)',
                    color: 'var(--upg-accent)',
                  }}
                >
                  Rush · D6–8
                </div>
              </div>

              <div className="rounded-xl border-[1.5px] border-[var(--ink)] bg-[var(--card)] p-3.5 text-[13.5px]">
                <strong className="font-display">Winning:</strong> After the Round 15 Reveal, the
                player with the <strong>most points</strong> wins (tiebreak: most cash, then shared
                win).
              </div>
            </div>

            <div className="shrink-0">
              <GameCard
                topLeft="Event"
                markKind="event"
                markFilled
                art="event_power"
                name={powerCut.name}
                rule={powerCut.effect}
                footerLeft="Rd 3"
                footerRight={`${powerCut.rounds} rds`}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Previous / Dots / Next controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="button"
          className="scf-btn scf-btn-sm"
          disabled={step === 0}
          onClick={goPrev}
        >
          ← Previous
        </button>

        <div className="flex items-center gap-1.5" aria-label="Slide indicators">
          {SLIDE_META.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`Go to ${slide.title}`}
              aria-current={idx === step ? 'step' : undefined}
              onClick={() => setStep(idx)}
              className="rounded-full transition-all cursor-pointer border-0 p-0"
              style={{
                width: idx === step ? 22 : 9,
                height: 9,
                background: idx === step ? 'var(--ink)' : 'var(--rule)',
              }}
            />
          ))}
        </div>

        {step < total - 1 ? (
          <button
            type="button"
            className="scf-btn scf-btn-primary scf-btn-sm"
            onClick={goNext}
          >
            Next →
          </button>
        ) : (
          <button
            type="button"
            className="scf-btn scf-btn-primary scf-btn-sm"
            onClick={() => onScrollToPlay?.()}
          >
            Host or join a game ↑
          </button>
        )}
      </div>
    </div>
  );
}
