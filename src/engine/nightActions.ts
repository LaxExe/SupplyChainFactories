import { BASIC_MACHINE_IDS, COMPANIES, MACHINE_BY_ID, ORDER_BY_ID, UPGRADE_BY_ID } from './cards';
import {
  GAME_CONSTANTS,
  RAW_MATERIALS,
  isMaterialId,
  isRawMaterial,
} from './constants';
import {
  countActiveSignedContracts,
  countOpenOffers,
  countOpenPosts,
  getCancelFee,
  getCardPickPrice,
  getContractParties,
  getMaxCardPicks,
  getMaxMachineSlots,
  getMaxSignedContracts,
  getReservedCash,
  getReservedGoods,
  getVendorRawLimit,
  getVendorRawPrice,
  getVendorSellPrice,
  hasEnoughGoods,
  hasFactoryUpgrade,
  isEventActive,
  isFactoryUpgradeAlreadyOwnedOrQueued,
} from './helpers';
import { runPendingBots } from './botAI';
import { resolveRevealAndDay } from './resolution';
import {
  addBotToRoom,
  applyCrateChoice,
  maybeFinishCratePhase,
  removeBotFromRoom,
  startGame,
} from './setup';
import type {
  CanonicalGameState,
  ContractOffer,
  ContractPost,
  ContractTerms,
  GameAction,
  PosterSide,
  RawMaterial,
} from './types';

export type ActionResult =
  | { ok: true; triggeredReveal: boolean }
  | { ok: false; error: string };

function isWholeInt(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
}

function validateTerms(terms: ContractTerms): string | null {
  const {
    MIN_CONTRACT_UNITS,
    MAX_CONTRACT_UNITS,
    MIN_CONTRACT_CASH,
    MAX_CONTRACT_CASH,
    MIN_CONTRACT_DAYS,
    MAX_CONTRACT_DAYS,
    MIN_CONTRACT_FEE,
    MAX_CONTRACT_FEE,
  } = GAME_CONSTANTS;

  if (terms.kind === 'supply') {
    if (!isMaterialId(terms.material)) return 'Invalid material.';
    if (!isWholeInt(terms.qtyPerDay, MIN_CONTRACT_UNITS, MAX_CONTRACT_UNITS)) {
      return `Units per day must be ${MIN_CONTRACT_UNITS}–${MAX_CONTRACT_UNITS}.`;
    }
    if (!isWholeInt(terms.pricePerDay, MIN_CONTRACT_CASH, MAX_CONTRACT_CASH)) {
      return `Price per day must be $${MIN_CONTRACT_CASH}–$${MAX_CONTRACT_CASH}.`;
    }
    if (!isWholeInt(terms.days, MIN_CONTRACT_DAYS, MAX_CONTRACT_DAYS)) {
      return `Length must be ${MIN_CONTRACT_DAYS}–${MAX_CONTRACT_DAYS} days.`;
    }
    if (!isWholeInt(terms.feePerDayLeft, MIN_CONTRACT_FEE, MAX_CONTRACT_FEE)) {
      return `Fee must be $${MIN_CONTRACT_FEE}–$${MAX_CONTRACT_FEE} per day left.`;
    }
    return null;
  }
  if (terms.kind === 'swap') {
    if (!isMaterialId(terms.posterMaterial) || !isMaterialId(terms.otherMaterial)) {
      return 'Invalid swap material.';
    }
    if (
      !isWholeInt(terms.posterQtyPerDay, MIN_CONTRACT_UNITS, MAX_CONTRACT_UNITS) ||
      !isWholeInt(terms.otherQtyPerDay, MIN_CONTRACT_UNITS, MAX_CONTRACT_UNITS)
    ) {
      return `Swap quantities must be ${MIN_CONTRACT_UNITS}–${MAX_CONTRACT_UNITS} per day.`;
    }
    if (!isWholeInt(terms.days, MIN_CONTRACT_DAYS, MAX_CONTRACT_DAYS)) {
      return `Length must be ${MIN_CONTRACT_DAYS}–${MAX_CONTRACT_DAYS} days.`;
    }
    if (!isWholeInt(terms.feePerDayLeft, MIN_CONTRACT_FEE, MAX_CONTRACT_FEE)) {
      return `Fee must be $${MIN_CONTRACT_FEE}–$${MAX_CONTRACT_FEE} per day left.`;
    }
    return null;
  }
  if (terms.kind === 'loan') {
    if (
      !isWholeInt(terms.principal, MIN_CONTRACT_CASH, MAX_CONTRACT_CASH) ||
      !isWholeInt(terms.repayment, MIN_CONTRACT_CASH, MAX_CONTRACT_CASH)
    ) {
      return `Loan amounts must be $${MIN_CONTRACT_CASH}–$${MAX_CONTRACT_CASH}.`;
    }
    if (!isWholeInt(terms.dueDays, MIN_CONTRACT_DAYS, MAX_CONTRACT_DAYS)) {
      return `Due days must be ${MIN_CONTRACT_DAYS}–${MAX_CONTRACT_DAYS}.`;
    }
    if (!isWholeInt(terms.lateFeePerDay, MIN_CONTRACT_FEE, MAX_CONTRACT_FEE)) {
      return `Late fee must be $${MIN_CONTRACT_FEE}–$${MAX_CONTRACT_FEE} per day late.`;
    }
    return null;
  }
  if (terms.kind === 'iou') {
    if (terms.upfrontKind === 'cash') {
      if (!isWholeInt(terms.upfrontCash, MIN_CONTRACT_CASH, MAX_CONTRACT_CASH)) {
        return `Up-front cash must be $${MIN_CONTRACT_CASH}–$${MAX_CONTRACT_CASH}.`;
      }
    } else if (terms.upfrontKind === 'goods') {
      if (!terms.upfrontMaterial || !isMaterialId(terms.upfrontMaterial)) {
        return 'Choose an up-front material.';
      }
      if (!isWholeInt(terms.upfrontQty, MIN_CONTRACT_UNITS, MAX_CONTRACT_UNITS)) {
        return `Up-front goods must be ${MIN_CONTRACT_UNITS}–${MAX_CONTRACT_UNITS}.`;
      }
    } else {
      return 'Invalid IOU up-front kind.';
    }
    if (!isMaterialId(terms.owedMaterial)) return 'Invalid owed material.';
    if (!isWholeInt(terms.owedQty, MIN_CONTRACT_UNITS, MAX_CONTRACT_UNITS)) {
      return `Owed goods must be ${MIN_CONTRACT_UNITS}–${MAX_CONTRACT_UNITS}.`;
    }
    if (!isWholeInt(terms.dueDays, MIN_CONTRACT_DAYS, MAX_CONTRACT_DAYS)) {
      return `Due days must be ${MIN_CONTRACT_DAYS}–${MAX_CONTRACT_DAYS}.`;
    }
    if (!isWholeInt(terms.lateFeePerDay, MIN_CONTRACT_FEE, MAX_CONTRACT_FEE)) {
      return `Late fee must be $${MIN_CONTRACT_FEE}–$${MAX_CONTRACT_FEE} per day late.`;
    }
    return null;
  }
  return 'Invalid contract type.';
}

