import { BASIC_MACHINE_IDS, COMPANIES, MACHINE_BY_ID, ORDER_BY_ID, UPGRADE_BY_ID } from './cards';
import {
  GAME_CONSTANTS,
  RAW_MATERIALS,
  isMaterialId,
  isRawMaterial,
} from './constants';
import {
  countOpenTalks,
  getCardPickPrice,
  getMaxCardPicks,
  getMaxMachineSlots,
  getMaxTalks,
  getReservedCash,
  getReservedGoods,
  getVendorRawLimit,
  getVendorRawPrice,
  getVendorSellPrice,
  hasEnoughGoods,
  hasFactoryUpgrade,
  isEventActive,
  isFactoryUpgradeAlreadyOwnedOrQueued,
  talksArriveSameNight,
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
  GameAction,
  RawMaterial,
  TradeTalk,
} from './types';

export type ActionResult =
  | { ok: true; triggeredReveal: boolean }
  | { ok: false; error: string };

function isWholeInt(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
}

function validTradeAmount(qty: unknown, price: unknown): string | null {
  const { MIN_TRADE_UNITS, MAX_TRADE_UNITS, MIN_TRADE_CASH, MAX_TRADE_CASH } = GAME_CONSTANTS;
  if (!isWholeInt(qty, MIN_TRADE_UNITS, MAX_TRADE_UNITS)) {
    return `Amount must be ${MIN_TRADE_UNITS}–${MAX_TRADE_UNITS} units.`;
  }
  if (!isWholeInt(price, MIN_TRADE_CASH, MAX_TRADE_CASH)) {
    return `Price must be $${MIN_TRADE_CASH}–$${MAX_TRADE_CASH}.`;
  }
  return null;
}

/** End every open talk and remove every offer of a player who left or was removed. */
function clearPlayerTrading(state: CanonicalGameState, uid: string, reason: string): void {
  for (const t of state.talks) {
    if ((t.status === 'open' || t.status === 'accepted') && (t.ownerUid === uid || t.otherUid === uid)) {
      t.status = 'ended';
      t.endReason = reason;
    }
  }
  state.tradeOffers = state.tradeOffers.filter((o) => o.ownerUid !== uid);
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
  // Rooms saved before the trading change have no trade fields yet
  state.tradeOffers ??= [];
  state.talks ??= [];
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
    const reactToTrades =
      action.type === 'startTalk' ||
      action.type === 'answerTalk' ||
      action.type === 'addTradeOffer';
    const botTriggered = runPendingBots(state, applyGameActionCore, reactToTrades);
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
    clearPlayerTrading(state, uid, 'The other player left');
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

    // Spec §10.4: end their talks and remove their offers
    clearPlayerTrading(state, target.uid, 'The other player left');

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

    case 'addTradeOffer': {
      if (action.side !== 'buy' && action.side !== 'sell') {
        return { ok: false, error: 'Choose buying or selling.' };
      }
      if (!isMaterialId(action.material)) {
        return { ok: false, error: 'Invalid material.' };
      }
      const dup = state.tradeOffers.some(
        (o) => o.ownerUid === uid && o.side === action.side && o.material === action.material
      );
      if (dup) {
        return { ok: false, error: `You're already ${action.side === 'buy' ? 'buying' : 'selling'} that.` };
      }
      state.tradeOffers.push({
        id: `t_${state.nextId++}`,
        ownerUid: uid,
        side: action.side,
        material: action.material,
        createdRound: state.round,
      });
      return recordAndOk();
    }

    case 'removeTradeOffer': {
      const idx = state.tradeOffers.findIndex((o) => o.id === action.offerId && o.ownerUid === uid);
      if (idx < 0) return { ok: false, error: 'Offer not found.' };
      state.tradeOffers.splice(idx, 1);
      return recordAndOk();
    }

    case 'startTalk': {
      const offer = state.tradeOffers.find((o) => o.id === action.offerId);
      if (!offer) return { ok: false, error: 'That offer is gone.' };
      if (offer.ownerUid === uid) return { ok: false, error: "That's your own offer." };
      const owner = state.players[offer.ownerUid];
      if (!owner || owner.removed) return { ok: false, error: 'That offer is gone.' };
      const already = state.talks.some(
        (t) => t.offerId === offer.id && t.otherUid === uid && (t.status === 'open' || t.status === 'accepted')
      );
      if (already) return { ok: false, error: 'You already have a talk going on this offer.' };
      if (countOpenTalks(state, uid) >= getMaxTalks(player)) {
        return { ok: false, error: `You can have at most ${getMaxTalks(player)} talks going at once.` };
      }
      if (countOpenTalks(state, offer.ownerUid) >= getMaxTalks(owner)) {
        return { ok: false, error: 'That player is busy with other talks right now. Try again later.' };
      }
      const err = validTradeAmount(action.qty, action.price);
      if (err) return { ok: false, error: err };
      const iBuy = offer.side === 'sell';
      const talk: TradeTalk = {
        id: `k_${state.nextId++}`,
        offerId: offer.id,
        ownerUid: offer.ownerUid,
        otherUid: uid,
        material: offer.material,
        sellerUid: iBuy ? offer.ownerUid : uid,
        buyerUid: iBuy ? uid : offer.ownerUid,
        proposals: [
          {
            byUid: uid,
            qty: action.qty,
            price: action.price,
            round: state.round,
            visibleAtRound: talksArriveSameNight(state, offer.ownerUid) ? state.round : state.round + 1,
          },
        ],
        status: 'open',
        openedRound: state.round,
        acceptedRound: null,
        acceptOrder: null,
        endReason: null,
      };
      state.talks.push(talk);
      return recordAndOk();
    }

    case 'answerTalk': {
      const talk = state.talks.find((t) => t.id === action.talkId);
      if (!talk || (talk.ownerUid !== uid && talk.otherUid !== uid)) {
        return { ok: false, error: 'Talk not found.' };
      }
      if (talk.status !== 'open' && !(talk.status === 'accepted' && action.response === 'walk')) {
        return { ok: false, error: 'This talk is over.' };
      }
      if (action.response === 'walk') {
        talk.status = 'walked';
        talk.endReason = 'Someone walked away';
        talk.acceptedRound = null;
        talk.acceptOrder = null;
        return recordAndOk();
      }
      const latest = talk.proposals[talk.proposals.length - 1];
      if (!latest || latest.byUid === uid) {
        return { ok: false, error: "Wait for the other side's answer." };
      }
      if (latest.visibleAtRound > state.round) {
        return { ok: false, error: 'Their price arrives tomorrow night.' };
      }
      if (latest.round === state.round && !talksArriveSameNight(state, uid)) {
        return { ok: false, error: 'Their price arrives tomorrow night.' };
      }
      if (action.response === 'accept') {
        talk.status = 'accepted';
        talk.acceptedRound = state.round;
        talk.acceptOrder = state.nextSignOrder++;
        return recordAndOk();
      }
      if (action.response === 'counter') {
        const err = validTradeAmount(action.qty, action.price);
        if (err) return { ok: false, error: err };
        const otherUid = talk.ownerUid === uid ? talk.otherUid : talk.ownerUid;
        talk.proposals.push({
          byUid: uid,
          qty: action.qty as number,
          price: action.price as number,
          round: state.round,
          visibleAtRound: talksArriveSameNight(state, otherUid) ? state.round : state.round + 1,
        });
        return recordAndOk();
      }
      return { ok: false, error: 'Unknown answer.' };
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
