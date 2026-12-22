import {
  ALL_MATERIALS,
  GAME_CONSTANTS,
  MATERIAL_META,
  RAW_MATERIALS,
  cloneMaterialBag,
  emptyMaterialBag,
} from './constants';
import { EVENT_BY_ID, MACHINE_BY_ID, ORDER_BY_ID, UPGRADE_BY_ID } from './cards';
import type {
  CanonicalGameState,
  CardPick,
  EventType,
  MachineCard,
  MaterialBag,
  MaterialId,
  OwnedMachine,
  PartialMaterials,
  PlayerState,
  RawBag,
  RawMaterial,
} from './types';

export function hasFactoryUpgrade(player: PlayerState, upgrade: PlayerState['factoryUpgrades'][number]): boolean {
  return player.factoryUpgrades.includes(upgrade);
}

export function getMaxMachineSlots(player: PlayerState): number {
  return (
    GAME_CONSTANTS.BASE_MACHINE_SLOTS +
    (hasFactoryUpgrade(player, 'expansion') ? GAME_CONSTANTS.EXPANSION_EXTRA_SLOTS : 0)
  );
}

export function getMaxTalks(player: PlayerState): number {
  return (
    GAME_CONSTANTS.BASE_TALK_LIMIT +
    (hasFactoryUpgrade(player, 'trade_office') ? GAME_CONSTANTS.TRADE_OFFICE_EXTRA_TALKS : 0)
  );
}

export function getActiveEventId(state: CanonicalGameState): EventType | null {
  if (!state.currentEvent) return null;
  if (state.round >= state.currentEvent.startsRound && state.round <= state.currentEvent.endsRound) {
    return state.currentEvent.cardId;
  }
  return null;
}

export function isEventActive(state: CanonicalGameState, eventId: EventType): boolean {
  return getActiveEventId(state) === eventId;
}

export function getMaxCardPicks(state: CanonicalGameState): number {
  return isEventActive(state, 'builders_week')
    ? GAME_CONSTANTS.BUILDERS_WEEK_CARD_PICKS
    : GAME_CONSTANTS.BASE_CARD_PICKS_PER_NIGHT;
}

export function getVendorRawPrice(state: CanonicalGameState, player: PlayerState): number {
  if (isEventActive(state, 'vendor_sale')) {
    return GAME_CONSTANTS.VENDOR_SALE_RAW_PRICE;
  }
  if (hasFactoryUpgrade(player, 'vendor_account')) {
    return GAME_CONSTANTS.VENDOR_ACCOUNT_RAW_PRICE;
  }
  return GAME_CONSTANTS.VENDOR_RAW_PRICE;
}

export function getVendorRawLimit(player: PlayerState): number {
  return hasFactoryUpgrade(player, 'vendor_account')
    ? GAME_CONSTANTS.VENDOR_ACCOUNT_RAW_LIMIT
    : GAME_CONSTANTS.VENDOR_RAW_LIMIT;
}

export function getVendorSellPrice(
  state: CanonicalGameState,
  material: MaterialId,
  useFullValue: boolean
): number {
  const full = MATERIAL_META[material].value;
  if (useFullValue || isEventActive(state, 'surplus_sale')) {
    return full;
  }
  return Math.floor(full * GAME_CONSTANTS.VENDOR_BUY_RATIO);
}

export function getDiscountedRowPrice(player: PlayerState, basePrice: number): number {
  if (!hasFactoryUpgrade(player, 'purchasing_office')) {
    return basePrice;
  }
  return Math.max(
    GAME_CONSTANTS.MIN_CARD_PRICE,
    basePrice - GAME_CONSTANTS.PURCHASING_OFFICE_DISCOUNT
  );
}

export function getNextDeedPrice(deedsOwned: number): number | null {
  if (deedsOwned >= GAME_CONSTANTS.MAX_DEEDS) return null;
  return GAME_CONSTANTS.DEED_PRICES[deedsOwned];
}

export function getCardPickPrice(
  state: CanonicalGameState,
  player: PlayerState,
  pick: CardPick,
  priorDeedsInTonightPicks = 0
): number | null {
  if (pick.kind === 'machine') {
    const slot = state.machineRow[pick.position];
    if (!slot) return null;
    return getDiscountedRowPrice(player, slot.price);
  }
  if (pick.kind === 'upgrade') {
    const slot = state.upgradeRow[pick.position];
    if (!slot) return null;
    return getDiscountedRowPrice(player, slot.price);
  }
  return getNextDeedPrice(player.deedsBought + priorDeedsInTonightPicks);
}

