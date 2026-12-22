import { BASIC_MACHINE_IDS, COMPANIES, MACHINE_BY_ID, ORDER_BY_ID, UPGRADE_BY_ID } from './cards';
import {
  ALL_MATERIALS,
  GAME_CONSTANTS,
  MATERIAL_META,
  RAW_MATERIALS,
  emptyMaterialBag,
  isRawMaterial,
} from './constants';
import {
  countOpenTalks,
  getCardPickPrice,
  getEffectiveMachineCard,
  getEffectiveMineOutputs,
  getMachineMaxRuns,
  getMachineRunInputs,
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
import { nextInt } from './rng';
import type {
  BasicMachineCardId,
  CanonicalGameState,
  CardPick,
  CrateChoice,
  GameAction,
  MaterialBag,
  MaterialId,
  OrderCard,
  OrderPick,
  OwnedMachine,
  PlayerState,
  RawMaterial,
  RunSetting,
} from './types';

export const BOT_ROSTER = [
  { name: 'Clara (Bot)', style: 'trader' as const },
  { name: 'Milo (Bot)', style: 'balanced' as const },
  { name: 'Victor (Bot)', style: 'investor' as const },
];

type BotStyle = 'trader' | 'balanced' | 'investor';

type ApplyFn = (
  state: CanonicalGameState,
  uid: string,
  action: GameAction
) => { ok: boolean; triggeredReveal?: boolean };

function getBotStyle(p: PlayerState): BotStyle {
  if (p.displayName.startsWith('Clara')) return 'trader';
  if (p.displayName.startsWith('Victor')) return 'investor';
  return 'balanced';
}

function getAvailableCash(state: CanonicalGameState, p: PlayerState): number {
  return p.cash - getReservedCash(state, p);
}

function getAvailableStock(state: CanonicalGameState, p: PlayerState): MaterialBag {
  const res = getReservedGoods(state, p);
  const avail = emptyMaterialBag();
  for (const m of ALL_MATERIALS) {
    avail[m] = Math.max(0, p.stock[m] - res[m]);
  }
  return avail;
}

function isUpcomingEventSoon(
  state: CanonicalGameState,
  eventId: CanonicalGameState['upcomingEvents'][number]['cardId'],
  withinRounds = 2
): boolean {
  return state.upcomingEvents.some(
    (ev) => ev.cardId === eventId && ev.startsRound <= state.round + withinRounds
  );
}

/**
 * Returns true if this bot is trailing or tied for lowest points (wins tiebreaks!).
 */
function hasTiebreakAdvantage(state: CanonicalGameState, p: PlayerState): boolean {
  const others = state.playerIds
    .map((id) => state.players[id])
    .filter((o) => o && !o.removed && o.uid !== p.uid);
  if (others.length === 0) return true;
  const minOtherPts = Math.min(...others.map((o) => o.points));
  return p.points <= minOtherPts;
}

/**
 * Choose a smart starting crate based on the bot's company, mines, and Round 1 public orders.
 */
function chooseBotCrate(state: CanonicalGameState, p: PlayerState): CrateChoice {
  const company = p.company ? COMPANIES[p.company] : null;
  if (!company) return { type: 'extra_goods' };

  const style = getBotStyle(p);
  const otherBasicMachines = BASIC_MACHINE_IDS.filter(
    (id) => id !== company.startingMachineCardId
  );
  const otherRawMaterials = RAW_MATERIALS.filter((r) => !company.mines.includes(r));

  // Score extra_goods: check if any visible Round 1 order becomes fillable or nearly fillable
  let extraGoodsScore = 34;
  for (const slot of state.publicOrders) {
    if (slot.cardId === null) continue;
    const o = ORDER_BY_ID[slot.cardId];
    let missing = 0;
    for (const m of ALL_MATERIALS) {
      const need = o.needs[m] ?? 0;
      if (need === 0) continue;
      let have = p.stock[m];
      if (
        (m === 'steel' || m === 'aluminum' || m === 'bronze' || m === 'motor_parts') &&
        m !== company.startingProduct
      ) {
        have += 1;
      }
      if (have < need) missing += need - have;
    }
    if (missing === 0) extraGoodsScore += 65;
    else if (missing === 1) extraGoodsScore += 30;
  }
  // Trader loves starting with diverse products to trade or fill early orders
  if (style === 'trader') extraGoodsScore += 18;

  // Score extra_machine: pick a basic machine that overlaps with company mines AND helps visible orders
  let bestMachine: BasicMachineCardId = otherBasicMachines[0] ?? 1;
  let bestMachineScore = -1;
  for (const mid of otherBasicMachines) {
    const def = MACHINE_BY_ID[mid];
    let overlap = 0;
    for (const [mat] of Object.entries(def.inputs)) {
      if (isRawMaterial(mat) && company.mines.includes(mat)) overlap += 1;
    }
    let orderHit = 0;
    for (const slot of state.publicOrders) {
      if (slot.cardId === null) continue;
      const o = ORDER_BY_ID[slot.cardId];
      for (const outMat of Object.keys(def.outputs) as MaterialId[]) {
        if ((o.needs[outMat] ?? 0) > 0) orderHit += 1;
      }
    }
    const sc = 48 + overlap * 20 + orderHit * 10 + (style === 'balanced' ? 12 : 0);
    if (sc > bestMachineScore) {
      bestMachineScore = sc;
      bestMachine = mid;
    }
  }

  // Score extra_mine: pick a raw ore that feeds the highest-demand other basic recipe
  let bestRaw: RawMaterial = otherRawMaterials[0] ?? 'iron_ore';
  let bestRawWeight = -1;
  for (const raw of otherRawMaterials) {
    let w = 0;
    for (const mid of otherBasicMachines) {
      if ((MACHINE_BY_ID[mid].inputs[raw] ?? 0) > 0) w += 1;
    }
    if (w > bestRawWeight) {
      bestRawWeight = w;
      bestRaw = raw;
    }
  }
  const extraMineScore = 44 + (style === 'investor' ? 22 : 0);

  if (extraGoodsScore >= bestMachineScore && extraGoodsScore >= extraMineScore) {
    return { type: 'extra_goods' };
  }
  if (extraMineScore > bestMachineScore) {
    return { type: 'extra_mine', rawMaterial: bestRaw };
  }
  return { type: 'extra_machine', machineCardId: bestMachine };
}

/**
 * Compute desired output materials from visible Public Orders + Private Order,
 * weighted by points-per-missing-unit and tiebreak position.
 */
function buildDemandMap(state: CanonicalGameState, p: PlayerState): Record<MaterialId, number> {
  const demand: Record<MaterialId, number> = emptyMaterialBag();
  const candidates: Array<{ order: OrderCard; weight: number }> = [];
  const rushActive = isEventActive(state, 'rush_orders') || isUpcomingEventSoon(state, 'rush_orders', 1);
  const tiebreakEdge = hasTiebreakAdvantage(state, p);

  for (const slot of state.publicOrders) {
    if (slot.cardId !== null) {
      const o = ORDER_BY_ID[slot.cardId];
      const ptsWeight = (o.points + (rushActive ? 1 : 0)) / 3;
      const w = (o.pile === 'big' ? 1.25 : 1.05) * ptsWeight * (tiebreakEdge ? 1.15 : 0.95);
      candidates.push({ order: o, weight: w });
    }
  }
  if (p.privateOrderId !== null) {
    const o = ORDER_BY_ID[p.privateOrderId];
    const ptsWeight = Math.max(1, o.points - 1) / 3;
    candidates.push({ order: o, weight: 1.15 * ptsWeight });
  }

  for (const { order, weight } of candidates) {
    let missingTotal = 0;
    for (const m of ALL_MATERIALS) {
      const need = order.needs[m] ?? 0;
      if (need > p.stock[m]) missingTotal += need - p.stock[m];
    }
    // Strongly focus on orders that are 1–4 units away from completion
    const urgency = missingTotal <= 2 ? 3.2 : missingTotal <= 4 ? 2.0 : missingTotal <= 7 ? 1.1 : 0.45;
    for (const m of ALL_MATERIALS) {
      const need = order.needs[m] ?? 0;
      if (need > p.stock[m]) {
        demand[m] += (need - p.stock[m]) * weight * urgency;
      }
    }
  }

  // If product_boom is active, boost demand for the boosted product
  if (state.currentEvent?.cardId === 'product_boom' && state.currentEvent.target) {
    demand[state.currentEvent.target] += 2.5;
  }

  return demand;
}

/**
 * Pick the highest-value fillable order (public or private) tonight.
 */
function pickBestOrder(state: CanonicalGameState, p: PlayerState, apply: ApplyFn): void {
  const rushBonus = isEventActive(state, 'rush_orders') ? 1 : 0;
  const tiebreakEdge = hasTiebreakAdvantage(state, p);
  let bestPick: OrderPick | null = null;
  let bestScore = -1;

  for (let i = 0; i < state.publicOrders.length; i++) {
    const slot = state.publicOrders[i];
    if (slot.cardId === null) continue;
    const o = ORDER_BY_ID[slot.cardId];
    if (!hasEnoughGoods(p.stock, o.needs)) continue;
    const pts = o.points + rushBonus;
    // Public orders are even stronger when we hold the tiebreak advantage
    const score = pts * 130 + o.pays + (tiebreakEdge ? 25 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestPick = { kind: 'public', slotIndex: i as 0 | 1 | 2 };
    }
  }

  if (p.privateOrderId !== null) {
    const o = ORDER_BY_ID[p.privateOrderId];
    if (hasEnoughGoods(p.stock, o.needs)) {
      const pts = Math.max(0, o.points - 1);
      // Private orders cannot be lost on a tiebreak — extra appealing when leading in points
      const score = pts * 130 + o.pays + (tiebreakEdge ? 15 : 40);
      if (score > bestScore) {
        bestScore = score;
        bestPick = { kind: 'private' };
      }
    }
  }

  if (bestPick) {
    apply(state, p.uid, { type: 'pickOrder', pick: bestPick });
  }
}

/**
 * Handle pending Deep Shafts choice, Private Client choice, slot overflow,
 * unattached upgrades, and smart Retool Frame switching.
 */
function handleHousekeeping(state: CanonicalGameState, p: PlayerState, apply: ApplyFn): void {
  const company = p.company ? COMPANIES[p.company] : null;
  const demand = buildDemandMap(state, p);

  // 1. Deep shafts mine choice
  if (p.pendingDeepShaftsChoice && company) {
    let bestMine: RawMaterial = company.mines[0];
    let bestNeed = -1;
    for (const raw of company.mines) {
      let need = 0;
      for (const m of p.machines) {
        need += getMachineRunInputs(m, 0)[raw] ?? 0;
      }
      if (need > bestNeed) {
        bestNeed = need;
        bestMine = raw;
      }
    }
    apply(state, p.uid, { type: 'chooseDeepShaftsMine', material: bestMine });
  }

  // 2. Private client order choice
  if (p.privateOrderCandidates.length >= 2) {
    let bestId = p.privateOrderCandidates[0];
    let bestScore = -Infinity;
    for (const oid of p.privateOrderCandidates) {
      const o = ORDER_BY_ID[oid];
      let missing = 0;
      for (const m of ALL_MATERIALS) {
        const need = o.needs[m] ?? 0;
        if (need > p.stock[m]) missing += need - p.stock[m];
      }
      const sc = o.points * 35 + o.pays / 10 - missing * 20;
      if (sc > bestScore) {
        bestScore = sc;
        bestId = oid;
      }
    }
    apply(state, p.uid, { type: 'choosePrivateOrder', cardId: bestId });
  }

  // 3. Machine slot overflow — throw away weakest/least-feedable machine
  const maxSlots = getMaxMachineSlots(p);
  while (p.machines.length > maxSlots) {
    let worstIdx = 0;
    let worstScore = Infinity;
    for (let i = 0; i < p.machines.length; i++) {
      const m = p.machines[i];
      const def = getEffectiveMachineCard(m);
      const outDemand = Object.keys(def.outputs).reduce(
        (sum, mat) => sum + (demand[mat as MaterialId] ?? 0),
        0
      );
      const score =
        (def.pass === 2 ? 28 : 10) +
        (m.attachedUpgrade ? 45 : 0) +
        (def.type === 'bulk' || def.type === 'upgrade' ? 16 : 0) +
        outDemand * 5;
      if (score < worstScore) {
        worstScore = score;
        worstIdx = i;
      }
    }
    const target = p.machines[worstIdx];
    const res = apply(state, p.uid, { type: 'throwAwayMachine', instanceId: target.instanceId });
    if (!res.ok) break;
  }

  // 4. Attach unattached machine upgrades to highest-impact eligible machine
  for (const upg of [...p.unattachedUpgrades]) {
    const eligible = p.machines.filter((m) => !m.attachedUpgrade);
    if (eligible.length === 0) break;
    eligible.sort((a, b) => {
      const da = getEffectiveMachineCard(a);
      const db = getEffectiveMachineCard(b);
      const demA = Object.keys(da.outputs).reduce((s, mat) => s + demand[mat as MaterialId], 0);
      const demB = Object.keys(db.outputs).reduce((s, mat) => s + demand[mat as MaterialId], 0);
      return ((db.pass ?? 0) * 10 + demB) - ((da.pass ?? 0) * 10 + demA);
    });
    const target = eligible[0];
    let leanInput: MaterialId | undefined;
    if (upg === 'lean_design') {
      const inputs = getEffectiveMachineCard(target).inputs;
      const inputKeys = Object.keys(inputs) as MaterialId[];
      if (inputKeys.length > 0) {
        // Prefer removing a non-mined raw ore or the scarcest input
        inputKeys.sort((a, b) => {
          const aScore = (isRawMaterial(a) && p.mines[a] === 0 ? -10 : 0) + p.stock[a];
          const bScore = (isRawMaterial(b) && p.mines[b] === 0 ? -10 : 0) + p.stock[b];
          return aScore - bScore;
        });
        leanInput = inputKeys[0];
      }
    }
    apply(state, p.uid, {
      type: 'attachUpgrade',
      upgradeType: upg,
      instanceId: target.instanceId,
      leanInput,
    });
  }

  // 5. Smart Retool Frame: switch basic recipe to highest-demand feedable product
  for (const m of p.machines) {
    if (m.attachedUpgrade !== 'retool_frame') continue;
    let bestRecipe: BasicMachineCardId = (m.retoolRecipe ?? m.cardId) as BasicMachineCardId;
    let bestScore = -1;
    for (const rid of BASIC_MACHINE_IDS) {
      const card = MACHINE_BY_ID[rid];
      const outScore = Object.keys(card.outputs).reduce(
        (s, mat) => s + (demand[mat as MaterialId] ?? 0) * 12,
        0
      );
      let feedability = 0;
      for (const [mat] of Object.entries(card.inputs)) {
        if (isRawMaterial(mat) && (p.mines[mat] > 0 || p.stock[mat] > 0)) feedability += 15;
      }
      const sc = outScore + feedability;
      if (sc > bestScore) {
        bestScore = sc;
        bestRecipe = rid;
      }
    }
    if (bestRecipe !== m.retoolRecipe) {
      apply(state, p.uid, {
        type: 'setRetoolRecipe',
        instanceId: m.instanceId,
        recipeCardId: bestRecipe,
      });
    }
  }
}

/**
 * Plan tomorrow's machine runs (prioritized by demand) and buy/sell at the Vendor smartly.
 */
function planMachinesAndVendor(state: CanonicalGameState, p: PlayerState, apply: ApplyFn): void {
  const demand = buildDemandMap(state, p);
  const maxRunsAllowed = (m: OwnedMachine): number => getMachineMaxRuns(state, m);
  const settingForRuns = (runs: number): RunSetting =>
    runs <= 0 ? 'off' : runs === 1 ? 'once' : runs === 2 ? 'twice' : 'three';

  // Estimate available stock tomorrow morning (after tonight's order + mines)
  const simStock = getAvailableStock(state, p);
  const effMines = getEffectiveMineOutputs(state, p);
  for (const raw of RAW_MATERIALS) {
    simStock[raw] += effMines[raw];
  }

  const pass1Machines = p.machines.filter((m) => getEffectiveMachineCard(m).pass === 1);
  const pass2Machines = p.machines.filter((m) => getEffectiveMachineCard(m).pass === 2);

  // Propagate Pass 2 machine input demand into Pass 1 demand
  for (const m2 of pass2Machines) {
    const card2 = getEffectiveMachineCard(m2);
    const outDemand = Object.entries(card2.outputs).reduce(
      (sum, [mat, qty]) => sum + (demand[mat as MaterialId] ?? 0) * (qty ?? 0),
      0
    );
    if (outDemand > 0 || state.round <= 12) {
      for (const [mat, qty] of Object.entries(getMachineRunInputs(m2, 0))) {
        demand[mat as MaterialId] += (qty ?? 0) * (outDemand > 0 ? 2.4 : 1.3);
      }
    }
  }

  // Sort machines by output demand + value so critical machines claim shared ore first!
  const scoreMachinePriority = (m: OwnedMachine): number => {
    const card = getEffectiveMachineCard(m);
    return Object.entries(card.outputs).reduce(
      (sum, [mat, qty]) =>
        sum +
        ((demand[mat as MaterialId] ?? 0) * 15 + MATERIAL_META[mat as MaterialId].value) *
          (qty ?? 1),
      0
    );
  };
  pass1Machines.sort((a, b) => scoreMachinePriority(b) - scoreMachinePriority(a));
  pass2Machines.sort((a, b) => scoreMachinePriority(b) - scoreMachinePriority(a));

  // Vendor buying: cover Pass 1 shortfalls AND pre-stock if vendor_closed is coming!
  const vendorClosed = isEventActive(state, 'vendor_closed');
  const vendorClosedSoon = isUpcomingEventSoon(state, 'vendor_closed', 1);
  const vendorSale = isEventActive(state, 'vendor_sale');
  const rawPrice = getVendorRawPrice(state, p);
  const buyLimit = getVendorRawLimit(p) - p.vendorBuysTonight;

  if (!vendorClosed && buyLimit > 0 && state.round < GAME_CONSTANTS.ROUNDS) {
    const rawShortfall: Partial<Record<RawMaterial, number>> = {};
    const tempStock = { ...simStock };

    for (const m1 of pass1Machines) {
      const card1 = getEffectiveMachineCard(m1);
      const inputs = getMachineRunInputs(m1, 0);
      const outputs = card1.outputs;
      const outWanted = Object.entries(outputs).some(
        ([mat]) => demand[mat as MaterialId] > 0 || p.stock[mat as MaterialId] < 3
      );
      if (!outWanted) continue;

      const targetRuns = Math.min(maxRunsAllowed(m1), vendorClosedSoon || vendorSale ? 3 : 2);
      for (let r = 0; r < targetRuns; r++) {
        for (const [mat, qty] of Object.entries(inputs)) {
          const need = qty ?? 0;
          if (tempStock[mat as MaterialId] >= need) {
            tempStock[mat as MaterialId] -= need;
          } else if (isRawMaterial(mat)) {
            const diff = need - tempStock[mat];
            tempStock[mat] = 0;
            rawShortfall[mat] = (rawShortfall[mat] ?? 0) + diff;
          }
        }
      }
    }

    // Reserve cash for deeds in late game, or spend freely on vendor sale / before vendor closes
    const cashBuffer =
      vendorClosedSoon || vendorSale ? 25 : state.round >= 11 ? 90 : 40;
    let budget = Math.max(0, getAvailableCash(state, p) - cashBuffer);
    let unitsLeft = buyLimit;
    const toBuy: Partial<Record<RawMaterial, number>> = {};

    for (const raw of RAW_MATERIALS) {
      const want = rawShortfall[raw] ?? 0;
      if (want <= 0 || unitsLeft <= 0 || budget < rawPrice) continue;
      const canBuy = Math.min(want, unitsLeft, Math.floor(budget / rawPrice));
      if (canBuy > 0) {
        toBuy[raw] = canBuy;
        unitsLeft -= canBuy;
        budget -= canBuy * rawPrice;
        simStock[raw] += canBuy;
      }
    }

    if (Object.keys(toBuy).length > 0) {
      apply(state, p.uid, { type: 'vendorBuy', items: toBuy });
    }
  }

  // Schedule Pass 1 machines
  for (const m1 of pass1Machines) {
    const card1 = getEffectiveMachineCard(m1);
    const outputs = card1.outputs;
    const maxR = maxRunsAllowed(m1);
    let chosenRuns = 0;

    if (state.round < GAME_CONSTANTS.ROUNDS) {
      for (let r = 1; r <= maxR; r++) {
        const inputs = getMachineRunInputs(m1, r - 1);
        let canFeed = true;
        for (const [mat, qty] of Object.entries(inputs)) {
          if (simStock[mat as MaterialId] < (qty ?? 0)) {
            canFeed = false;
            break;
          }
        }
        if (!canFeed) break;
        for (const [mat, qty] of Object.entries(inputs)) {
          simStock[mat as MaterialId] -= qty ?? 0;
        }
        for (const [mat, qty] of Object.entries(outputs)) {
          simStock[mat as MaterialId] += qty ?? 0;
        }
        chosenRuns = r;
      }
    }

    apply(state, p.uid, {
      type: 'setMachine',
      instanceId: m1.instanceId,
      runSetting: settingForRuns(chosenRuns),
    });
  }

  // Schedule Pass 2 machines
  for (const m2 of pass2Machines) {
    const card2 = getEffectiveMachineCard(m2);
    const outputs = card2.outputs;
    const maxR = maxRunsAllowed(m2);
    let chosenRuns = 0;

    if (state.round < GAME_CONSTANTS.ROUNDS) {
      for (let r = 1; r <= maxR; r++) {
        const inputs = getMachineRunInputs(m2, r - 1);
        let canFeed = true;
        for (const [mat, qty] of Object.entries(inputs)) {
          if (simStock[mat as MaterialId] < (qty ?? 0)) {
            canFeed = false;
            break;
          }
        }
        if (!canFeed) break;
        for (const [mat, qty] of Object.entries(inputs)) {
          simStock[mat as MaterialId] -= qty ?? 0;
        }
        for (const [mat, qty] of Object.entries(outputs)) {
          simStock[mat as MaterialId] += qty ?? 0;
        }
        chosenRuns = r;
      }
    }

    apply(state, p.uid, {
      type: 'setMachine',
      instanceId: m2.instanceId,
      runSetting: settingForRuns(chosenRuns),
    });
  }

  // Smart selling:
  // 1) On Round 15 (final night, no Day 15), liquidate ALL unneeded stock to buy a final Deed!
  // 2) Use Sales Office (100% value) on unneeded product if owned and unused
  // 3) Sell excess raw stock (>6, or >3 during Surplus Sale)
  const surplusSale = isEventActive(state, 'surplus_sale');
  const availNow = getAvailableStock(state, p);

  if (state.round === GAME_CONSTANTS.ROUNDS) {
    for (const mat of ALL_MATERIALS) {
      if (availNow[mat] > 0) {
        apply(state, p.uid, { type: 'vendorSell', material: mat, qty: availNow[mat] });
      }
    }
    return;
  }

  if (hasFactoryUpgrade(p, 'sales_office') && !p.salesOfficeUsedTonight) {
    const sellable = ALL_MATERIALS.find(
      (m) => m !== 'cable' && m !== 'alloy' && availNow[m] >= 2 && demand[m] === 0
    );
    if (sellable) {
      apply(state, p.uid, {
        type: 'vendorSell',
        material: sellable,
        qty: 1,
        useSalesOffice: true,
      });
      availNow[sellable] -= 1;
    }
  }

  for (const raw of RAW_MATERIALS) {
    const threshold = surplusSale ? 4 : 6;
    if (availNow[raw] > threshold) {
      const sellQty = availNow[raw] - threshold;
      const unitPrice = getVendorSellPrice(state, raw, false);
      if (sellQty > 0 && unitPrice > 0) {
        apply(state, p.uid, { type: 'vendorSell', material: raw, qty: sellQty });
      }
    }
  }
}

/**
 * Evaluate Machine Row, Upgrade Row, and Deeds, then pick the highest-value card(s).
 */
function pickMarketCards(state: CanonicalGameState, p: PlayerState, apply: ApplyFn): void {
  const maxPicks = getMaxCardPicks(state);
  const style = getBotStyle(p);
  const demand = buildDemandMap(state, p);
  const maxSlots = getMaxMachineSlots(p);
  const hasFreeSlot = p.machines.length < maxSlots;
  const bigProjectsSoon =
    isEventActive(state, 'big_projects') || isUpcomingEventSoon(state, 'big_projects', 2);

  // Materials currently consumed by our Pass 2 machines (for synergy scoring)
  const pass2Needs = new Set<MaterialId>();
  for (const m of p.machines) {
    if (getEffectiveMachineCard(m).pass === 2) {
      for (const mat of Object.keys(getMachineRunInputs(m, 0)) as MaterialId[]) {
        pass2Needs.add(mat);
      }
    }
  }

  for (let pickNum = 0; pickNum < maxPicks; pickNum++) {
    if (p.tonightCardPicks.length >= maxPicks) break;
    const availCash = getAvailableCash(state, p);
    if (availCash < 30 || p.cash < 0) break;

    let bestPick: CardPick | null = null;
    let bestScore = 22;

    // 1. Evaluate Deed
    const deedsPicked = p.tonightCardPicks.filter((c) => c.kind === 'deed').length;
    const nextDeedIdx = p.deedsBought + deedsPicked;
    if (nextDeedIdx < GAME_CONSTANTS.MAX_DEEDS) {
      const deedPrice = GAME_CONSTANTS.DEED_PRICES[nextDeedIdx];
      if (availCash >= deedPrice) {
        let score = state.round >= 13 ? 110 : state.round >= 10 ? 78 : state.round >= 7 ? 52 : 26;
        if (style === 'investor') score += 16;
        score -= (deedPrice - 100) * 0.18;
        if (score > bestScore) {
          bestScore = score;
          bestPick = { kind: 'deed' };
        }
      }
    }

    // 2. Evaluate Machine Row (skip on rounds 14–15 where new machines barely run)
    if (state.round <= 13) {
      for (let pos = 0; pos < state.machineRow.length; pos++) {
        if (p.tonightCardPicks.some((c) => c.kind === 'machine' && c.position === pos)) continue;
        const slot = state.machineRow[pos];
        const price = getCardPickPrice(state, p, { kind: 'machine', position: pos });
        if (price === null || availCash < price) continue;

        const m = MACHINE_BY_ID[slot.cardId];
        let score = 0;

        if (m.type === 'mine' && m.mineOutput) {
          const remainingDays = Math.max(0, GAME_CONSTANTS.ROUNDS - state.round - 1);
          const rate = m.mineOutput.amount;
          const currentlyUnmined = p.mines[m.mineOutput.material] === 0 ? 22 : 8;
          const feedsOurMachines = p.machines.some(
            (om) => (getMachineRunInputs(om, 0)[m.mineOutput!.material] ?? 0) > 0
          )
            ? 14
            : 0;
          score = rate * remainingDays * 3.4 + currentlyUnmined + feedsOurMachines - price * 0.42;
          if (style === 'investor') score += 10;
        } else if (hasFreeSlot) {
          let feedableRatio = 0;
          const entries = Object.entries(m.inputs);
          for (const [mat] of entries) {
            if (isRawMaterial(mat) && p.mines[mat] > 0) feedableRatio += 1;
            else if (
              p.machines.some((om) => (getEffectiveMachineCard(om).outputs[mat as MaterialId] ?? 0) > 0)
            ) {
              feedableRatio += 0.9;
            } else if (p.stock[mat as MaterialId] > 0) {
              feedableRatio += 0.55;
            }
          }
          const feedScore = entries.length > 0 ? (feedableRatio / entries.length) * 44 : 20;
          let outDemand = 0;
          for (const [mat] of Object.entries(m.outputs)) {
            const mid = mat as MaterialId;
            outDemand += demand[mid] > 0 ? 30 : 10;
            if (pass2Needs.has(mid)) outDemand += 16;
            if (MATERIAL_META[mid].tier === 'advanced') {
              outDemand += bigProjectsSoon ? 22 : 14;
            }
          }
          const earlyBonus = p.machines.length < 3 ? 24 : p.machines.length < 5 ? 12 : 0;
          const leftmostBargain = pos <= 1 ? 8 : 0;
          score = feedScore + outDemand + earlyBonus + leftmostBargain - price * 0.42;
        }

        if (score > bestScore) {
          bestScore = score;
          bestPick = { kind: 'machine', position: pos };
        }
      }
    }

    // 3. Evaluate Upgrade Row
    if (state.round <= 13) {
      for (let pos = 0; pos < state.upgradeRow.length; pos++) {
        if (p.tonightCardPicks.some((c) => c.kind === 'upgrade' && c.position === pos)) continue;
        const slot = state.upgradeRow[pos];
        const u = UPGRADE_BY_ID[slot.cardId];
        if (u.kind === 'factory' && isFactoryUpgradeAlreadyOwnedOrQueued(p, u.id)) {
          continue;
        }
        const price = getCardPickPrice(state, p, { kind: 'upgrade', position: pos });
        if (price === null || availCash < price) continue;

        let score = 44 - price * 0.35;
        if (u.upgradeType === 'overdrive' || u.upgradeType === 'premium_finish') score += 20;
        if (u.upgradeType === 'lean_design') score += 15;
        if (u.upgradeType === 'deep_shafts' && state.round <= 10) score += 24;
        if (u.upgradeType === 'purchasing_office' && state.round <= 9) score += 20;
        if (u.upgradeType === 'expansion' && p.machines.length >= 4) score += 22;
        if (u.upgradeType === 'private_client' && state.round <= 10) score += 16;
        if (u.upgradeType === 'broker' || u.upgradeType === 'trade_office') {
          score += style === 'trader' ? 28 : 12;
        }
        if (style === 'investor') score += 10;

        if (score > bestScore) {
          bestScore = score;
          bestPick = { kind: 'upgrade', position: pos };
        }
      }
    }

    if (!bestPick) break;
    const res = apply(state, p.uid, { type: 'pickCard', pick: bestPick });
    if (!res.ok) break;
  }
}

function botCanAnswer(
  state: CanonicalGameState,
  botUid: string,
  talk: CanonicalGameState['talks'][number]
): boolean {
  if (talk.status !== 'open') return false;
  const last = talk.proposals[talk.proposals.length - 1];
  if (!last || last.byUid === botUid) return false;
  return (
    last.visibleAtRound <= state.round ||
    (talksArriveSameNight(state, botUid) && last.round === state.round)
  );
}

/**
 * Maintain live anonymous buy/sell trade offers so humans and bots can trade
 * both raw ores and finished products/advanced goods.
 */
function maintainBotTradeOffers(
  state: CanonicalGameState,
  p: PlayerState,
  demand: Record<MaterialId, number>,
  apply: ApplyFn
): void {
  if (state.round >= GAME_CONSTANTS.ROUNDS) return;
  const style = getBotStyle(p);
  const myOffers = (state.tradeOffers ?? []).filter((o) => o.ownerUid === p.uid);
  const availStock = getAvailableStock(state, p);

  const hasOffer = (side: 'buy' | 'sell', mat: MaterialId) =>
    myOffers.some((o) => o.side === side && o.material === mat);

  // 1. Post BUY offers for high-demand products/advanced goods we don't make (or are short on)
  const wantedMats = ALL_MATERIALS.filter((mat) => {
    if (demand[mat] <= 0) return false;
    if (isRawMaterial(mat)) return p.mines[mat] === 0;
    return p.stock[mat] < 3;
  }).sort((a, b) => demand[b] - demand[a]);

  const maxBuyAdds = style === 'trader' ? 3 : 2;
  let buyAdded = 0;
  for (const mat of wantedMats) {
    if (buyAdded >= maxBuyAdds) break;
    if (!hasOffer('buy', mat)) {
      const res = apply(state, p.uid, { type: 'addTradeOffer', side: 'buy', material: mat });
      if (res.ok) buyAdded += 1;
    }
  }

  // 2. Post SELL offers for surplus products/advanced goods we actually hold
  const surplusMats = ALL_MATERIALS.filter((mat) => {
    if (isRawMaterial(mat)) return p.mines[mat] >= 3 && availStock[mat] >= 3;
    return availStock[mat] >= 2 && demand[mat] === 0;
  }).sort((a, b) => MATERIAL_META[b].value - MATERIAL_META[a].value);

  const maxSellAdds = style === 'trader' ? 3 : 1;
  let sellAdded = 0;
  for (const mat of surplusMats) {
    if (sellAdded >= maxSellAdds) break;
    if (!hasOffer('sell', mat)) {
      const res = apply(state, p.uid, { type: 'addTradeOffer', side: 'sell', material: mat });
      if (res.ok) sellAdded += 1;
    }
  }
}

/**
 * Answer talks with human-like haggling AND actively initiate trades!
 * Clara (Bot) is a dedicated Active Trader who trades eagerly every night;
 * Milo and Victor also trade much more proactively for needed goods and surplus profits.
 */
function handleBotTrades(state: CanonicalGameState, p: PlayerState, apply: ApplyFn): void {
  const talks = state.talks ?? [];
  const style = getBotStyle(p);
  const demand = buildDemandMap(state, p);

  // Keep the bot's buy/sell offer board fresh with products & needed materials
  maintainBotTradeOffers(state, p, demand, apply);

  // 1. Answer every talk where it's our turn
  for (const talk of talks) {
    if (talk.ownerUid !== p.uid && talk.otherUid !== p.uid) continue;
    if (!botCanAnswer(state, p.uid, talk)) continue;

    const last = talk.proposals[talk.proposals.length - 1];
    const unitVal = MATERIAL_META[talk.material].value;
    const fair = unitVal * last.qty;
    const iSell = talk.sellerUid === p.uid;
    const urgentNeed = !iSell && demand[talk.material] >= 2.5;
    const canDeliver = iSell
      ? p.stock[talk.material] - getReservedGoods(state, p)[talk.material] >= last.qty
      : getAvailableCash(state, p) >= last.price;

    // Trader accepts wider margins to keep deals flowing; urgent buyers pay more!
    const sellFloor = style === 'trader' ? 0.8 : style === 'investor' ? 0.95 : 0.85;
    const buyCeiling = urgentNeed ? 1.45 : style === 'trader' ? 1.35 : 1.25;
    const goodPrice = iSell
      ? last.price >= Math.floor(fair * sellFloor)
      : last.price <= Math.ceil(fair * buyCeiling);

    if (canDeliver && goodPrice) {
      apply(state, p.uid, { type: 'answerTalk', talkId: talk.id, response: 'accept' });
    } else if (canDeliver && talk.proposals.length < 4) {
      // Human-like midpoint haggling toward a reasonable price
      const ideal = iSell
        ? Math.ceil(fair * (style === 'trader' ? 1.05 : 1.15))
        : Math.floor(fair * (urgentNeed ? 1.25 : 1.05));
      const nudged = Math.round((ideal + last.price) / 2);
      const safePrice = iSell
        ? Math.max(Math.floor(fair * sellFloor), nudged)
        : Math.min(getAvailableCash(state, p), Math.max(1, nudged));
      apply(state, p.uid, {
        type: 'answerTalk',
        talkId: talk.id,
        response: 'counter',
        qty: last.qty,
        price: Math.max(0, Math.min(GAME_CONSTANTS.MAX_TRADE_CASH, safePrice)),
      });
    } else {
      apply(state, p.uid, { type: 'answerTalk', talkId: talk.id, response: 'walk' });
    }
  }

  // 2. Proactively initiate trades!
  if (state.round >= GAME_CONSTANTS.ROUNDS) return;
  const maxTalks = getMaxTalks(p);
  const openNow = countOpenTalks(state, p.uid);
  if (openNow >= maxTalks) return;

  // Trader almost always initiates trades (92%); Milo (72%) & Victor (62%) also trade regularly
  const tradeChance = style === 'trader' ? 92 : style === 'balanced' ? 72 : 62;
  if (nextInt(state, 100) >= tradeChance) return;

  const maxNewTalks = style === 'trader' ? Math.min(2, maxTalks - openNow) : 1;
  let started = 0;

  const availStock = getAvailableStock(state, p);
  const others = (state.tradeOffers ?? []).filter(
    (o) =>
      o.ownerUid !== p.uid &&
      !state.players[o.ownerUid]?.removed &&
      !talks.some(
        (t) =>
          t.offerId === o.id &&
          t.otherUid === p.uid &&
          (t.status === 'open' || t.status === 'accepted')
      )
  );

  // Score every available offer from other players so bots pick the smartest deals first
  const scoredOffers = others
    .map((offer) => {
      const mat = offer.material;
      const v = MATERIAL_META[mat].value;
      const isHumanOwner = !state.players[offer.ownerUid]?.isBot;
      let score = 0;
      let qty = 1;
      let price = v;

      if (offer.side === 'sell') {
        // Other player is selling; we want to buy!
        const needed = demand[mat] > 0;
        const missingRaw = isRawMaterial(mat) && p.mines[mat] === 0;
        const canUse = needed || missingRaw || (style === 'trader' && !isRawMaterial(mat) && p.stock[mat] === 0);
        if (canUse) {
          qty = isRawMaterial(mat) ? 2 : demand[mat] >= 2 ? 2 : 1;
          const mult = needed ? 1.2 : style === 'trader' ? 1.12 : 1.05;
          price = Math.max(5, Math.round(qty * v * mult));
          if (getAvailableCash(state, p) >= price + (style === 'trader' ? 15 : 30)) {
            score = (needed ? 60 : 30) + (isHumanOwner ? 15 : 0) + (style === 'trader' ? 15 : 0);
          }
        }
      } else {
        // Other player is buying; we want to sell our surplus!
        const minReserve = isRawMaterial(mat) ? 2 : demand[mat] > 0 ? 3 : 1;
        const surplus = availStock[mat] - minReserve;
        if (surplus >= 1) {
          qty = Math.min(surplus, isRawMaterial(mat) ? 3 : 2);
          const mult = style === 'trader' ? 1.05 : style === 'investor' ? 1.22 : 1.12;
          price = Math.max(5, Math.round(qty * v * mult));
          score = 40 + surplus * 6 + (isHumanOwner ? 15 : 0) + (style === 'trader' ? 15 : 0);
        }
      }

      return { offer, score, qty, price };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  for (const item of scoredOffers) {
    if (started >= maxNewTalks) break;
    if (countOpenTalks(state, p.uid) >= maxTalks) break;
    const res = apply(state, p.uid, {
      type: 'startTalk',
      offerId: item.offer.id,
      qty: item.qty,
      price: Math.min(GAME_CONSTANTS.MAX_TRADE_CASH, item.price),
    });
    if (res.ok) started += 1;
  }
}

/**
 * Play a full turn for a single bot (in either 'crate' or 'night' phase) and finalize.
 */
export function runSingleBotTurn(
  state: CanonicalGameState,
  botUid: string,
  apply: ApplyFn
): boolean {
  const p = state.players[botUid];
  if (!p || !p.isBot || p.removed) return false;

  if (state.phase === 'crate') {
    if (p.finalized) return false;
    const choice = chooseBotCrate(state, p);
    const res = apply(state, botUid, { type: 'chooseCrate', choice });
    return Boolean(res.triggeredReveal);
  }

  if (state.phase === 'night') {
    if (p.finalized) return false;
    handleHousekeeping(state, p, apply);
    pickBestOrder(state, p, apply);
    planMachinesAndVendor(state, p, apply);
    pickMarketCards(state, p, apply);
    handleBotTrades(state, p, apply);
    const res = apply(state, botUid, { type: 'finalize' });
    return Boolean(res.triggeredReveal);
  }

  return false;
}

/**
 * Automatically run turns for all unfinalized bots in the current phase.
 * Also lets finalized bots react if a human sent them a price or posted a new offer.
 */
export function runPendingBots(
  state: CanonicalGameState,
  apply: ApplyFn,
  allowTradeReaction = false
): boolean {
  let triggeredReveal = false;

  for (let pass = 0; pass < 2; pass++) {
    if (state.phase !== 'crate' && state.phase !== 'night') break;

    const botIds = state.playerIds.filter((id) => {
      const p = state.players[id];
      return Boolean(p && p.isBot && !p.removed);
    });
    if (botIds.length === 0) break;

    let anyActed = false;
    for (const botUid of botIds) {
      const p = state.players[botUid];
      if (!p || p.removed) continue;

      if (!p.finalized) {
        anyActed = true;
        if (runSingleBotTurn(state, botUid, apply)) {
          triggeredReveal = true;
        }
      } else if (allowTradeReaction && state.phase === 'night') {
        const waiting = (state.talks ?? []).some(
          (t) => (t.ownerUid === botUid || t.otherUid === botUid) && botCanAnswer(state, botUid, t)
        );
        // Active Trader bot (Clara) also reacts to fresh offers posted by humans
        const traderWantsToCheck =
          getBotStyle(p) === 'trader' && countOpenTalks(state, botUid) < getMaxTalks(p);
        if (waiting || traderWantsToCheck) {
          apply(state, botUid, { type: 'unfinalize' });
          handleBotTrades(state, p, apply);
          const fin = apply(state, botUid, { type: 'finalize' });
          if (fin.triggeredReveal) triggeredReveal = true;
        }
      }
    }

    if (!anyActed) break;
  }

  return triggeredReveal;
}
