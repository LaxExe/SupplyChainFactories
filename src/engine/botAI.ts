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
  countActiveSignedContracts,
  countOpenOffers,
  countOpenPosts,
  getCardPickPrice,
  getEffectiveMachineCard,
  getEffectiveMineOutputs,
  getMachineMaxRuns,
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
  { name: 'Milo (Bot)', style: 'balanced' as const },
  { name: 'Clara (Bot)', style: 'orders' as const },
  { name: 'Victor (Bot)', style: 'investor' as const },
];

type BotStyle = 'balanced' | 'orders' | 'investor';

type ApplyFn = (
  state: CanonicalGameState,
  uid: string,
  action: GameAction
) => { ok: boolean; triggeredReveal?: boolean };

function getBotStyle(p: PlayerState): BotStyle {
  if (p.displayName.startsWith('Clara')) return 'orders';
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
  let extraGoodsScore = 30;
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
    if (missing === 0) extraGoodsScore += 55;
    else if (missing === 1) extraGoodsScore += 25;
  }
  if (style === 'orders') extraGoodsScore += 12;

  // Score extra_machine: pick a basic machine that shares at least one raw input with company mines
  let bestMachine: BasicMachineCardId = otherBasicMachines[0] ?? 1;
  let bestMachineScore = -1;
  for (const mid of otherBasicMachines) {
    const def = MACHINE_BY_ID[mid];
    let overlap = 0;
    for (const [mat] of Object.entries(def.inputs)) {
      if (isRawMaterial(mat) && company.mines.includes(mat)) overlap += 1;
    }
    const sc = 45 + overlap * 18 + (style === 'balanced' ? 10 : 0);
    if (sc > bestMachineScore) {
      bestMachineScore = sc;
      bestMachine = mid;
    }
  }

  // Score extra_mine: great for investors or steady long-term economy
  const bestRaw: RawMaterial = otherRawMaterials[nextInt(state, otherRawMaterials.length)] ?? 'iron_ore';
  const extraMineScore = 44 + (style === 'investor' ? 20 : 0);

  if (extraGoodsScore >= bestMachineScore && extraGoodsScore >= extraMineScore) {
    return { type: 'extra_goods' };
  }
  if (extraMineScore > bestMachineScore) {
    return { type: 'extra_mine', rawMaterial: bestRaw };
  }
  return { type: 'extra_machine', machineCardId: bestMachine };
}

/**
 * Compute desired output materials from visible Public Orders + Private Order.
 */
function buildDemandMap(state: CanonicalGameState, p: PlayerState): Record<MaterialId, number> {
  const demand: Record<MaterialId, number> = emptyMaterialBag();
  const candidates: Array<{ order: OrderCard; weight: number }> = [];

  for (const slot of state.publicOrders) {
    if (slot.cardId !== null) {
      const o = ORDER_BY_ID[slot.cardId];
      candidates.push({ order: o, weight: o.pile === 'big' ? 1.2 : 1.0 });
    }
  }
  if (p.privateOrderId !== null) {
    candidates.push({ order: ORDER_BY_ID[p.privateOrderId], weight: 1.1 });
  }

  for (const { order, weight } of candidates) {
    let missingTotal = 0;
    for (const m of ALL_MATERIALS) {
      const need = order.needs[m] ?? 0;
      if (need > p.stock[m]) missingTotal += need - p.stock[m];
    }
    // Focus strongly on orders that are close to completion
    const urgency = missingTotal <= 3 ? 2.5 : missingTotal <= 6 ? 1.3 : 0.6;
    for (const m of ALL_MATERIALS) {
      const need = order.needs[m] ?? 0;
      if (need > p.stock[m]) {
        demand[m] += (need - p.stock[m]) * weight * urgency;
      }
    }
  }

  return demand;
}

/**
 * Pick the highest-value fillable order (public or private) tonight.
 */
