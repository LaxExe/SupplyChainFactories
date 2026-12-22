import {
  ALL_MATERIALS,
  GAME_CONSTANTS,
  MATERIAL_META,
  RAW_MATERIALS,
  formatMaterialList,
} from './constants';
import {
  EVENT_BY_ID,
  MACHINE_BY_ID,
  ORDER_BY_ID,
  UPGRADE_BY_ID,
} from './cards';
import {
  addGoods,
  calculateOrderCashBonus,
  getCardPickPrice,
  getEffectiveMachineCard,
  getEffectiveMineOutputs,
  getFirstFreeSlot,
  getMachineMaxRuns,
  getMachineRunInputs,
  getProtectedGoodsForDay,
  getReservedCash,
  getReservedGoods,
  hasEnoughGoods,
  hasFactoryUpgrade,
  isEventActive,
  subtractGoods,
} from './helpers';
import { coinFlip, nextInt, pickOne, shuffle } from './rng';
import { drawEventCard, rollEventTarget } from './setup';
import type {
  ActiveEvent,
  CanonicalGameState,
  DayReport,
  FactoryUpgradeType,
  MachineUpgradeType,
  PartialMaterials,
  PlayerStanding,
  RevealContender,
  RevealEventItem,
} from './types';

function drawSmallOrder(state: CanonicalGameState): number | null {
  if (state.smallOrderDeck.length === 0 && state.smallOrderDiscard.length > 0) {
    state.smallOrderDeck = shuffle(state, state.smallOrderDiscard);
    state.smallOrderDiscard = [];
  }
  return state.smallOrderDeck.shift() ?? null;
}

function drawBigOrder(state: CanonicalGameState): number | null {
  if (state.bigOrderDeck.length === 0 && state.bigOrderDiscard.length > 0) {
    state.bigOrderDeck = shuffle(state, state.bigOrderDiscard);
    state.bigOrderDiscard = [];
  }
  return state.bigOrderDeck.shift() ?? null;
}

function drawMachine(state: CanonicalGameState): number | null {
  if (state.machineDeck.length === 0 && state.machineDiscard.length > 0) {
    state.machineDeck = shuffle(state, state.machineDiscard);
    state.machineDiscard = [];
  }
  return state.machineDeck.shift() ?? null;
}

function drawUpgrade(state: CanonicalGameState): number | null {
  if (state.upgradeDeck.length === 0 && state.upgradeDiscard.length > 0) {
    state.upgradeDeck = shuffle(state, state.upgradeDiscard);
    state.upgradeDiscard = [];
  }
  return state.upgradeDeck.shift() ?? null;
}

/**
 * Spec §4.2: Every tiebreak in the reveal uses points as they were at the
 * start of the reveal: fewer points wins, then a seeded coin flip.
 */
function pickTiebreakWinner(
  state: CanonicalGameState,
  contenderUids: string[],
  startPoints: Record<string, number>
): { winnerUid: string; coinFlipUsed: boolean } {
  if (contenderUids.length === 1) {
    return { winnerUid: contenderUids[0], coinFlipUsed: false };
  }
  let minPts = Infinity;
  for (const uid of contenderUids) {
    const pts = startPoints[uid] ?? 0;
    if (pts < minPts) minPts = pts;
  }
  let tied = contenderUids.filter((uid) => (startPoints[uid] ?? 0) === minPts);
  let coinFlipUsed = false;
  while (tied.length > 1) {
    coinFlipUsed = true;
    // Eliminate by seeded coin flip (fair iterative tournament)
    const nextRound: string[] = [];
    for (let i = 0; i < tied.length; i += 2) {
      if (i + 1 >= tied.length) {
        nextRound.push(tied[i]);
      } else {
        nextRound.push(coinFlip(state) ? tied[i] : tied[i + 1]);
      }
    }
    tied = nextRound;
  }
  return { winnerUid: tied[0], coinFlipUsed };
}