function validSideForTerms(terms: ContractTerms, side: PosterSide): boolean {
  if (terms.kind === 'supply') return side === 'seller' || side === 'buyer';
  if (terms.kind === 'swap') return side === 'sideA';
  if (terms.kind === 'loan') return side === 'lender' || side === 'borrower';
  return side === 'giver' || side === 'debtor';
}

function termsNeedsCash(terms: ContractTerms, posterSide: PosterSide, isPoster: boolean): boolean {
  if (terms.kind === 'supply') {
    const isBuyer = isPoster ? posterSide === 'buyer' : posterSide === 'seller';
    return isBuyer && terms.pricePerDay > 0;
  }
  if (terms.kind === 'loan') {
    const isLender = isPoster ? posterSide === 'lender' : posterSide === 'borrower';
    return isLender && terms.principal > 0;
  }
  if (terms.kind === 'iou') {
    const isGiver = isPoster ? posterSide === 'giver' : posterSide === 'debtor';
    return isGiver && terms.upfrontKind === 'cash' && terms.upfrontCash > 0;
  }
  return false;
}

function maybeAdvanceNight(state: CanonicalGameState): boolean {
  if (state.phase !== 'night') return false;
  const active = state.playerIds
    .map((id) => state.players[id])
    .filter((p) => !p.removed && p.connected);
  if (active.length === 0) return false;
  if (active.every((p) => p.finalized)) {
    resolveRevealAndDay(state);
    return true;
  }
  return false;
}