export function getReservedCash(state: CanonicalGameState, player: PlayerState): number {
  let total = 0;
  let deedsSoFar = 0;
  for (const pick of player.tonightCardPicks) {
    const price = getCardPickPrice(state, player, pick, deedsSoFar);
    if (price !== null) {
      total += price;
    }
    if (pick.kind === 'deed') {
      deedsSoFar++;
    }
  }
  return total;
}

export function getReservedGoods(state: CanonicalGameState, player: PlayerState): MaterialBag {
  const bag = emptyMaterialBag();
  const pick = player.tonightOrderPick;
  if (!pick) return bag;

  let orderId: number | null = null;
  if (pick.kind === 'public') {
    orderId = state.publicOrders[pick.slotIndex]?.cardId ?? null;
  } else {
    orderId = player.privateOrderId;
  }
  if (orderId === null) return bag;
  const order = ORDER_BY_ID[orderId];
  if (!order) return bag;
  for (const mat of ALL_MATERIALS) {
    bag[mat] = order.needs[mat] ?? 0;
  }
  return bag;
}

export function hasEnoughGoods(stock: MaterialBag, needs: PartialMaterials): boolean {
  for (const mat of ALL_MATERIALS) {
    const req = needs[mat] ?? 0;
    if (req > 0 && stock[mat] < req) return false;
  }
  return true;
}

export function subtractGoods(stock: MaterialBag, needs: PartialMaterials): void {
  for (const mat of ALL_MATERIALS) {
    const req = needs[mat] ?? 0;
    if (req > 0) stock[mat] -= req;
  }
}

export function addGoods(stock: MaterialBag, delta: PartialMaterials): void {
  for (const mat of ALL_MATERIALS) {
    const add = delta[mat] ?? 0;
    if (add !== 0) stock[mat] += add;
  }
}

export function getEffectiveMachineCard(machine: OwnedMachine): MachineCard {
  if (machine.attachedUpgrade === 'retool_frame' && machine.retoolRecipe) {
    return MACHINE_BY_ID[machine.retoolRecipe];
  }
  return MACHINE_BY_ID[machine.cardId];
}

export function getEffectiveMineOutputs(state: CanonicalGameState, player: PlayerState): RawBag {
  const result: RawBag = { ...player.mines };
  const activeEvent = getActiveEventId(state);
  const target = state.currentEvent?.target ?? null;

  for (const raw of RAW_MATERIALS) {
    if (activeEvent === 'mine_strike' && target === raw) {
      result[raw] = Math.ceil(result[raw] / 2);
    } else if (activeEvent === 'rich_vein' && target === raw && result[raw] > 0) {
      result[raw] = result[raw] + 2;
    }
  }
  return result;
}

export function getMachineMaxRuns(state: CanonicalGameState, machine: OwnedMachine): number {
  if (machine.runSetting === 'off') return 0;
  let base = 1;
  if (machine.runSetting === 'twice') base = 2;
  else if (machine.runSetting === 'three') {
    base = machine.attachedUpgrade === 'overdrive' ? 3 : 2;
  }

  const activeEvent = getActiveEventId(state);
  if (activeEvent === 'power_cut') {
    return Math.min(base, 1);
  }
  if (activeEvent === 'cheap_power') {
    return base + 1;
  }
  return base;
}

/**
 * Spec §5.4: Protected goods for a player on day `round`.
 * Machines may only consume stock above the amount the player must ship that day.
 */
export function getProtectedGoodsForDay(
  _state: CanonicalGameState,
  _uid: string,
  _dayNumber = _state.round
): MaterialBag {
  // Trades between players happen at the reveal, so nothing is held back from machines.
  return emptyMaterialBag();
}

/** Talks that still count toward a player's limit: open, or accepted and waiting for the reveal. */
export function countOpenTalks(state: CanonicalGameState, uid: string): number {
  return (state.talks ?? []).filter(
    (t) => (t.status === 'open' || t.status === 'accepted') && (t.ownerUid === uid || t.otherUid === uid)
  ).length;
}

/** Can `uid` see proposals sent to them on the same night (Broker or the Fast talks event)? */
export function talksArriveSameNight(state: CanonicalGameState, uid: string): boolean {
  const p = state.players[uid];
  return Boolean(p && hasFactoryUpgrade(p, 'broker')) || isEventActive(state, 'fast_talks');
}

/**
 * The default offers for a company: sell the two raw materials it mines,
 * buy the two it doesn't.
 */
export function defaultTradeOffersFor(mines: readonly RawMaterial[]): Array<{ side: 'buy' | 'sell'; material: RawMaterial }> {
  const out: Array<{ side: 'buy' | 'sell'; material: RawMaterial }> = [];
  for (const raw of RAW_MATERIALS) {
    out.push({ side: mines.includes(raw) ? 'sell' : 'buy', material: raw });
  }
  return out;
}

