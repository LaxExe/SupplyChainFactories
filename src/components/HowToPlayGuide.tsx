'use client';

import React from 'react';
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
import { MaterialChip, OrderTicket } from './BoardTickets';
import { GameCard } from './GameCard';
import { GuidedWalkthrough } from './GuidedWalkthrough';

export function HowToPlayGuide({ onScrollToPlay }: { onScrollToPlay?: () => void } = {}) {
  const steelworks = COMPANIES.steelworks;
  const furnace = MACHINE_BY_ID[1];
  const copperMine = MACHINE_BY_ID[39];
  const overdrive = UPGRADE_DEFS.overdrive;
  const drawbridge = ORDER_BY_ID[37];
  const powerCut = EVENT_BY_ID.power_cut;

  return (
    <section
      id="how-to-play"
      aria-labelledby="how-to-play-heading"
      className="w-full max-w-5xl mx-auto flex flex-col gap-6 scroll-mt-6"
    >
      {/* Editorial section header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--rule)] pb-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
            How to play · Quick reference
          </p>
          <h2 id="how-to-play-heading" className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            SupplyChainFactories rules
          </h2>
        </div>
        <p className="text-[13px] text-[var(--muted)]">
          3–4 players · 15 rounds · simultaneous turns
        </p>
      </div>

      {/* Interactive 8-slide guided walkthrough */}
      <GuidedWalkthrough onScrollToPlay={onScrollToPlay} />

      <div className="flex items-center gap-3 pt-2">
        <h3 className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
          Full rules reference
        </h3>
        <div className="flex-1 border-t border-dashed border-[var(--rule)]" aria-hidden="true" />
      </div>

      {/* 1. Goal & Materials */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="scf-panel p-5 lg:col-span-5 flex flex-col gap-3">
          <h3 className="font-display text-lg font-bold">Goal</h3>
          <p className="text-[14px] leading-relaxed">
            You run a factory. You dig raw materials, turn them into goods with machines, and
            deliver those goods to orders for points and cash. After <strong>15 rounds</strong>,
            the player with the most points wins.
          </p>
          <p className="text-[14px] leading-relaxed text-[var(--muted)]">
            The game is for 3–4 players, each on their own computer. Everyone plays at the same
            time, so there’s no waiting for turns.
          </p>
        </div>

        <div className="scf-panel p-5 lg:col-span-7 flex flex-col gap-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-bold">Materials</h3>
            <span className="text-[13px] text-[var(--muted)]">
              Each tier is made from the one below · no storage limit
            </span>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-semibold">Raw · worth ${GAME_CONSTANTS.MATERIAL_VALUES.raw}</span>
                <span className="text-[var(--muted)]">Comes from mines</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {RAW_MATERIALS.map((mat) => (
                  <MaterialChip key={mat} materialId={mat} label={MATERIAL_META[mat].name} />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-semibold">Products · worth ${GAME_CONSTANTS.MATERIAL_VALUES.product}</span>
                <span className="text-[var(--muted)]">Made from raw materials</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRODUCT_MATERIALS.map((mat) => (
                  <MaterialChip key={mat} materialId={mat} label={MATERIAL_META[mat].name} />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-semibold">Advanced · worth ${GAME_CONSTANTS.MATERIAL_VALUES.advanced}</span>
                <span className="text-[var(--muted)]">Usually made from products</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ADVANCED_MATERIALS.map((mat) => (
                  <MaterialChip key={mat} materialId={mat} label={MATERIAL_META[mat].name} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Your start & starting crates */}
      <div className="scf-panel p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-bold">Your start</h3>
          <span className="text-[13px] text-[var(--muted)]">
            ${GAME_CONSTANTS.STARTING_CASH} cash · {GAME_CONSTANTS.STARTING_PRODUCT_QTY} product · 1 private order
          </span>
        </div>
        <p className="text-[14px] leading-relaxed">
          You’re dealt one of four companies at random. It decides your two mines (
          {GAME_CONSTANTS.STARTING_MINE_OUTPUT} raw materials a day each) and your starting
          machine, which turns those two raw materials into your company’s product. For example,{' '}
          <strong>{steelworks.name}</strong> mines{' '}
          {steelworks.mines.map((m) => MATERIAL_META[m].name.toLowerCase()).join(' and ')}, and its{' '}
          <strong>{furnace.name}</strong> turns them into{' '}
          {MATERIAL_META[steelworks.startingProduct].name.toLowerCase()}.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl border border-[var(--rule)] bg-[var(--table)] p-3.5 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="scf-badge scf-badge-solid">Crate</span>
              <span className="font-display font-bold text-[15px]">Extra goods</span>
            </div>
            <p className="text-[13px] text-[var(--muted)]">
              1 of each product your company doesn’t make.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--rule)] bg-[var(--table)] p-3.5 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="scf-badge scf-badge-solid">Crate</span>
              <span className="font-display font-bold text-[15px]">Extra machine</span>
            </div>
            <p className="text-[13px] text-[var(--muted)]">
              Another company’s starting machine, plus ${GAME_CONSTANTS.CRATE_EXTRA_MACHINE_CASH}.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--rule)] bg-[var(--table)] p-3.5 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="scf-badge scf-badge-solid">Crate</span>
              <span className="font-display font-bold text-[15px]">Extra mine</span>
            </div>
            <p className="text-[13px] text-[var(--muted)]">
              +{GAME_CONSTANTS.CRATE_EXTRA_MINE_OUTPUT} a day of a raw material you don’t mine.
            </p>
          </div>
        </div>
        <p className="text-[13px] text-[var(--muted)] -mt-1">
          Before round 1, everyone secretly picks one starting crate.
        </p>
      </div>

      {/* 3. How a round works & The night */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="scf-panel p-5 lg:col-span-6 flex flex-col gap-3.5">
          <h3 className="font-display text-lg font-bold">How a round works</h3>
          <ol className="flex flex-col gap-2.5 text-[14px] leading-snug">
            <li className="rounded-lg border border-[var(--rule)] bg-[var(--table)] px-3.5 py-2.5">
              <span className="font-display font-bold">1. Night.</span> Everyone plans in secret at
              the same time. Press <strong>Finalize</strong> when done; undo until the last player
              finalizes.
            </li>
            <li className="rounded-lg border border-[var(--rule)] bg-[var(--table)] px-3.5 py-2.5">
              <span className="font-display font-bold">2. Reveal.</span> Results show in order:
              new deals are signed, then orders are filled, then cards are bought.
            </li>
            <li className="rounded-lg border border-[var(--rule)] bg-[var(--table)] px-3.5 py-2.5">
              <span className="font-display font-bold">3. Day.</span> Your factory runs by itself:
              mines dig, machines make goods, deals deliver, and everyone receives a random{' '}
              <strong>+$20–$60</strong> daily payout. Next night opens with a report.
            </li>
          </ol>
          <p className="text-[13px] rounded-lg border border-dashed border-[var(--ink)] px-3 py-2 font-medium">
            The game ends after the round 15 reveal. There’s no day 15, so plan your last goods for
            night 15 ahead of time.
          </p>
        </div>

        <div className="scf-panel p-5 lg:col-span-6 flex flex-col gap-3.5">
          <h3 className="font-display text-lg font-bold">The night</h3>
          <p className="text-[13px] text-[var(--muted)] -mt-1">During the night you can:</p>
          <ul className="flex flex-col gap-2 text-[14px] leading-snug list-disc pl-5">
            <li>
              <strong>Pick 1 order to fill.</strong> You must already have all the goods it needs.
            </li>
            <li>
              <strong>Pick 1 card:</strong> a machine, an upgrade or a deed. You must already have
              the cash.
            </li>
            <li>
              <strong>Set your machines</strong> for tomorrow.
            </li>
            <li>
              <strong>Attach upgrades</strong> to machines, or <strong>throw away</strong> a
              machine you don’t want.
            </li>
            <li>
              <strong>Buy or sell</strong> with the vendor.
            </li>
            <li>
              <strong>Make deals</strong> with other players.
            </li>
          </ul>
          <p className="text-[13px] text-[var(--muted)] mt-auto">
            Order goods and card cash are set aside once picked, so you can’t sell or spend them
            elsewhere that night.
          </p>
        </div>
      </div>

      {/* 4. Machines and production (with real example cards) */}
      <div
        id="htp-machines"
        className="scf-zone scf-zone-machine p-5 flex flex-col lg:flex-row gap-5 items-start scroll-mt-6"
      >
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-xl font-bold">Machines and production</h3>
            <span className="scf-badge">{GAME_CONSTANTS.BASE_MACHINE_SLOTS} slots</span>
          </div>
          <p className="text-[14px] leading-relaxed">
            Every machine has a recipe, like <em>1 iron ore + 1 coal → 1 steel</em>. Each time it
            runs, it takes the inputs from your stock and adds the outputs. If you run out of
            inputs, it stops.
          </p>
          <p className="text-[14px] leading-relaxed">
            At night, set each machine to <strong>Off</strong>, <strong>Once</strong> or{' '}
            <strong>Twice</strong>. The setting stays until you change it. Turning a machine off
            saves its materials for something else.
          </p>
          <p className="text-[14px] leading-relaxed">
            You never arrange your machines. Each day, machines that use only raw materials run
            first (<strong>Pass 1</strong>), then machines that use products (<strong>Pass 2</strong>
            ) — so steel made in the morning can become cable the same day.
          </p>
          <p className="text-[14px] leading-relaxed">
            Every machine starts set to <strong>Off</strong> — including your starting machine and
            newly bought machines — so turn on the ones you want to run. If your{' '}
            {GAME_CONSTANTS.BASE_MACHINE_SLOTS} slots are full, throw one away first (free, nothing
            back). <strong>Mine cards</strong> are different: they add +2 or +1 a day of a raw
            material and don’t take a slot.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap justify-center gap-3.5 shrink-0 w-full lg:w-auto">
          <GameCard
            topLeft={MACHINE_TYPE_LABELS[furnace.type]}
            markKind="machine"
            art="furnace"
            name={furnace.name}
            rule={describeMachineRecipe(furnace)}
            footerLeft="Pass 1"
            footerRight="Slot 1"
          />
          <GameCard
            topLeft={MACHINE_TYPE_LABELS[copperMine.type]}
            markKind="machine"
            art="mine"
            name={copperMine.name}
            rule={describeMachineRecipe(copperMine)}
            footerLeft="No slot"
            footerRight="$40"
          />
        </div>
      </div>

      {/* 5. Buying cards, Upgrades & Deeds (with real example cards) */}
      <div className="scf-zone scf-zone-upgrade p-5 flex flex-col lg:flex-row gap-5 items-start">
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-xl font-bold" style={{ color: 'var(--upg-accent)' }}>
              Buying cards, upgrades &amp; deeds
            </h3>
            <span className="scf-badge scf-badge-upgrade">1 card pick / night</span>
          </div>
          <p className="text-[14px] leading-relaxed">
            Each night you get <strong>one card pick</strong> in total: a machine, an upgrade or a
            deed. Machines and upgrades come from two face-up rows of one-of-a-kind cards:
          </p>
          <ul className="text-[14px] leading-snug list-disc pl-5 flex flex-col gap-1.5">
            <li>
              <strong>Machine row:</strong> 7 cards priced $40, $50, $60, $70, $80, $90 and $100.
            </li>
            <li>
              <strong>Upgrade row:</strong> 3 cards priced $40, $50 and $60.
            </li>
            <li>
              Longest waiting cards are cheapest. After each reveal, bought cards leave, 1 or 2
              leftmost machines are pushed out, the rest slide toward the cheap end, and new cards
              fill the expensive end. If nobody buys an upgrade, its oldest card is thrown out.
            </li>
          </ul>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] pt-1">
            <div className="rounded-lg border border-[var(--upg-border)] bg-[var(--card)] px-3 py-2">
              <strong className="font-display">Machine upgrades</strong> go on one machine for good
              (e.g., run three times a day).
            </div>
            <div className="rounded-lg border border-[var(--upg-border)] bg-[var(--card)] px-3 py-2">
              <strong className="font-display">Factory upgrades</strong> help your whole factory
              (e.g., cheaper vendor or extra slots).
            </div>
          </div>
          <p className="text-[14px] leading-relaxed">
            <strong>Deeds</strong> turn cash into points. Each deed is worth 1 point. Your first
            costs $100, and each one after costs $30 more ($100, $130, $160, $190, $220). Nobody can
            take a deed from you.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap justify-center gap-3.5 shrink-0 w-full lg:w-auto">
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

      {/* 6. Orders & Ties (with real OrderTicket) */}
      <div id="htp-orders" className="scf-zone scf-zone-order p-5 flex flex-col gap-4 scroll-mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl font-bold" style={{ color: 'var(--ord-accent)' }}>
            Orders &amp; ties
          </h3>
          <span className="scf-badge scf-badge-order">1 order / night · $95–$290</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 flex flex-col gap-2.5 text-[14px] leading-relaxed">
            <p>
              Orders are where most of your points come from. Each asks for exact amounts of 1–3
              kinds of products or advanced goods. Advanced goods count double. Orders pay{' '}
              <strong>$95</strong> (2 pts), <strong>$145</strong> (3 pts), <strong>$190</strong>{' '}
              (4 pts), <strong>$240</strong> (5 pts), or <strong>$290</strong> (6 pts).
            </p>
            <ul className="list-disc pl-5 flex flex-col gap-1.5">
              <li>
                <strong>Public orders.</strong> Three show at a time: two small (2–3 pts) and one
                big (4–6 pts). Anyone can go for them. Filled ones are replaced; if none are filled,
                the oldest is replaced.
              </li>
              <li>
                <strong>Your private order.</strong> Only you can fill it, so it always works, but
                it scores <strong>1 point less</strong>. Filling it draws a new one.
              </li>
            </ul>
            <div className="rounded-lg border border-[var(--ord-border)] bg-[var(--card)] px-3.5 py-2.5 text-[13px]">
              <strong className="font-display">Ties:</strong> If two players pick the same public
              order or card, the player with <strong>fewer points</strong> gets it (then a coin
              flip). The loser keeps their goods or cash.
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: 'var(--ord-accent)' }}>
              Example public order
            </span>
            <OrderTicket order={drawbridge} variant="big" slotLabel="C" />
          </div>
        </div>
      </div>

      {/* 7. Vendor & Deals (with real Supply contract card) */}
      <div id="htp-deals" className="grid grid-cols-1 lg:grid-cols-12 gap-4 scroll-mt-6">
        <div className="scf-zone scf-zone-vendor p-5 lg:col-span-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold" style={{ color: 'var(--vnd-accent)' }}>
              The vendor
            </h3>
            <span className="scf-badge scf-badge-vendor">Instant</span>
          </div>
          <p className="text-[14px] leading-relaxed">
            A shop that trades with you instantly at night:
          </p>
          <ul className="list-disc pl-5 text-[14px] leading-snug flex flex-col gap-1.5">
            <li>
              Sells raw materials for <strong>${GAME_CONSTANTS.VENDOR_RAW_PRICE}</strong> each, up
              to {GAME_CONSTANTS.VENDOR_RAW_LIMIT} a night.
            </li>
            <li>Buys anything from you at half its value.</li>
          </ul>
          <p className="text-[13px] text-[var(--muted)] mt-auto">
            Useful for filling a gap, but making your own goods is cheaper.
          </p>
        </div>

        <div className="scf-zone scf-zone-contract p-5 lg:col-span-8 flex flex-col sm:flex-row gap-5 items-start">
          <div className="flex-1 flex flex-col gap-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-bold" style={{ color: 'var(--ctr-accent)' }}>
                Deals with other players
              </h3>
              <span className="scf-badge scf-badge-contract">Anonymous · max 3</span>
            </div>
            <p className="text-[13px] leading-relaxed">
              Four kinds of anonymous deals (you never know who is on the other side):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[13px]">
              <div className="rounded-lg border border-[var(--ctr-border)] bg-[var(--card)] px-2.5 py-1.5">
                <strong>Supply:</strong> material/day for cash/day
              </div>
              <div className="rounded-lg border border-[var(--ctr-border)] bg-[var(--card)] px-2.5 py-1.5">
                <strong>Swap:</strong> material/day for material/day
              </div>
              <div className="rounded-lg border border-[var(--ctr-border)] bg-[var(--card)] px-2.5 py-1.5">
                <strong>Loan:</strong> cash now, more back later
              </div>
              <div className="rounded-lg border border-[var(--ctr-border)] bg-[var(--card)] px-2.5 py-1.5">
                <strong>IOU:</strong> pay now, goods later
              </div>
            </div>
            <p className="text-[13px] leading-relaxed">
              <strong>Two nights:</strong> night 1 post anonymously &amp; others send offers as-is
              or changed (only you see them); night 2 accept the best offer or none. Deals deliver
              automatically each day.
            </p>
            <p className="text-[13px] leading-relaxed">
              <strong>Fees:</strong> failing to deliver/pay or cancelling pays the fee × days left,
              even below $0. While below $0, you can’t buy anything.
            </p>
          </div>

          <div className="shrink-0 mx-auto sm:mx-0">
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
      </div>

      {/* 8. Events, What's secret & Winning (with real Power cut card) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="scf-zone scf-zone-event p-5 lg:col-span-6 flex flex-col sm:flex-row gap-4 items-start">
          <div className="flex-1 flex flex-col gap-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-bold" style={{ color: 'var(--ev-accent)' }}>
                Events
              </h3>
              <span className="scf-badge scf-badge-event">From round 3</span>
            </div>
            <p className="text-[14px] leading-relaxed">
              One event is active at a time for a few rounds. You can always see the current event
              and the next two coming, so you can plan ahead.
            </p>
            <p className="text-[13px] text-[var(--muted)] leading-relaxed">
              Examples: a vendor sale makes raw materials cheap, a power cut limits machines to one
              run, a mine strike halves one material, and a product boom pays extra for one product.
            </p>
          </div>
          <div className="shrink-0 mx-auto sm:mx-0">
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

        <div className="scf-panel p-5 lg:col-span-6 flex flex-col gap-4 justify-between">
          <div className="flex flex-col gap-2.5">
            <h3 className="font-display text-lg font-bold">What’s secret</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px]">
              <div className="rounded-lg border border-[var(--rule)] bg-[var(--table)] p-3">
                <div className="font-display font-bold mb-1">Public</div>
                <p className="text-[var(--muted)] leading-snug">
                  Points, deeds, cash at the start of the night, and how many machines each player
                  has.
                </p>
              </div>
              <div className="rounded-lg border border-dashed border-[var(--rule)] bg-[var(--card)] p-3">
                <div className="font-display font-bold mb-1">Secret</div>
                <p className="text-[var(--muted)] leading-snug">
                  Stock, which machines you own, private order, deals, and tonight’s picks until
                  reveal.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border-[1.5px] border-[var(--ink)] bg-[var(--table)] p-3.5 shadow-[2px_2px_0_var(--ink)]">
            <div className="font-display font-bold text-[15px] mb-1">Winning</div>
            <p className="text-[13px] leading-snug">
              After the round 15 reveal, the player with the <strong>most points</strong> wins. If
              points are tied, the <strong>most cash</strong> wins. If that’s tied too, those
              players share the win.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