export function applyGameAction(
  state: CanonicalGameState,
  uid: string,
  action: GameAction
): ActionResult {
  const res = applyGameActionCore(state, uid, action);
  if (!res.ok) return res;

  // Automatically let Medium AI bots take their turns after human actions
  const actorIsBot = Boolean(state.players[uid]?.isBot);
  if (
    !actorIsBot &&
    action.type !== 'setTheme' &&
    action.type !== 'addBot' &&
    action.type !== 'removeBot' &&
    (state.phase === 'crate' || state.phase === 'night')
  ) {
    const reactToContracts =
      action.type === 'sendOffer' || action.type === 'postContract';
    const botTriggered = runPendingBots(state, applyGameActionCore, reactToContracts);
    if (botTriggered) {
      return { ok: true, triggeredReveal: true };
    }
  }

  return res;
}

function applyGameActionCore(
  state: CanonicalGameState,
  uid: string,
  action: GameAction
): ActionResult {
  const player = state.players[uid];
  if (!player) {
    return { ok: false, error: 'You are not in this room.' };
  }

  // Theme can be toggled in any phase
  if (action.type === 'setTheme') {
    player.theme = action.theme === 'dark' ? 'dark' : 'light';
    state.updatedAt = Date.now();
    return { ok: true, triggeredReveal: false };
  }

  if (action.type === 'addBot') {
    const res = addBotToRoom(state, uid);
    if (!res.ok) return res;
    return { ok: true, triggeredReveal: false };
  }

  if (action.type === 'removeBot') {
    const res = removeBotFromRoom(state, uid, action.targetUid);
    if (!res.ok) return res;
    return { ok: true, triggeredReveal: false };
  }

  if (action.type === 'leaveGame') {
    if (state.phase === 'lobby') {
      // Host leaving a lobby is handled by the store (room is deleted).
      if (uid !== state.hostUid) {
        state.playerIds = state.playerIds.filter((id) => id !== uid);
        delete state.players[uid];
      }
      state.updatedAt = Date.now();
      return { ok: true, triggeredReveal: false };
    }
    if (player.removed) return { ok: true, triggeredReveal: false };

    player.removed = true;
    player.connected = false;
    player.tonightOrderPick = null;
    player.tonightCardPicks = [];
    player.finalized = false;
    for (const c of state.contracts) {
      if (c.status === 'active' && (c.posterUid === uid || c.offererUid === uid)) {
        c.status = 'ended';
        c.endReason = 'Player left';
      }
    }
    for (const p of state.posts) {
      if (p.posterUid === uid && p.status === 'open') p.status = 'expired';
    }
    for (const o of state.offers) {
      if (o.offererUid === uid && o.status === 'pending') o.status = 'withdrawn';
    }
    state.actionLog.push({ round: state.round, phase: state.phase, uid, action });
    let triggered = false;
    if (state.phase === 'crate') maybeFinishCratePhase(state);
    else if (state.phase === 'night') triggered = maybeAdvanceNight(state);
    state.updatedAt = Date.now();
    return { ok: true, triggeredReveal: triggered };
  }

  if (action.type === 'startGame') {
    const res = startGame(state, uid);
    if (!res.ok) return res;
    state.actionLog.push({ round: state.round, phase: state.phase, uid, action });
    return { ok: true, triggeredReveal: false };
  }

  if (action.type === 'removePlayer') {
    if (uid !== state.hostUid) {
      return { ok: false, error: 'Only the host can remove a player.' };
    }
    const target = state.players[action.targetUid];
    if (!target || target.removed) {
      return { ok: false, error: 'Target player not found.' };
    }
    if (action.targetUid === state.hostUid) {
      return { ok: false, error: 'The host cannot remove themselves.' };
    }
    target.removed = true;
    target.connected = false;
    target.tonightOrderPick = null;
    target.tonightCardPicks = [];
    target.finalized = false;

    // Spec §10.4: end their contracts with no fees; withdraw their posts & offers
    for (const c of state.contracts) {
      if (c.status === 'active' && (c.posterUid === target.uid || c.offererUid === target.uid)) {
        c.status = 'ended';
        c.endReason = 'Player removed';
      }
    }
    for (const p of state.posts) {
      if (p.posterUid === target.uid && p.status === 'open') {
        p.status = 'expired';
      }
    }
    for (const o of state.offers) {
      if (o.offererUid === target.uid && o.status === 'pending') {
        o.status = 'withdrawn';
      }
    }

    state.actionLog.push({ round: state.round, phase: state.phase, uid, action });
    const triggered = state.phase === 'night' ? maybeAdvanceNight(state) : false;
    state.updatedAt = Date.now();
    return { ok: true, triggeredReveal: triggered };
  }

  if (player.removed) {
    return { ok: false, error: 'You have been removed from this game.' };
  }

  if (action.type === 'chooseCrate') {
    const res = applyCrateChoice(state, uid, action.choice);
    if (!res.ok) return res;
    state.actionLog.push({ round: state.round, phase: state.phase, uid, action });
    return { ok: true, triggeredReveal: false };
  }

  if (state.phase !== 'night') {
    return { ok: false, error: 'Actions can only be taken during the night.' };
  }

  if (action.type === 'unfinalize') {
    player.finalized = false;
    state.actionLog.push({ round: state.round, phase: state.phase, uid, action });
    state.updatedAt = Date.now();
    return { ok: true, triggeredReveal: false };
  }

  if (player.finalized) {
    return { ok: false, error: 'Undo Finalize first to make changes.' };
  }

  const recordAndOk = (triggeredReveal = false): ActionResult => {
    state.actionLog.push({ round: state.round, phase: state.phase, uid, action });
    state.updatedAt = Date.now();
    return { ok: true, triggeredReveal };
  };

  switch (action.type) {
    case 'vendorBuy': {
      if (player.cash < 0) {
        return { ok: false, error: "You can't buy from the vendor while your cash is negative." };
      }
      if (isEventActive(state, 'vendor_closed')) {
        return { ok: false, error: 'The vendor is closed for selling right now.' };
      }
      let totalQty = 0;
      for (const raw of RAW_MATERIALS) {
        const q = action.items[raw] ?? 0;
        if (!Number.isInteger(q) || q < 0) {
          return { ok: false, error: 'Invalid buy quantity.' };
        }
        totalQty += q;
      }
      if (totalQty === 0) return { ok: false, error: 'Select at least 1 unit to buy.' };
      const limit = getVendorRawLimit(player);
      if (player.vendorBuysTonight + totalQty > limit) {
        return { ok: false, error: `You can buy at most ${limit} raw units tonight (${limit - player.vendorBuysTonight} left).` };
      }
      const unitPrice = getVendorRawPrice(state, player);
      const totalCost = totalQty * unitPrice;
      const availableCash = player.cash - getReservedCash(state, player);
      if (availableCash < totalCost) {
        return { ok: false, error: `Not enough unreserved cash (need $${totalCost}, have $${availableCash}).` };
      }
      player.cash -= totalCost;
      player.vendorBuysTonight += totalQty;
      for (const raw of RAW_MATERIALS) {
        const q = action.items[raw] ?? 0;
        if (q > 0) player.stock[raw] += q;
      }
      return recordAndOk();
    }

    case 'vendorSell': {
      const { material, qty, useSalesOffice } = action;
      if (!isMaterialId(material) || !Number.isInteger(qty) || qty <= 0) {
        return { ok: false, error: 'Invalid sell request.' };
      }
      const reserved = getReservedGoods(state, player);
      const available = player.stock[material] - reserved[material];
      if (qty > available) {
        return { ok: false, error: `Only ${available} unreserved unit(s) available to sell.` };
      }
      let fullValue = false;
      if (useSalesOffice) {
        if (!hasFactoryUpgrade(player, 'sales_office')) {
          return { ok: false, error: 'You do not own Sales office.' };
        }
        if (player.salesOfficeUsedTonight) {
          return { ok: false, error: 'You already used Sales office tonight.' };
        }
        if (qty !== 1) {
          return { ok: false, error: 'Sales office applies to exactly 1 unit per night.' };
        }
        if (material === 'cable' || material === 'alloy') {
          return { ok: false, error: 'Sales office only applies to raw materials or products.' };
        }
        fullValue = true;
        player.salesOfficeUsedTonight = true;
      }
      const unitPrice = getVendorSellPrice(state, material, fullValue);
      player.stock[material] -= qty;
      player.cash += unitPrice * qty;
      return recordAndOk();
    }

    case 'setMachine': {
      const machine = player.machines.find((m) => m.instanceId === action.instanceId);
      if (!machine) return { ok: false, error: 'Machine not found.' };
      if (!['off', 'once', 'twice', 'three'].includes(action.runSetting)) {
        return { ok: false, error: 'Invalid run setting.' };
      }
      if (action.runSetting === 'three' && machine.attachedUpgrade !== 'overdrive') {
        return { ok: false, error: 'Three times requires Overdrive attached to this machine.' };
      }
      machine.runSetting = action.runSetting;
      return recordAndOk();
    }

    case 'setRetoolRecipe': {
      const machine = player.machines.find((m) => m.instanceId === action.instanceId);
      if (!machine) return { ok: false, error: 'Machine not found.' };
      if (machine.attachedUpgrade !== 'retool_frame') {
        return { ok: false, error: 'This machine does not have a Retool frame attached.' };
      }
      if (!BASIC_MACHINE_IDS.includes(action.recipeCardId)) {
        return { ok: false, error: 'Choose one of the 4 basic recipes.' };
      }
      machine.retoolRecipe = action.recipeCardId;
      return recordAndOk();
    }

    case 'throwAwayMachine': {
      const idx = player.machines.findIndex((m) => m.instanceId === action.instanceId);
      if (idx === -1) return { ok: false, error: 'Machine not found.' };
      // Spec §5.6: no cost or refund; attached upgrade is lost
      player.machines.splice(idx, 1);
      return recordAndOk();
    }

    case 'attachUpgrade': {
      const upIdx = player.unattachedUpgrades.indexOf(action.upgradeType);
      if (upIdx === -1) return { ok: false, error: 'You do not have that unattached upgrade.' };
      const machine = player.machines.find((m) => m.instanceId === action.instanceId);
      if (!machine) return { ok: false, error: 'Machine not found.' };
      if (machine.attachedUpgrade !== null) {
        return { ok: false, error: 'That machine already has an upgrade attached.' };
      }
      const card = MACHINE_BY_ID[machine.cardId];
      if (action.upgradeType === 'retool_frame' && card.type !== 'basic') {
        return { ok: false, error: 'Retool frame can only attach to basic machines.' };
      }
      if (action.upgradeType === 'lean_design') {
        const chosen = action.leanInput;
        if (!chosen || (card.inputs[chosen] ?? 0) < 2) {
          return { ok: false, error: 'Lean design requires an input with quantity 2 or more.' };
        }
        machine.leanInput = chosen;
      }
      machine.attachedUpgrade = action.upgradeType;
      player.unattachedUpgrades.splice(upIdx, 1);
      return recordAndOk();
    }

    case 'chooseDeepShaftsMine': {
      if (!player.pendingDeepShaftsChoice) {
        return { ok: false, error: 'No Deep shafts choice pending.' };
      }
      if (!player.company || !isRawMaterial(action.material)) {
        return { ok: false, error: 'Invalid mine material.' };
      }
      const startingMines = COMPANIES[player.company].mines;
      if (!startingMines.includes(action.material)) {
        return { ok: false, error: 'Deep shafts must boost one of your starting mines.' };
      }
      player.mines[action.material] += 1;
      player.pendingDeepShaftsChoice = false;
      return recordAndOk();
    }

    case 'choosePrivateOrder': {
      if (player.privateOrderCandidates.length < 2) {
        return { ok: false, error: 'No Private client choice pending.' };
      }
      if (!player.privateOrderCandidates.includes(action.cardId)) {
        return { ok: false, error: 'Choose one of the drawn private orders.' };
      }
      const discarded = player.privateOrderCandidates.find((id) => id !== action.cardId);
      if (discarded !== undefined) {
        state.smallOrderDiscard.push(discarded);
      }
      player.privateOrderId = action.cardId;
      player.privateOrderCandidates = [];
      if (player.tonightOrderPick?.kind === 'private') {
        const order = ORDER_BY_ID[action.cardId];
        if (!hasEnoughGoods(player.stock, order.needs)) {
          player.tonightOrderPick = null;
        }
      }
      return recordAndOk();
    }

    case 'pickOrder': {
      if (action.pick === null) {
        player.tonightOrderPick = null;
        return recordAndOk();
      }
      let orderId: number | null = null;
      if (action.pick.kind === 'public') {
        const slot = state.publicOrders[action.pick.slotIndex];
        orderId = slot?.cardId ?? null;
      } else {
        orderId = player.privateOrderId;
      }
      if (orderId === null) return { ok: false, error: 'Order slot is empty.' };
      const order = ORDER_BY_ID[orderId];
      if (!hasEnoughGoods(player.stock, order.needs)) {
        return { ok: false, error: 'You do not have all the goods needed for that order.' };
      }
      player.tonightOrderPick = action.pick;
      return recordAndOk();
    }

    case 'pickCard': {
      if (player.cash < 0) {
        return { ok: false, error: "You can't pick cards or deeds while your cash is negative." };
      }
      const maxPicks = getMaxCardPicks(state);
      // If at single-pick mode and already picked 1, replace it smoothly
      let workingPicks = [...player.tonightCardPicks];
      if (maxPicks === 1 && workingPicks.length >= 1) {
        workingPicks = [];
      }
      if (workingPicks.length >= maxPicks) {
        return { ok: false, error: `You can only make ${maxPicks} card pick(s) tonight.` };
      }

      // Spec §12.4: Builders' week can't pick the same card twice (except 2 deeds)
      const incomingPick = action.pick;
      if (
        incomingPick.kind !== 'deed' &&
        workingPicks.some(
          (p) =>
            p.kind !== 'deed' &&
            p.kind === incomingPick.kind &&
            p.position === incomingPick.position
        )
      ) {
        return { ok: false, error: "You can't pick the same card twice." };
      }

      if (action.pick.kind === 'upgrade') {
        const slot = state.upgradeRow[action.pick.position];
        if (!slot) return { ok: false, error: 'Upgrade slot is empty.' };
        if (isFactoryUpgradeAlreadyOwnedOrQueued(player, slot.cardId)) {
          return { ok: false, error: "You can't own two of the same factory upgrade." };
        }
      } else if (action.pick.kind === 'machine') {
        if (!state.machineRow[action.pick.position]) {
          return { ok: false, error: 'Machine slot is empty.' };
        }
      }

      const priorDeeds = workingPicks.filter((p) => p.kind === 'deed').length;
      const price = getCardPickPrice(state, player, action.pick, priorDeeds);
      if (price === null) {
        return { ok: false, error: 'You have already reached the deed limit (5).' };
      }
      const prevReserved = (() => {
        let sum = 0;
        let d = 0;
        for (const wp of workingPicks) {
          sum += getCardPickPrice(state, player, wp, d) ?? 0;
          if (wp.kind === 'deed') d++;
        }
        return sum;
      })();
      if (player.cash < prevReserved + price) {
        return { ok: false, error: `Not enough cash (need $${prevReserved + price}, have $${player.cash}).` };
      }

      player.tonightCardPicks = [...workingPicks, action.pick];
      return recordAndOk();
    }

    case 'unpickCard': {
      if (action.index < 0 || action.index >= player.tonightCardPicks.length) {
        return { ok: false, error: 'Card pick not found.' };
      }
      player.tonightCardPicks.splice(action.index, 1);
      return recordAndOk();
    }

    case 'clearCardPicks': {
      player.tonightCardPicks = [];
      return recordAndOk();
    }

    case 'postContract': {
      if (countOpenPosts(state, uid) >= GAME_CONSTANTS.MAX_OPEN_POSTS) {
        return { ok: false, error: `You can have at most ${GAME_CONSTANTS.MAX_OPEN_POSTS} open posts.` };
      }
      if (!validSideForTerms(action.terms, action.posterSide)) {
        return { ok: false, error: 'Invalid side for that contract type.' };
      }
      const err = validateTerms(action.terms);
      if (err) return { ok: false, error: err };
      if (player.cash < 0 && termsNeedsCash(action.terms, action.posterSide, true)) {
        return { ok: false, error: "You can't post cash contracts while your cash is negative." };
      }
      const post: ContractPost = {
        id: `p_${state.nextId++}`,
        posterUid: uid,
        posterSide: action.posterSide,
        terms: { ...action.terms },
        roundPosted: state.round,
        expiresRound: state.round + 1,
        status: 'open',
        declinedBy: [],
        acceptedOfferId: null,
      };
      state.posts.push(post);
      return recordAndOk();
    }

    case 'sendOffer': {
      const post = state.posts.find((p) => p.id === action.postId);
      if (!post || post.status !== 'open' || post.roundPosted !== state.round) {
        return { ok: false, error: 'That post is no longer open for offers.' };
      }
      if (post.posterUid === uid) {
        return { ok: false, error: "You can't make an offer on your own post." };
      }
      if (countOpenOffers(state, uid) >= GAME_CONSTANTS.MAX_OPEN_OFFERS) {
        return { ok: false, error: `You can have at most ${GAME_CONSTANTS.MAX_OPEN_OFFERS} open offers.` };
      }
      if (action.terms.kind !== post.terms.kind) {
        return { ok: false, error: "Contract type can't be changed." };
      }
      const err = validateTerms(action.terms);
      if (err) return { ok: false, error: err };
      if (player.cash < 0 && termsNeedsCash(action.terms, post.posterSide, false)) {
        return { ok: false, error: "You can't send cash offers while your cash is negative." };
      }
      // Replace any existing pending offer from this player on this post
      for (const existing of state.offers) {
        if (existing.postId === post.id && existing.offererUid === uid && existing.status === 'pending') {
          existing.status = 'withdrawn';
        }
      }
      const poster = state.players[post.posterUid];
      const hasBroker = poster && hasFactoryUpgrade(poster, 'broker');
      const offer: ContractOffer = {
        id: `o_${state.nextId++}`,
        postId: post.id,
        offererUid: uid,
        terms: { ...action.terms },
        roundSent: state.round,
        visibleAtRound: hasBroker ? state.round : state.round + 1,
        status: 'pending',
      };
      state.offers.push(offer);
      return recordAndOk();
    }

    case 'withdrawOffer': {
      const offer = state.offers.find((o) => o.id === action.offerId);
      if (!offer || offer.offererUid !== uid || offer.status !== 'pending') {
        return { ok: false, error: 'Offer cannot be withdrawn.' };
      }
      if (offer.roundSent !== state.round) {
        return { ok: false, error: 'Offers become binding after the night they are sent.' };
      }
      offer.status = 'withdrawn';
      return recordAndOk();
    }

    case 'declinePost': {
      const post = state.posts.find((p) => p.id === action.postId);
      if (!post || post.status !== 'open') {
        return { ok: false, error: 'Post not found.' };
      }
      if (!post.declinedBy.includes(uid)) {
        post.declinedBy.push(uid);
      }
      return recordAndOk();
    }

    case 'acceptOffer': {
      const offer = state.offers.find((o) => o.id === action.offerId);
      if (!offer || offer.status !== 'pending') {
        return { ok: false, error: 'Offer not found or no longer pending.' };
      }
      const post = state.posts.find((p) => p.id === offer.postId);
      if (!post || post.posterUid !== uid || post.status !== 'open') {
        return { ok: false, error: 'You cannot accept this offer.' };
      }
      const hasBroker = hasFactoryUpgrade(player, 'broker');
      if (offer.visibleAtRound > state.round && !hasBroker) {
        return { ok: false, error: 'Offers arrive the next night (unless you own Broker).' };
      }
      if (countActiveSignedContracts(state, uid) >= getMaxSignedContracts(player)) {
        return { ok: false, error: 'You are already at your signed contract limit.' };
      }
      post.acceptedOfferId = offer.id;
      return recordAndOk();
    }

    case 'cancelContract': {
      const contract = state.contracts.find((c) => c.id === action.contractId);
      if (!contract || contract.status !== 'active') {
        return { ok: false, error: 'Active contract not found.' };
      }
      if (contract.posterUid !== uid && contract.offererUid !== uid) {
        return { ok: false, error: 'You are not a party to this contract.' };
      }
      if (contract.type === 'loan' || contract.type === 'iou') {
        return { ok: false, error: "Loans and IOUs can't be cancelled." };
      }
      const otherUid = contract.posterUid === uid ? contract.offererUid : contract.posterUid;
      const other = state.players[otherUid];
      const fee = getCancelFee(state, player, contract);
      player.cash -= fee;
      if (other) other.cash += fee;
      contract.status = 'cancelled';
      contract.endReason = fee === 0 ? 'Cancelled (free)' : `Cancelled ($${fee} fee)`;
      return recordAndOk();
    }

    case 'proposeRateChange': {
      const contract = state.contracts.find((c) => c.id === action.contractId);
      if (!contract || contract.status !== 'active') {
        return { ok: false, error: 'Active contract not found.' };
      }
      if (contract.posterUid !== uid && contract.offererUid !== uid) {
        return { ok: false, error: 'You are not a party to this contract.' };
      }
      if (contract.terms.kind !== 'supply' && contract.terms.kind !== 'swap') {
        return { ok: false, error: 'Rate changes apply only to Supply or Swap contracts.' };
      }
      if (
        action.pricePerDay !== undefined &&
        (contract.terms.kind !== 'supply' ||
          !isWholeInt(action.pricePerDay, GAME_CONSTANTS.MIN_CONTRACT_CASH, GAME_CONSTANTS.MAX_CONTRACT_CASH))
      ) {
        return { ok: false, error: 'Invalid new price.' };
      }
      if (
        action.days !== undefined &&
        !isWholeInt(action.days, GAME_CONSTANTS.MIN_CONTRACT_DAYS, GAME_CONSTANTS.MAX_CONTRACT_DAYS)
      ) {
        return { ok: false, error: 'Invalid new length (1–5 days).' };
      }
      if (
        action.feePerDayLeft !== undefined &&
        !isWholeInt(action.feePerDayLeft, GAME_CONSTANTS.MIN_CONTRACT_FEE, GAME_CONSTANTS.MAX_CONTRACT_FEE)
      ) {
        return { ok: false, error: 'Invalid new fee ($0–$20).' };
      }
      contract.pendingRateChange = {
        proposedByUid: uid,
        roundProposed: state.round,
        visibleAtRound: state.round + 1,
        pricePerDay: action.pricePerDay,
        days: action.days,
        feePerDayLeft: action.feePerDayLeft,
      };
      return recordAndOk();
    }

    case 'answerRateChange': {
      const contract = state.contracts.find((c) => c.id === action.contractId);
      if (!contract || contract.status !== 'active' || !contract.pendingRateChange) {
        return { ok: false, error: 'No pending rate change found.' };
      }
      if (contract.posterUid !== uid && contract.offererUid !== uid) {
        return { ok: false, error: 'You are not a party to this contract.' };
      }
      if (contract.pendingRateChange.proposedByUid === uid) {
        return { ok: false, error: "You can't answer your own rate change proposal." };
      }
      if (contract.pendingRateChange.visibleAtRound > state.round) {
        return { ok: false, error: 'That rate change arrives tomorrow night.' };
      }
      if (action.accept) {
        const rc = contract.pendingRateChange;
        if (contract.terms.kind === 'supply') {
          if (rc.pricePerDay !== undefined) contract.terms.pricePerDay = rc.pricePerDay;
          if (rc.days !== undefined) {
            contract.terms.days = rc.days;
            contract.daysLeft = rc.days;
          }
          if (rc.feePerDayLeft !== undefined) contract.terms.feePerDayLeft = rc.feePerDayLeft;
        } else if (contract.terms.kind === 'swap') {
          if (rc.days !== undefined) {
            contract.terms.days = rc.days;
            contract.daysLeft = rc.days;
          }
          if (rc.feePerDayLeft !== undefined) contract.terms.feePerDayLeft = rc.feePerDayLeft;
        }
      }
      contract.pendingRateChange = null;
      return recordAndOk();
    }

    case 'finalize': {
      const maxSlots = getMaxMachineSlots(player);
      if (player.machines.length > maxSlots) {
        return {
          ok: false,
          error: `You have ${player.machines.length} machines but only ${maxSlots} slots. Throw one away before finalizing.`,
        };
      }
      if (player.pendingDeepShaftsChoice) {
        return { ok: false, error: 'Choose which starting mine gets Deep shafts (+1/day) first.' };
      }
      // Spec §7.4: Private client — if finalizing without choosing, keep the first drawn card
      if (player.privateOrderCandidates.length >= 2) {
        const keep = player.privateOrderCandidates[0];
        const discard = player.privateOrderCandidates[1];
        state.smallOrderDiscard.push(discard);
        player.privateOrderId = keep;
        player.privateOrderCandidates = [];
      }
      // Re-verify order pick goods and card pick cash
      if (player.tonightOrderPick) {
        const oid =
          player.tonightOrderPick.kind === 'public'
            ? state.publicOrders[player.tonightOrderPick.slotIndex].cardId
            : player.privateOrderId;
        if (oid === null || !hasEnoughGoods(player.stock, ORDER_BY_ID[oid].needs)) {
          return { ok: false, error: 'You no longer hold the goods for your picked order.' };
        }
      }
      const reservedCash = getReservedCash(state, player);
      if (player.cash < reservedCash) {
        return { ok: false, error: 'You no longer have enough cash for your card pick(s).' };
      }

      player.finalized = true;
      state.actionLog.push({ round: state.round, phase: state.phase, uid, action });
      const triggered = maybeAdvanceNight(state);
      state.updatedAt = Date.now();
      return { ok: true, triggeredReveal: triggered };
    }
  }
}

export function isValidRawMaterial(x: string): x is RawMaterial {
  return (RAW_MATERIALS as string[]).includes(x);
}