function pickBestOrder(state: CanonicalGameState, p: PlayerState, apply: ApplyFn): void {
  const rushBonus = isEventActive(state, 'rush_orders') ? 1 : 0;
  const style = getBotStyle(p);
  let bestPick: OrderPick | null = null;
  let bestScore = -1;

  for (let i = 0; i < state.publicOrders.length; i++) {
    const slot = state.publicOrders[i];
    if (slot.cardId === null) continue;
    const o = ORDER_BY_ID[slot.cardId];
    if (!hasEnoughGoods(p.stock, o.needs)) continue;
    const pts = o.points + rushBonus;
    const score = pts * 120 + o.pays + (style === 'orders' ? 20 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestPick = { kind: 'public', slotIndex: i as 0 | 1 | 2 };
    }
  }

  if (p.privateOrderId !== null) {
    const o = ORDER_BY_ID[p.privateOrderId];
    if (hasEnoughGoods(p.stock, o.needs)) {
      const pts = Math.max(0, o.points - 1);
      // Private orders are guaranteed (no tiebreak risk), so give a small reliability bonus
      const score = pts * 120 + o.pays + 25;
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
 * Handle pending Deep Shafts choice, Private Client choice, slot overflow, and unattached upgrades.
 */
function handleHousekeeping(state: CanonicalGameState, p: PlayerState, apply: ApplyFn): void {
  const company = p.company ? COMPANIES[p.company] : null;

  // 1. Deep shafts mine choice
  if (p.pendingDeepShaftsChoice && company) {
    let bestMine: RawMaterial = company.mines[0];
    let bestNeed = -1;
    for (const raw of company.mines) {
      let need = 0;
      for (const m of p.machines) {
        need += getEffectiveMachineCard(m).inputs[raw] ?? 0;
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
      const sc = o.points * 30 + o.pays / 10 - missing * 18;
      if (sc > bestScore) {
        bestScore = sc;
        bestId = oid;
      }
    }
    apply(state, p.uid, { type: 'choosePrivateOrder', cardId: bestId });
  }

  // 3. Machine slot overflow — throw away weakest machine
  const maxSlots = getMaxMachineSlots(p);
  while (p.machines.length > maxSlots) {
    let worstIdx = 0;
    let worstScore = Infinity;
    for (let i = 0; i < p.machines.length; i++) {
      const m = p.machines[i];
      const def = MACHINE_BY_ID[m.cardId];
      const score =
        (def.pass === 2 ? 25 : 10) +
        (m.attachedUpgrade ? 40 : 0) +
        (def.type === 'bulk' || def.type === 'upgrade' ? 15 : 0);
      if (score < worstScore) {
        worstScore = score;
        worstIdx = i;
      }
    }
    const target = p.machines[worstIdx];
    const res = apply(state, p.uid, { type: 'throwAwayMachine', instanceId: target.instanceId });
    if (!res.ok) break;
  }

  // 4. Attach unattached machine upgrades
  for (const upg of [...p.unattachedUpgrades]) {
    const eligible = p.machines.filter((m) => !m.attachedUpgrade);
    if (eligible.length === 0) break;
    // Prefer higher-pass or more active machines
    eligible.sort((a, b) => {
      const da = MACHINE_BY_ID[a.cardId];
      const db = MACHINE_BY_ID[b.cardId];
      return (db.pass ?? 0) - (da.pass ?? 0);
    });
    const target = eligible[0];
    let leanInput: MaterialId | undefined;
    if (upg === 'lean_design') {
      const inputs = getEffectiveMachineCard(target).inputs;
      const inputKeys = Object.keys(inputs) as MaterialId[];
      if (inputKeys.length > 0) {
        // Pick the input we have least of (or non-mined raw)
        inputKeys.sort((a, b) => p.stock[a] - p.stock[b]);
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
}

/**
 * Plan tomorrow's machine runs (Pass 1 & Pass 2) and buy missing raw ores from the Vendor.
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

  // Also check if any Pass 2 machine wants products from Pass 1
  const pass1Machines = p.machines.filter((m) => MACHINE_BY_ID[m.cardId].pass === 1);
  const pass2Machines = p.machines.filter((m) => MACHINE_BY_ID[m.cardId].pass === 2);

  for (const m2 of pass2Machines) {
    const card2 = getEffectiveMachineCard(m2);
    const outDemand = Object.entries(card2.outputs).reduce(
      (sum, [mat, qty]) => sum + (demand[mat as MaterialId] ?? 0) * (qty ?? 0),
      0
    );
    if (outDemand > 0 || state.round <= 12) {
      for (const [mat, qty] of Object.entries(card2.inputs)) {
        demand[mat as MaterialId] += (qty ?? 0) * 1.5;
      }
    }
  }

  // First: check if buying raw materials from vendor enables Pass 1 machines
  const vendorClosed = isEventActive(state, 'vendor_closed');
  const rawPrice = getVendorRawPrice(state, p);
  const buyLimit = getVendorRawLimit(p) - p.vendorBuysTonight;

  if (!vendorClosed && buyLimit > 0 && state.round < GAME_CONSTANTS.ROUNDS) {
    const rawShortfall: Partial<Record<RawMaterial, number>> = {};
    const tempStock = { ...simStock };

    for (const m1 of pass1Machines) {
      const card1 = getEffectiveMachineCard(m1);
      const inputs = card1.inputs;
      const outputs = card1.outputs;
      const outWanted = Object.entries(outputs).some(
        ([mat]) => demand[mat as MaterialId] > 0 || p.stock[mat as MaterialId] < 3
      );
      if (!outWanted) continue;

      const targetRuns = Math.min(maxRunsAllowed(m1), 2);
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

    // Keep a small cash buffer so we can still buy cards/deeds if desired
    const cashBuffer = state.round >= 10 ? 80 : 45;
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

  // Now set Pass 1 machines
  for (const m1 of pass1Machines) {
    const card1 = getEffectiveMachineCard(m1);
    const inputs = card1.inputs;
    const outputs = card1.outputs;
    const maxR = maxRunsAllowed(m1);
    let chosenRuns = 0;

    // Don't produce on round 15 (no Day 15)
    if (state.round < GAME_CONSTANTS.ROUNDS) {
      for (let r = 1; r <= maxR; r++) {
        let canFeed = true;
        for (const [mat, qty] of Object.entries(inputs)) {
          if (simStock[mat as MaterialId] < (qty ?? 0)) {
            canFeed = false;
            break;
          }
        }
        if (!canFeed) break;
        // Consume from simStock & add outputs so Pass 2 sees them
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

  // Now set Pass 2 machines
  for (const m2 of pass2Machines) {
    const card2 = getEffectiveMachineCard(m2);
    const inputs = card2.inputs;
    const outputs = card2.outputs;
    const maxR = maxRunsAllowed(m2);
    let chosenRuns = 0;

    if (state.round < GAME_CONSTANTS.ROUNDS) {
      for (let r = 1; r <= maxR; r++) {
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

  // Sell excess raw stock if we have way too much (>6) or during Surplus Sale
  const surplusSale = isEventActive(state, 'surplus_sale');
  const availNow = getAvailableStock(state, p);
  for (const raw of RAW_MATERIALS) {
    const threshold = surplusSale ? 4 : 7;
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

  for (let pickNum = 0; pickNum < maxPicks; pickNum++) {
    if (p.tonightCardPicks.length >= maxPicks) break;
    const availCash = getAvailableCash(state, p);
    if (availCash < 30 || p.cash < 0) break;

    let bestPick: CardPick | null = null;
    let bestScore = 24; // minimum threshold to spend cash

    // 1. Evaluate Deed
    const deedsPicked = p.tonightCardPicks.filter((c) => c.kind === 'deed').length;
    const nextDeedIdx = p.deedsBought + deedsPicked;
    if (nextDeedIdx < GAME_CONSTANTS.MAX_DEEDS) {
      const deedPrice = GAME_CONSTANTS.DEED_PRICES[nextDeedIdx];
      if (availCash >= deedPrice) {
        // Deeds become very attractive in mid-to-late game (and always on rounds 13-15)
        let score = state.round >= 12 ? 95 : state.round >= 8 ? 62 : 26;
        if (style === 'investor') score += 14;
        score -= (deedPrice - 100) * 0.2;
        if (score > bestScore) {
          bestScore = score;
          bestPick = { kind: 'deed' };
        }
      }
    }

    // 2. Evaluate Machine Row (skip on round 15 since machines never run after round 15)
    if (state.round <= 13) {
      for (let pos = 0; pos < state.machineRow.length; pos++) {
        if (p.tonightCardPicks.some((c) => c.kind === 'machine' && c.position === pos)) continue;
        const slot = state.machineRow[pos];
        const price = getCardPickPrice(state, p, { kind: 'machine', position: pos });
        if (price === null || availCash < price) continue;

        const m = MACHINE_BY_ID[slot.cardId];
        let score = 0;

        if (m.type === 'mine' && m.mineOutput) {
          // Mines take no slot and pay off every remaining day!
          const remainingDays = Math.max(0, GAME_CONSTANTS.ROUNDS - state.round - 1);
          const rate = m.mineOutput.amount;
          const currentlyUnmined = p.mines[m.mineOutput.material] === 0 ? 18 : 6;
          score = rate * remainingDays * 3.2 + currentlyUnmined - price * 0.45;
          if (style === 'investor') score += 10;
        } else if (hasFreeSlot) {
          // Score production machine by output demand & how easily we can feed its inputs
          let feedableRatio = 0;
          const entries = Object.entries(m.inputs);
          for (const [mat] of entries) {
            if (isRawMaterial(mat) && p.mines[mat] > 0) feedableRatio += 1;
            else if (p.stock[mat as MaterialId] > 0) feedableRatio += 0.6;
          }
          const feedScore = entries.length > 0 ? (feedableRatio / entries.length) * 38 : 20;
          let outDemand = 0;
          for (const [mat] of Object.entries(m.outputs)) {
            outDemand += demand[mat as MaterialId] > 0 ? 28 : 10;
            if (MATERIAL_META[mat as MaterialId].tier === 'advanced') outDemand += 12;
          }
          const earlyBonus = p.machines.length < 3 ? 22 : p.machines.length < 5 ? 10 : 0;
          score = feedScore + outDemand + earlyBonus - price * 0.45;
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
        if (
          u.kind === 'factory' &&
          isFactoryUpgradeAlreadyOwnedOrQueued(p, u.id)
        ) {
          continue;
        }
        const price = getCardPickPrice(state, p, { kind: 'upgrade', position: pos });
        if (price === null || availCash < price) continue;

        let score = 42 - price * 0.35;
        if (u.upgradeType === 'overdrive' || u.upgradeType === 'premium_finish') score += 16;
        if (u.upgradeType === 'deep_shafts' && state.round <= 10) score += 20;
        if (u.upgradeType === 'purchasing_office' && state.round <= 9) score += 18;
        if (u.upgradeType === 'expansion' && p.machines.length >= 4) score += 18;
        if (u.upgradeType === 'private_client' && state.round <= 10) score += 16;
        if (style === 'investor') score += 8;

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

/**
 * Evaluate open contract posts & incoming offers so bots trade naturally with humans.
 */
function handleBotContracts(state: CanonicalGameState, p: PlayerState, apply: ApplyFn): void {
  if (state.round >= GAME_CONSTANTS.ROUNDS - 1) return;

  const maxSigned = getMaxSignedContracts(p);
  if (countActiveSignedContracts(state, p.uid) >= maxSigned) return;

  const demand = buildDemandMap(state, p);
  const availCash = getAvailableCash(state, p);

  // 1. Check incoming pending offers on our own posts — accept fair offers!
  const myPosts = state.posts.filter((post) => post.posterUid === p.uid && post.status === 'open');
  for (const post of myPosts) {
    const incoming = state.offers.filter((o) => o.postId === post.id && o.status === 'pending');
    for (const offer of incoming) {
      if (offer.terms.kind === 'supply') {
        const baseVal = MATERIAL_META[offer.terms.material].value * offer.terms.qtyPerDay;
        const fair =
          post.posterSide === 'seller'
            ? offer.terms.pricePerDay >= Math.floor(baseVal * 0.85)
            : offer.terms.pricePerDay <= Math.ceil(baseVal * 1.35) && availCash >= offer.terms.pricePerDay;
        if (fair) {
          apply(state, p.uid, { type: 'acceptOffer', offerId: offer.id });
          return;
        }
      }
    }
  }

  // 2. Check open market posts from other players — send a fair offer if it helps us!
  if (countOpenOffers(state, p.uid) < GAME_CONSTANTS.MAX_OPEN_OFFERS) {
    const openPosts = state.posts.filter(
      (post) =>
        post.status === 'open' &&
        post.posterUid !== p.uid &&
        !post.declinedBy.includes(p.uid) &&
        !state.offers.some((o) => o.postId === post.id && o.offererUid === p.uid && o.status === 'pending')
    );

    for (const post of openPosts) {
      if (post.terms.kind !== 'supply') continue;
      const mat = post.terms.material;
      const baseVal = MATERIAL_META[mat].value * post.terms.qtyPerDay;

      // Poster is selling something we want (raw material we don't mine or product we need)
      if (
        post.posterSide === 'seller' &&
        (demand[mat] > 0 || (isRawMaterial(mat) && p.mines[mat] === 0)) &&
        post.terms.pricePerDay <= Math.ceil(baseVal * 1.35) &&
        availCash >= post.terms.pricePerDay + 30
      ) {
        apply(state, p.uid, { type: 'sendOffer', postId: post.id, terms: post.terms });
        break;
      }

      // Poster is buying something we produce abundantly
      if (
        post.posterSide === 'buyer' &&
        isRawMaterial(mat) &&
        p.mines[mat] >= post.terms.qtyPerDay + 1 &&
        post.terms.pricePerDay >= Math.floor(baseVal * 0.9)
      ) {
        apply(state, p.uid, { type: 'sendOffer', postId: post.id, terms: post.terms });
        break;
      }
    }
  }

  // 3. Occasionally post a clean supply offer (1 open post max per bot) so the market feels alive
  if (
    state.round >= 2 &&
    state.round <= 11 &&
    countOpenPosts(state, p.uid) === 0 &&
    !hasFactoryUpgrade(p, 'purchasing_office') &&
    nextInt(state, 100) < 35
  ) {
    // Offer to sell 1/day of a raw ore we mine 3+/day of, for 2 days at $12/day
    const abundantRaw = RAW_MATERIALS.find((r) => p.mines[r] >= 3);
    if (abundantRaw) {
      apply(state, p.uid, {
        type: 'postContract',
        posterSide: 'seller',
        terms: {
          kind: 'supply',
          material: abundantRaw,
          qtyPerDay: 1,
          pricePerDay: 12,
          days: 2,
          feePerDayLeft: 5,
        },
      });
    }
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
    handleBotContracts(state, p, apply);
    const res = apply(state, botUid, { type: 'finalize' });
    return Boolean(res.triggeredReveal);
  }

  return false;
}

/**
 * Automatically run turns for all unfinalized bots in the current phase.
 * Also lets finalized bots react if a human sent an offer or posted a contract.
 */
export function runPendingBots(
  state: CanonicalGameState,
  apply: ApplyFn,
  allowContractReaction = false
): boolean {
  let triggeredReveal = false;

  // Guard against infinite loops (max 2 passes in case crate->night happens immediately)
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
      } else if (allowContractReaction && state.phase === 'night') {
        // Briefly unfinalize only if there's an incoming pending offer on this bot's post
        const hasPendingIncoming = state.offers.some((o) => {
          if (o.status !== 'pending') return false;
          const post = state.posts.find((pt) => pt.id === o.postId);
          return post?.posterUid === botUid && post.status === 'open';
        });
        if (hasPendingIncoming) {
          apply(state, botUid, { type: 'unfinalize' });
          handleBotContracts(state, p, apply);
          const fin = apply(state, botUid, { type: 'finalize' });
          if (fin.triggeredReveal) triggeredReveal = true;
        }
      }
    }

    if (!anyActed) break;
  }

  return triggeredReveal;
}