export function getMachineRunInputs(
  machine: OwnedMachine,
  runIndex: number
): PartialMaterials {
  const card = getEffectiveMachineCard(machine);
  const inputs: PartialMaterials = { ...card.inputs };
  if (runIndex === 0 && machine.attachedUpgrade === 'lean_design' && machine.leanInput) {
    const cur = inputs[machine.leanInput] ?? 0;
    if (cur >= 2) {
      inputs[machine.leanInput] = cur - 1;
    }
  }
  return inputs;
}

export function getPremiumFinishBonusGoods(player: PlayerState): Set<MaterialId> {
  const goods = new Set<MaterialId>();
  for (const machine of player.machines) {
    if (machine.attachedUpgrade !== 'premium_finish') continue;
    const card = getEffectiveMachineCard(machine);
    for (const mat of ALL_MATERIALS) {
      if ((card.outputs[mat] ?? 0) > 0 && MATERIAL_META[mat].tier !== 'raw') {
        goods.add(mat);
      }
    }
  }
  return goods;
}

export function calculateOrderCashBonus(
  state: CanonicalGameState,
  player: PlayerState,
  orderId: number
): number {
  const order = ORDER_BY_ID[orderId];
  if (!order) return 0;
  let bonus = 0;

  // Product boom: +$20 per unit of boom product
  if (isEventActive(state, 'product_boom') && state.currentEvent?.target) {
    const targetQty = order.needs[state.currentEvent.target] ?? 0;
    bonus += targetQty * GAME_CONSTANTS.PRODUCT_BOOM_BONUS;
  }

  // Premium finish: +$10 per unit of goods made by any of player's Premium finish machines (non-stacking)
  const premiumGoods = getPremiumFinishBonusGoods(player);
  for (const mat of premiumGoods) {
    const qty = order.needs[mat] ?? 0;
    if (qty > 0) {
      bonus += qty * GAME_CONSTANTS.PREMIUM_FINISH_BONUS;
    }
  }

  return bonus;
}

/**
 * Dry-run Day steps 1-2 for a single player
 * so Factory tab material cards can show "Tomorrow +X" / "Tomorrow -X".
 */
export function previewTomorrowStockDelta(
  state: CanonicalGameState,
  uid: string
): MaterialBag {
  const player = state.players[uid];
  if (!player) return emptyMaterialBag();

  const start = cloneMaterialBag(player.stock);
  const sim = cloneMaterialBag(player.stock);

  // Subtract reserved order goods if player picked an order tonight
  const reserved = getReservedGoods(state, player);
  subtractGoods(sim, reserved);

  // Day step 1: Mines
  const mineOut = getEffectiveMineOutputs(state, player);
  for (const raw of RAW_MATERIALS) {
    sim[raw] += mineOut[raw];
  }

  // Day step 2: Machines in Pass 1 then Pass 2 (respecting protected goods)
  const protectedGoods = getProtectedGoodsForDay(state, uid, state.round);
  const sortedMachines = [...player.machines].sort((a, b) => a.slot - b.slot);

  for (const pass of [1, 2] as const) {
    for (const machine of sortedMachines) {
      const card = getEffectiveMachineCard(machine);
      if (card.pass !== pass) continue;
      const maxRuns = getMachineMaxRuns(state, machine);
      for (let r = 0; r < maxRuns; r++) {
        const inputs = getMachineRunInputs(machine, r);
        let canRun = true;
        for (const mat of ALL_MATERIALS) {
          const req = inputs[mat] ?? 0;
          if (req > 0 && sim[mat] - protectedGoods[mat] < req) {
            canRun = false;
            break;
          }
        }
        if (!canRun) break;
        subtractGoods(sim, inputs);
        addGoods(sim, card.outputs);
      }
    }
  }

  const delta = emptyMaterialBag();
  for (const mat of ALL_MATERIALS) {
    delta[mat] = sim[mat] - start[mat];
  }
  return delta;
}

export function describeEvent(eventId: EventType, target: MaterialId | null): string {
  const def = EVENT_BY_ID[eventId];
  if (!target) return def.effect;
  return def.effect.replace(/the target ore|the boom product/g, MATERIAL_META[target].name.toLowerCase());
}

export function isFactoryUpgradeAlreadyOwnedOrQueued(
  player: PlayerState,
  cardId: number
): boolean {
  const card = UPGRADE_BY_ID[cardId];
  if (!card || card.kind !== 'factory') return false;
  if (player.factoryUpgrades.includes(card.upgradeType as PlayerState['factoryUpgrades'][number])) {
    return true;
  }
  return false;
}

export function getFirstFreeSlot(player: PlayerState): number {
  const used = new Set(player.machines.map((m) => m.slot));
  let slot = 1;
  while (used.has(slot)) slot++;
  return slot;
}