function computeStandings(
  state: CanonicalGameState,
  debtSettledByUid: Record<string, number>
): PlayerStanding[] {
  const rows = state.playerIds
    .map((uid) => state.players[uid])
    .filter((p) => !p.removed)
    .map((p) => ({
      uid: p.uid,
      displayName: p.displayName,
      company: p.company,
      points: p.points,
      cash: p.cash,
      debtSettled: debtSettledByUid[p.uid] ?? 0,
      rank: 1,
    }));

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return b.cash - a.cash;
  });

  for (let i = 0; i < rows.length; i++) {
    if (
      i > 0 &&
      rows[i].points === rows[i - 1].points &&
      rows[i].cash === rows[i - 1].cash
    ) {
      rows[i].rank = rows[i - 1].rank;
    } else {
      rows[i].rank = i + 1;
    }
  }
  return rows;
}

/**
 * Resolve Reveal (§4.2) and Day (§4.3) in exact spec order.
 */
export function resolveRevealAndDay(state: CanonicalGameState): void {
  const round = state.round;
  state.phase = 'reveal';
  state.tradeOffers ??= [];
  state.talks ??= [];

  // Snapshot points at start of reveal for ALL tiebreaks in this reveal
  const startPoints: Record<string, number> = {};
  for (const uid of state.playerIds) {
    startPoints[uid] = state.players[uid].points;
  }

  const revealItems: RevealEventItem[] = [];
  const activePlayers = state.playerIds
    .map((uid) => state.players[uid])
    .filter((p) => !p.removed);

  // =========================================================================
  // REVEAL STEP 1: Trades accepted tonight are carried out, in the order accepted
  // =========================================================================
  const acceptedTalks = state.talks
    .filter((t) => t.status === 'accepted')
    .sort((a, b) => (a.acceptOrder ?? 0) - (b.acceptOrder ?? 0));

  for (const talk of acceptedTalks) {
    const seller = state.players[talk.sellerUid];
    const buyer = state.players[talk.buyerUid];
    const deal = talk.proposals[talk.proposals.length - 1];
    const matName = MATERIAL_META[talk.material].name.toLowerCase();
    if (!seller || !buyer || seller.removed || buyer.removed || !deal) {
      talk.status = 'ended';
      talk.endReason = 'The other player left';
      continue;
    }
    const sellerHas = seller.stock[talk.material] - getReservedGoods(state, seller)[talk.material];
    const buyerHas = buyer.cash - getReservedCash(state, buyer);
    if (sellerHas < deal.qty || buyerHas < deal.price) {
      talk.status = 'failed';
      talk.endReason = sellerHas < deal.qty ? 'The seller was short on goods' : 'The buyer was short on cash';
      revealItems.push({
        id: `rev_${state.nextId++}`,
        kind: 'trade',
        title: 'A trade fell through',
        summary: `A trade of ${deal.qty} ${matName} didn't happen. Nothing moved.`,
        contenders: [],
        coinFlipUsed: false,
      });
      continue;
    }
    seller.stock[talk.material] -= deal.qty;
    buyer.stock[talk.material] += deal.qty;
    seller.cash += deal.price;
    buyer.cash -= deal.price;
    talk.status = 'traded';
    talk.endReason = null;
    revealItems.push({
      id: `rev_${state.nextId++}`,
      kind: 'trade',
      title: `Trade: ${deal.qty} ${matName}`,
      summary: `Two players traded ${deal.qty} ${matName} for $${deal.price}.`,
      contenders: [],
      coinFlipUsed: false,
    });
  }

  // Talks end if the player whose turn it is hasn't answered for 2 nights
  for (const talk of state.talks) {
    if (talk.status !== 'open') continue;
    const latest = talk.proposals[talk.proposals.length - 1];
    if (latest && latest.visibleAtRound <= round - (GAME_CONSTANTS.TALK_EXPIRE_NIGHTS - 1)) {
      talk.status = 'expired';
      talk.endReason = 'No answer for 2 nights';
    }
  }

  // =========================================================================
  // REVEAL STEP 2: Orders (public slots left to right, then private orders)
  // =========================================================================
  const filledPublicSlots: Array<0 | 1 | 2> = [];
  const filledPrivateUids: string[] = [];
  const rushBonus = isEventActive(state, 'rush_orders') ? 1 : 0;

  for (const slotIdx of [0, 1, 2] as const) {
    const slot = state.publicOrders[slotIdx];
    if (slot.cardId === null) continue;
    const order = ORDER_BY_ID[slot.cardId];
    const contenders = activePlayers.filter(
      (p) =>
        p.tonightOrderPick?.kind === 'public' &&
        p.tonightOrderPick.slotIndex === slotIdx &&
        hasEnoughGoods(p.stock, order.needs)
    );
    if (contenders.length === 0) continue;

    const { winnerUid, coinFlipUsed } = pickTiebreakWinner(
      state,
      contenders.map((c) => c.uid),
      startPoints
    );
    const winner = state.players[winnerUid];
    const cashEarned = order.pays + calculateOrderCashBonus(state, winner, order.id);
    const ptsEarned = order.points + rushBonus;

    subtractGoods(winner.stock, order.needs);
    winner.cash += cashEarned;
    winner.points += ptsEarned;
    winner.lastOrderFilled = {
      cardId: order.id,
      name: order.name,
      round,
      isPrivate: false,
    };
    filledPublicSlots.push(slotIdx);

    const revContenders: RevealContender[] = contenders.map((c) => ({
      uid: c.uid,
      displayName: c.displayName,
      pointsAtStart: startPoints[c.uid],
      won: c.uid === winnerUid,
      note:
        c.uid === winnerUid
          ? `Gets it (+${ptsEarned} pts, +$${cashEarned})`
          : 'Keeps the goods',
    }));

    revealItems.push({
      id: `rev_${state.nextId++}`,
      kind: 'public_order',
      title: order.name,
      cardId: order.id,
      summary:
        contenders.length > 1
          ? `Public order · ${contenders.map((c) => c.displayName).join(' and ')} both picked it`
          : `Public order · ${winner.displayName} filled it`,
      contenders: revContenders,
      coinFlipUsed,
    });
  }

  // Private orders always succeed
  for (const player of activePlayers) {
    if (player.tonightOrderPick?.kind !== 'private' || player.privateOrderId === null) {
      continue;
    }
    const order = ORDER_BY_ID[player.privateOrderId];
    if (!order || !hasEnoughGoods(player.stock, order.needs)) continue;

    const cashEarned = order.pays + calculateOrderCashBonus(state, player, order.id);
    const ptsEarned = Math.max(0, order.points - GAME_CONSTANTS.PRIVATE_ORDER_POINT_PENALTY);

    subtractGoods(player.stock, order.needs);
    player.cash += cashEarned;
    player.points += ptsEarned;
    player.lastOrderFilled = {
      cardId: order.id,
      name: order.name,
      round,
      isPrivate: true,
    };
    filledPrivateUids.push(player.uid);

    revealItems.push({
      id: `rev_${state.nextId++}`,
      kind: 'private_order',
      title: `${player.displayName} filled a private order`,
      cardId: order.id,
      summary: `Private order · ${player.displayName} (+${ptsEarned} pts, +$${cashEarned})`,
      contenders: [
        {
          uid: player.uid,
          displayName: player.displayName,
          pointsAtStart: startPoints[player.uid],
          won: true,
          note: `Filled (+${ptsEarned} pts, +$${cashEarned})`,
        },
      ],
      coinFlipUsed: false,
    });
  }

  // =========================================================================
  // REVEAL STEP 3: Card picks (machine row -> upgrade row -> deeds)
  // =========================================================================
  const boughtMachinePositions = new Set<number>();
  const boughtUpgradePositions = new Set<number>();

  // Helper to get price for a specific player's pick at reveal time
  const getRevealPickPrice = (playerUid: string, kind: 'machine' | 'upgrade', pos: number): number => {
    const p = state.players[playerUid];
    const base =
      kind === 'machine'
        ? state.machineRow[pos]?.price ?? 0
        : state.upgradeRow[pos]?.price ?? 0;
    return hasFactoryUpgrade(p, 'purchasing_office')
      ? Math.max(GAME_CONSTANTS.MIN_CARD_PRICE, base - GAME_CONSTANTS.PURCHASING_OFFICE_DISCOUNT)
      : base;
  };

  // Machine row oldest to newest
  for (let pos = 0; pos < state.machineRow.length; pos++) {
    const slot = state.machineRow[pos];
    if (!slot) continue;
    const machine = MACHINE_BY_ID[slot.cardId];
    const contenders = activePlayers.filter((p) => {
      const hasPick = p.tonightCardPicks.some(
        (pick) => pick.kind === 'machine' && pick.position === pos
      );
      if (!hasPick) return false;
      const price = getRevealPickPrice(p.uid, 'machine', pos);
      return p.cash >= price;
    });
    if (contenders.length === 0) continue;

    const { winnerUid, coinFlipUsed } = pickTiebreakWinner(
      state,
      contenders.map((c) => c.uid),
      startPoints
    );
    const winner = state.players[winnerUid];
    const price = getRevealPickPrice(winnerUid, 'machine', pos);
    winner.cash -= price;
    winner.deliveryQueue.push({ kind: 'machine', cardId: slot.cardId });
    boughtMachinePositions.add(pos);

    revealItems.push({
      id: `rev_${state.nextId++}`,
      kind: 'machine',
      title: machine.name,
      cardId: machine.id,
      summary:
        contenders.length > 1
          ? `Machine row · ${contenders.map((c) => c.displayName).join(' and ')} both picked it`
          : `Machine row · ${winner.displayName} bought it for $${price}`,
      contenders: contenders.map((c) => ({
        uid: c.uid,
        displayName: c.displayName,
        pointsAtStart: startPoints[c.uid],
        won: c.uid === winnerUid,
        note:
          c.uid === winnerUid
            ? `Won ($${price}, arrives next night)`
            : 'Keeps the cash',
      })),
      coinFlipUsed,
    });
  }

  // Upgrade row oldest to newest
  for (let pos = 0; pos < state.upgradeRow.length; pos++) {
    const slot = state.upgradeRow[pos];
    if (!slot) continue;
    const upgrade = UPGRADE_BY_ID[slot.cardId];
    const contenders = activePlayers.filter((p) => {
      const hasPick = p.tonightCardPicks.some(
        (pick) => pick.kind === 'upgrade' && pick.position === pos
      );
      if (!hasPick) return false;
      if (
        upgrade.kind === 'factory' &&
        p.factoryUpgrades.includes(upgrade.upgradeType as FactoryUpgradeType)
      ) {
        return false;
      }
      const price = getRevealPickPrice(p.uid, 'upgrade', pos);
      return p.cash >= price;
    });
    if (contenders.length === 0) continue;

    const { winnerUid, coinFlipUsed } = pickTiebreakWinner(
      state,
      contenders.map((c) => c.uid),
      startPoints
    );
    const winner = state.players[winnerUid];
    const price = getRevealPickPrice(winnerUid, 'upgrade', pos);
    winner.cash -= price;
    winner.deliveryQueue.push({ kind: 'upgrade', cardId: slot.cardId });
    boughtUpgradePositions.add(pos);

    revealItems.push({
      id: `rev_${state.nextId++}`,
      kind: 'upgrade',
      title: upgrade.name,
      cardId: upgrade.id,
      summary:
        contenders.length > 1
          ? `Upgrade row · ${contenders.map((c) => c.displayName).join(' and ')} both picked it`
          : `Upgrade row · ${winner.displayName} bought it for $${price}`,
      contenders: contenders.map((c) => ({
        uid: c.uid,
        displayName: c.displayName,
        pointsAtStart: startPoints[c.uid],
        won: c.uid === winnerUid,
        note:
          c.uid === winnerUid
            ? `Won ($${price}, arrives next night)`
            : 'Keeps the cash',
      })),
      coinFlipUsed,
    });
  }

  // Deeds (uncontested; points added at reveal step 3 and public immediately)
  for (const player of activePlayers) {
    const deedPicks = player.tonightCardPicks.filter((pick) => pick.kind === 'deed');
    for (let i = 0; i < deedPicks.length; i++) {
      const price = getCardPickPrice(state, player, { kind: 'deed' }, 0);
      if (price === null || player.cash < price) break;
      player.cash -= price;
      player.deedsBought += 1;
      player.points += 1;

      revealItems.push({
        id: `rev_${state.nextId++}`,
        kind: 'deed',
        title: `Deed #${player.deedsBought}`,
        summary: `${player.displayName} bought a deed for $${price} (+1 pt)`,
        contenders: [
          {
            uid: player.uid,
            displayName: player.displayName,
            pointsAtStart: startPoints[player.uid],
            won: true,
            note: `Bought deed #${player.deedsBought} ($${price})`,
          },
        ],
        coinFlipUsed: false,
      });
    }
  }

  // =========================================================================
  // REVEAL STEP 4: Refill orders, then refill both card rows independently
  // =========================================================================
  const bigProjects = isEventActive(state, 'big_projects');

  if (filledPublicSlots.length > 0) {
    for (const slotIdx of filledPublicSlots) {
      const oldCard = state.publicOrders[slotIdx].cardId;
      if (oldCard !== null) {
        const pile = ORDER_BY_ID[oldCard].pile;
        if (pile === 'big') state.bigOrderDiscard.push(oldCard);
        else state.smallOrderDiscard.push(oldCard);
      }
      const nextCard =
        bigProjects || slotIdx === 2
          ? drawBigOrder(state)
          : drawSmallOrder(state);
      state.publicOrders[slotIdx] = {
        slot: state.publicOrders[slotIdx].slot,
        cardId: nextCard,
        appearedRound: round + 1,
      };
    }
  } else {
    // Discard longest face-up public order (tie -> leftmost)
    let oldestIdx: 0 | 1 | 2 = 0;
    let oldestRound = Infinity;
    for (const slotIdx of [0, 1, 2] as const) {
      const slot = state.publicOrders[slotIdx];
      if (slot.cardId !== null && slot.appearedRound < oldestRound) {
        oldestRound = slot.appearedRound;
        oldestIdx = slotIdx;
      }
    }
    const oldCard = state.publicOrders[oldestIdx].cardId;
    if (oldCard !== null) {
      const pile = ORDER_BY_ID[oldCard].pile;
      if (pile === 'big') state.bigOrderDiscard.push(oldCard);
      else state.smallOrderDiscard.push(oldCard);
    }
    const nextCard =
      bigProjects || oldestIdx === 2
        ? drawBigOrder(state)
        : drawSmallOrder(state);
    state.publicOrders[oldestIdx] = {
      slot: state.publicOrders[oldestIdx].slot,
      cardId: nextCard,
      appearedRound: round + 1,
    };
  }

  // Refill filled private orders (Private client draws 2, choose 1 next night)
  for (const uid of filledPrivateUids) {
    const player = state.players[uid];
    if (player.privateOrderId !== null) {
      state.smallOrderDiscard.push(player.privateOrderId);
    }
    if (hasFactoryUpgrade(player, 'private_client')) {
      const c1 = drawSmallOrder(state);
      const c2 = drawSmallOrder(state);
      const cands = [c1, c2].filter((x): x is number => x !== null);
      if (cands.length >= 2) {
        player.privateOrderCandidates = cands;
        player.privateOrderId = cands[0];
      } else {
        player.privateOrderCandidates = [];
        player.privateOrderId = cands[0] ?? null;
      }
    } else {
      player.privateOrderCandidates = [];
      player.privateOrderId = drawSmallOrder(state);
    }
  }

  // Refill machine row (push 1 or 2 leftmost remaining machines off every round)
  const remainingMachines: number[] = [];
  state.machineRow.forEach((slot, idx) => {
    if (!boughtMachinePositions.has(idx)) {
      remainingMachines.push(slot.cardId);
    }
  });
  const pushCount = nextInt(state, 2) + 1;
  for (let i = 0; i < pushCount && remainingMachines.length > 0; i++) {
    state.machineDiscard.push(remainingMachines.shift()!);
  }
  while (remainingMachines.length < GAME_CONSTANTS.MACHINE_ROW_SIZE) {
    const next = drawMachine(state);
    if (next === null) break;
    remainingMachines.push(next);
  }
  state.machineRow = remainingMachines.map((cardId, idx) => ({
    cardId,
    price: GAME_CONSTANTS.MACHINE_ROW_PRICES[idx],
  }));

  // Refill upgrade row independently
  const remainingUpgrades: number[] = [];
  state.upgradeRow.forEach((slot, idx) => {
    if (!boughtUpgradePositions.has(idx)) {
      remainingUpgrades.push(slot.cardId);
    }
  });
  if (boughtUpgradePositions.size === 0 && remainingUpgrades.length > 0) {
    state.upgradeDiscard.push(remainingUpgrades.shift()!);
  }
  while (remainingUpgrades.length < GAME_CONSTANTS.UPGRADE_ROW_SIZE) {
    const next = drawUpgrade(state);
    if (next === null) break;
    remainingUpgrades.push(next);
  }
  state.upgradeRow = remainingUpgrades.map((cardId, idx) => ({
    cardId,
    price: GAME_CONSTANTS.UPGRADE_ROW_PRICES[idx],
  }));

  // Save reveal summary (Reveal step 6)
  state.lastReveal = {
    round,
    items: revealItems,
    newPublicOrders: state.publicOrders.map((s) => ({ ...s })) as [
      typeof state.publicOrders[0],
      typeof state.publicOrders[1],
      typeof state.publicOrders[2],
    ],
    newMachineRow: state.machineRow.map((s) => ({ ...s })),
    newUpgradeRow: state.upgradeRow.map((s) => ({ ...s })),
  };

  // =========================================================================
  // REVEAL STEP 5: Game end check (round 15 ends NOW; Day 15 does NOT run)
  // =========================================================================
  if (round >= GAME_CONSTANTS.ROUNDS) {
    const debtSettledByUid: Record<string, number> = {};
    for (const talk of state.talks) {
      if (talk.status === 'open' || talk.status === 'accepted') {
        talk.status = 'ended';
        talk.endReason = 'The game ended';
      }
    }

    state.standings = computeStandings(state, debtSettledByUid);
    state.status = 'finished';
    state.phase = 'finished';
    for (const p of state.playerIds) {
      state.players[p].finalized = false;
      state.players[p].tonightOrderPick = null;
      state.players[p].tonightCardPicks = [];
    }
    state.updatedAt = Date.now();
    return;
  }

  // =========================================================================
  // DAY n (steps 1-6)
  // =========================================================================
  state.phase = 'day';
  const reports: Record<string, DayReport> = {};
  for (const player of activePlayers) {
    reports[player.uid] = {
      round,
      minesAdded: {},
      machineRuns: [],
      tradeEvents: [],
      deliveredItems: [],
    };
  }

  // Day Step 1: Mines add daily output
  for (const player of activePlayers) {
    const mineOut = getEffectiveMineOutputs(state, player);
    for (const raw of RAW_MATERIALS) {
      if (mineOut[raw] > 0) {
        player.stock[raw] += mineOut[raw];
        reports[player.uid].minesAdded[raw] = mineOut[raw];
      }
    }
  }

  // Day Step 2: Machines run (Pass 1 then Pass 2, slot order, protected goods)
  for (const player of activePlayers) {
    const protectedGoods = getProtectedGoodsForDay(state, player.uid, round);
    const sorted = [...player.machines].sort((a, b) => a.slot - b.slot);

    for (const pass of [1, 2] as const) {
      for (const machine of sorted) {
        const card = getEffectiveMachineCard(machine);
        if (card.pass !== pass) continue;
        const maxRuns = getMachineMaxRuns(state, machine);
        let actualRuns = 0;
        const totalIn: PartialMaterials = {};
        const totalOut: PartialMaterials = {};

        for (let r = 0; r < maxRuns; r++) {
          const inputs = getMachineRunInputs(machine, r);
          let canRun = true;
          for (const mat of ALL_MATERIALS) {
            const req = inputs[mat] ?? 0;
            if (req > 0 && player.stock[mat] - protectedGoods[mat] < req) {
              canRun = false;
              break;
            }
          }
          if (!canRun) break;
          subtractGoods(player.stock, inputs);
          addGoods(player.stock, card.outputs);
          actualRuns++;
          for (const mat of ALL_MATERIALS) {
            if (inputs[mat]) totalIn[mat] = (totalIn[mat] ?? 0) + inputs[mat]!;
            if (card.outputs[mat]) totalOut[mat] = (totalOut[mat] ?? 0) + card.outputs[mat]!;
          }
        }

        if (actualRuns > 0 || machine.runSetting !== 'off') {
          reports[player.uid].machineRuns.push({
            instanceId: machine.instanceId,
            name: card.name,
            runs: actualRuns,
            inputsUsed: totalIn,
            outputsAdded: totalOut,
          });
        }
      }
    }
  }

  // Day Step 5: Events transition for night n+1
  const nextRound = round + 1;
  if (state.currentEvent && state.currentEvent.endsRound <= round) {
    if (!state.pastEvents) state.pastEvents = [];
    state.pastEvents.push({ ...state.currentEvent });
    state.currentEvent = null;
  }
  if (!state.currentEvent && state.upcomingEvents.length > 0 && state.upcomingEvents[0].startsRound === nextRound) {
    state.currentEvent = state.upcomingEvents.shift()!;
    const lastEnd =
      state.upcomingEvents.length > 0
        ? state.upcomingEvents[state.upcomingEvents.length - 1].endsRound
        : state.currentEvent.endsRound;
    const newId = drawEventCard(state);
    const newDef = EVENT_BY_ID[newId];
    const newEvent: ActiveEvent = {
      cardId: newId,
      target: rollEventTarget(state, newId),
      startsRound: lastEnd + 1,
      endsRound: lastEnd + newDef.rounds,
    };
    state.upcomingEvents.push(newEvent);
  }

  // Day Step 6: Deliver cards bought in reveal, pay shared random daily stipend, advance to night n+1
  const dailyStipend = pickOne(state, GAME_CONSTANTS.DAILY_STIPEND_OPTIONS);
  for (const player of activePlayers) {
    for (const item of player.deliveryQueue) {
      if (item.kind === 'machine') {
        const card = MACHINE_BY_ID[item.cardId];
        if (card.mineOutput) {
          player.mines[card.mineOutput.material] += card.mineOutput.amount;
          reports[player.uid].deliveredItems.push(
            `${card.name} (+${card.mineOutput.amount} ${MATERIAL_META[card.mineOutput.material].name.toLowerCase()}/day, no slot)`
          );
        } else {
          const slot = getFirstFreeSlot(player);
          player.machines.push({
            instanceId: `m_${state.nextId++}`,
            cardId: card.id,
            isStarter: false,
            slot,
            runSetting: 'off',
            attachedUpgrade: null,
            leanInput: null,
            retoolRecipe: null,
          });
          reports[player.uid].deliveredItems.push(`${card.name} (slot ${slot})`);
        }
      } else {
        const up = UPGRADE_BY_ID[item.cardId];
        if (up.kind === 'machine') {
          player.unattachedUpgrades.push(up.upgradeType as MachineUpgradeType);
          reports[player.uid].deliveredItems.push(`${up.name} (unattached upgrade)`);
        } else {
          const fType = up.upgradeType as FactoryUpgradeType;
          if (!player.factoryUpgrades.includes(fType)) {
            player.factoryUpgrades.push(fType);
          }
          if (fType === 'deep_shafts') {
            player.pendingDeepShaftsChoice = true;
          }
          reports[player.uid].deliveredItems.push(`${up.name} (factory upgrade active)`);
        }
      }
    }
    player.deliveryQueue = [];
    player.cash += dailyStipend;
    reports[player.uid].stipendAdded = dailyStipend;
    player.lastDayReport = reports[player.uid];
    player.vendorBuysTonight = 0;
    player.salesOfficeUsedTonight = false;
    player.tonightOrderPick = null;
    player.tonightCardPicks = [];
    player.finalized = false;
    player.cashAtNightStart = player.cash;
  }

  state.round = nextRound;
  state.phase = 'night';
  state.updatedAt = Date.now();
}

export function formatDayReportLine(report: DayReport): string {
  const mines = formatMaterialList(report.minesAdded);
  return `Round ${report.round}: mines ${mines || 'none'}`;
}
