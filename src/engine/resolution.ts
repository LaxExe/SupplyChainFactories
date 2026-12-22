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
  countActiveSignedContracts,
  getCardPickPrice,
  getContractParties,
  getEffectiveMachineCard,
  getEffectiveMineOutputs,
  getFirstFreeSlot,
  getMachineMaxRuns,
  getMachineRunInputs,
  getMaxSignedContracts,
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
  SignedContract,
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
  // REVEAL STEP 1: Contracts (accepted offers become signed contracts)
  // =========================================================================
  const postsToAccept = state.posts.filter(
    (p) => p.status === 'open' && p.acceptedOfferId !== null
  );

  for (const post of postsToAccept) {
    const offer = state.offers.find((o) => o.id === post.acceptedOfferId);
    const poster = state.players[post.posterUid];
    if (!offer || !poster || poster.removed) {
      post.status = 'expired';
      post.acceptedOfferId = null;
      continue;
    }
    const offerer = state.players[offer.offererUid];
    if (!offerer || offerer.removed || offer.status !== 'pending') {
      if (offer) offer.status = 'void';
      post.status = 'expired';
      post.acceptedOfferId = null;
      continue;
    }

    // Check signed contract limits for both sides
    if (
      countActiveSignedContracts(state, poster.uid) >= getMaxSignedContracts(poster) ||
      countActiveSignedContracts(state, offerer.uid) >= getMaxSignedContracts(offerer)
    ) {
      offer.status = 'void';
      post.status = 'expired';
      post.acceptedOfferId = null;
      continue;
    }

    // Check up-front payments for Loans and IOUs against unreserved cash & goods
    let canSign = true;
    if (offer.terms.kind === 'loan') {
      const lender = post.posterSide === 'lender' ? poster : offerer;
      const borrower = post.posterSide === 'lender' ? offerer : poster;
      const availableCash = lender.cash - getReservedCash(state, lender);
      if (availableCash < offer.terms.principal) {
        canSign = false;
      } else {
        lender.cash -= offer.terms.principal;
        borrower.cash += offer.terms.principal;
      }
    } else if (offer.terms.kind === 'iou') {
      const giver = post.posterSide === 'giver' ? poster : offerer;
      const debtor = post.posterSide === 'giver' ? offerer : poster;
      if (offer.terms.upfrontKind === 'cash') {
        const availableCash = giver.cash - getReservedCash(state, giver);
        if (availableCash < offer.terms.upfrontCash) {
          canSign = false;
        } else {
          giver.cash -= offer.terms.upfrontCash;
          debtor.cash += offer.terms.upfrontCash;
        }
      } else {
        const mat = offer.terms.upfrontMaterial;
        const qty = offer.terms.upfrontQty;
        const reserved = getReservedGoods(state, giver);
        if (!mat || giver.stock[mat] - reserved[mat] < qty) {
          canSign = false;
        } else {
          giver.stock[mat] -= qty;
          debtor.stock[mat] += qty;
        }
      }
    }

    if (!canSign) {
      offer.status = 'void';
      post.status = 'expired';
      post.acceptedOfferId = null;
      continue;
    }

    const contractType = offer.terms.kind;
    const contract: SignedContract = {
      id: `c_${state.nextId++}`,
      signOrder: state.nextSignOrder++,
      type: contractType,
      posterUid: poster.uid,
      offererUid: offerer.uid,
      posterSide: post.posterSide,
      terms: { ...offer.terms },
      signedRound: round,
      daysLeft:
        offer.terms.kind === 'supply' || offer.terms.kind === 'swap'
          ? offer.terms.days
          : 0,
      dueDay:
        offer.terms.kind === 'loan' || offer.terms.kind === 'iou'
          ? round + offer.terms.dueDays - 1
          : null,
      status: 'active',
      endReason: null,
      pendingRateChange: null,
    };
    state.contracts.push(contract);
    offer.status = 'accepted';
    post.status = 'closed';

    // Expire all other offers on this post
    for (const otherOffer of state.offers) {
      if (
        otherOffer.postId === post.id &&
        otherOffer.id !== offer.id &&
        otherOffer.status === 'pending'
      ) {
        otherOffer.status = 'expired';
      }
    }

    revealItems.push({
      id: `rev_${state.nextId++}`,
      kind: 'contract',
      title: `Signed ${contractType.toUpperCase()} contract`,
      summary: 'An anonymous deal was signed and takes effect today.',
      contenders: [],
      coinFlipUsed: false,
    });
  }

  // Expire posts whose expiresRound <= round (end of night n+1 reveal)
  for (const post of state.posts) {
    if (post.status === 'open' && post.expiresRound <= round) {
      post.status = 'expired';
      for (const offer of state.offers) {
        if (offer.postId === post.id && offer.status === 'pending') {
          offer.status = 'expired';
        }
      }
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
    for (const contract of state.contracts) {
      if (contract.status !== 'active') continue;
      if (contract.terms.kind === 'loan') {
        const parties = getContractParties(contract);
        const borrower = state.players[parties.borrowerUid!];
        const lender = state.players[parties.lenderUid!];
        if (borrower && lender) {
          borrower.cash -= contract.terms.repayment;
          lender.cash += contract.terms.repayment;
          debtSettledByUid[borrower.uid] =
            (debtSettledByUid[borrower.uid] ?? 0) + contract.terms.repayment;
        }
        contract.status = 'settled';
        contract.endReason = 'Settled in cash at game end';
      } else if (contract.terms.kind === 'iou') {
        const parties = getContractParties(contract);
        const debtor = state.players[parties.debtorUid!];
        const giver = state.players[parties.giverUid!];
        const fullValue =
          contract.terms.owedQty * MATERIAL_META[contract.terms.owedMaterial].value;
        if (debtor && giver) {
          debtor.cash -= fullValue;
          giver.cash += fullValue;
          debtSettledByUid[debtor.uid] =
            (debtSettledByUid[debtor.uid] ?? 0) + fullValue;
        }
        contract.status = 'settled';
        contract.endReason = 'Settled in cash at game end';
      } else {
        contract.status = 'ended';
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
      contractEvents: [],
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

  // Day Step 3: Contracts ship and pay (in order signed)
  const activeContracts = [...state.contracts]
    .filter((c) => c.status === 'active')
    .sort((a, b) => a.signOrder - b.signOrder);

  for (const contract of activeContracts) {
    const parties = getContractParties(contract);

    if (contract.terms.kind === 'supply') {
      const seller = state.players[parties.sellerUid!];
      const buyer = state.players[parties.buyerUid!];
      if (!seller || !buyer || seller.removed || buyer.removed) {
        contract.status = 'ended';
        continue;
      }
      const { material, qtyPerDay, pricePerDay, feePerDayLeft } = contract.terms;
      const sellerOk = seller.stock[material] >= qtyPerDay;
      const buyerOk = buyer.cash >= pricePerDay;

      if (sellerOk && buyerOk) {
        seller.stock[material] -= qtyPerDay;
        buyer.stock[material] += qtyPerDay;
        buyer.cash -= pricePerDay;
        seller.cash += pricePerDay;
        reports[seller.uid]?.contractEvents.push(
          `Shipped ${qtyPerDay} ${MATERIAL_META[material].name.toLowerCase()} (+$${pricePerDay})`
        );
        reports[buyer.uid]?.contractEvents.push(
          `Received ${qtyPerDay} ${MATERIAL_META[material].name.toLowerCase()} (-$${pricePerDay})`
        );
      } else if (!sellerOk && buyerOk) {
        const fee = feePerDayLeft * contract.daysLeft;
        seller.cash -= fee;
        buyer.cash += fee;
        contract.status = 'ended';
        contract.endReason = 'Seller short on goods';
        reports[seller.uid]?.contractEvents.push(
          `Missed supply delivery; paid $${fee} fee. Contract ended.`
        );
        reports[buyer.uid]?.contractEvents.push(
          `Partner missed supply delivery; received $${fee} fee. Contract ended.`
        );
      } else if (sellerOk && !buyerOk) {
        const fee = feePerDayLeft * contract.daysLeft;
        buyer.cash -= fee;
        seller.cash += fee;
        contract.status = 'ended';
        contract.endReason = 'Buyer short on cash';
        reports[buyer.uid]?.contractEvents.push(
          `Short on cash for supply; paid $${fee} fee. Contract ended.`
        );
        reports[seller.uid]?.contractEvents.push(
          `Partner short on cash; received $${fee} fee. Contract ended.`
        );
      } else {
        contract.status = 'ended';
        contract.endReason = 'Both sides short';
        reports[seller.uid]?.contractEvents.push(
          'Supply contract ended (both sides short; no fee).'
        );
        reports[buyer.uid]?.contractEvents.push(
          'Supply contract ended (both sides short; no fee).'
        );
      }
    } else if (contract.terms.kind === 'swap') {
      const sideA = state.players[parties.sideAUid!];
      const sideB = state.players[parties.sideBUid!];
      if (!sideA || !sideB || sideA.removed || sideB.removed) {
        contract.status = 'ended';
        continue;
      }
      const { posterMaterial, posterQtyPerDay, otherMaterial, otherQtyPerDay, feePerDayLeft } =
        contract.terms;
      const aOk = sideA.stock[posterMaterial] >= posterQtyPerDay;
      const bOk = sideB.stock[otherMaterial] >= otherQtyPerDay;

      if (aOk && bOk) {
        sideA.stock[posterMaterial] -= posterQtyPerDay;
        sideB.stock[posterMaterial] += posterQtyPerDay;
        sideB.stock[otherMaterial] -= otherQtyPerDay;
        sideA.stock[otherMaterial] += otherQtyPerDay;
        reports[sideA.uid]?.contractEvents.push(
          `Swapped ${posterQtyPerDay} ${MATERIAL_META[posterMaterial].name.toLowerCase()} for ${otherQtyPerDay} ${MATERIAL_META[otherMaterial].name.toLowerCase()}`
        );
        reports[sideB.uid]?.contractEvents.push(
          `Swapped ${otherQtyPerDay} ${MATERIAL_META[otherMaterial].name.toLowerCase()} for ${posterQtyPerDay} ${MATERIAL_META[posterMaterial].name.toLowerCase()}`
        );
      } else if (!aOk && bOk) {
        const fee = feePerDayLeft * contract.daysLeft;
        sideA.cash -= fee;
        sideB.cash += fee;
        contract.status = 'ended';
        contract.endReason = 'Side short on goods';
        reports[sideA.uid]?.contractEvents.push(
          `Missed swap delivery; paid $${fee} fee. Contract ended.`
        );
        reports[sideB.uid]?.contractEvents.push(
          `Partner missed swap delivery; received $${fee} fee. Contract ended.`
        );
      } else if (aOk && !bOk) {
        const fee = feePerDayLeft * contract.daysLeft;
        sideB.cash -= fee;
        sideA.cash += fee;
        contract.status = 'ended';
        contract.endReason = 'Side short on goods';
        reports[sideB.uid]?.contractEvents.push(
          `Missed swap delivery; paid $${fee} fee. Contract ended.`
        );
        reports[sideA.uid]?.contractEvents.push(
          `Partner missed swap delivery; received $${fee} fee. Contract ended.`
        );
      } else {
        contract.status = 'ended';
        contract.endReason = 'Both sides short';
        reports[sideA.uid]?.contractEvents.push(
          'Swap contract ended (both sides short; no fee).'
        );
        reports[sideB.uid]?.contractEvents.push(
          'Swap contract ended (both sides short; no fee).'
        );
      }
    } else if (contract.terms.kind === 'loan') {
      if (contract.dueDay !== null && contract.dueDay <= round) {
        const borrower = state.players[parties.borrowerUid!];
        const lender = state.players[parties.lenderUid!];
        if (!borrower || !lender || borrower.removed || lender.removed) {
          contract.status = 'ended';
          continue;
        }
        if (borrower.cash >= contract.terms.repayment) {
          borrower.cash -= contract.terms.repayment;
          lender.cash += contract.terms.repayment;
          contract.status = 'settled';
          reports[borrower.uid]?.contractEvents.push(
            `Repaid loan of $${contract.terms.repayment}.`
          );
          reports[lender.uid]?.contractEvents.push(
            `Received loan repayment of $${contract.terms.repayment}.`
          );
        } else {
          borrower.cash -= contract.terms.lateFeePerDay;
          lender.cash += contract.terms.lateFeePerDay;
          reports[borrower.uid]?.contractEvents.push(
            `Loan overdue; paid $${contract.terms.lateFeePerDay} late fee.`
          );
          reports[lender.uid]?.contractEvents.push(
            `Loan overdue; received $${contract.terms.lateFeePerDay} late fee.`
          );
        }
      }
    } else if (contract.terms.kind === 'iou') {
      if (contract.dueDay !== null && contract.dueDay <= round) {
        const debtor = state.players[parties.debtorUid!];
        const giver = state.players[parties.giverUid!];
        if (!debtor || !giver || debtor.removed || giver.removed) {
          contract.status = 'ended';
          continue;
        }
        const { owedMaterial, owedQty, lateFeePerDay } = contract.terms;
        if (debtor.stock[owedMaterial] >= owedQty) {
          debtor.stock[owedMaterial] -= owedQty;
          giver.stock[owedMaterial] += owedQty;
          contract.status = 'settled';
          reports[debtor.uid]?.contractEvents.push(
            `Settled IOU: sent ${owedQty} ${MATERIAL_META[owedMaterial].name.toLowerCase()}.`
          );
          reports[giver.uid]?.contractEvents.push(
            `IOU settled: received ${owedQty} ${MATERIAL_META[owedMaterial].name.toLowerCase()}.`
          );
        } else {
          debtor.cash -= lateFeePerDay;
          giver.cash += lateFeePerDay;
          reports[debtor.uid]?.contractEvents.push(
            `IOU overdue; paid $${lateFeePerDay} late fee.`
          );
          reports[giver.uid]?.contractEvents.push(
            `IOU overdue; received $${lateFeePerDay} late fee.`
          );
        }
      }
    }
  }

  // Day Step 4: Contract days left go down by 1. Contracts at 0 end.
  for (const contract of state.contracts) {
    if (contract.status === 'active' && (contract.type === 'supply' || contract.type === 'swap')) {
      contract.daysLeft -= 1;
      if (contract.daysLeft <= 0) {
        contract.daysLeft = 0;
        contract.status = 'ended';
        contract.endReason = 'Completed';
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
            runSetting: 'once',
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
