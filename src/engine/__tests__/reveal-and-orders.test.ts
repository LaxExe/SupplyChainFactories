import { describe, expect, it } from 'vitest';
import {
  ORDER_BY_ID,
  applyCrateChoice,
  applyGameAction,
  createRoomState,
  joinRoom,
  resolveRevealAndDay,
  startGame,
} from '@/engine';
import type { CanonicalGameState } from '@/engine';

function makePlayingState(seed = 99): CanonicalGameState {
  const s = createRoomState('r1', 'REV1', 'u1', 'Ana', seed);
  joinRoom(s, 'u2', 'Sam');
  joinRoom(s, 'u3', 'Lee');
  startGame(s, 'u1');
  for (const uid of s.playerIds) {
    applyCrateChoice(s, uid, { type: 'extra_goods' });
  }
  return s;
}

describe('Reveal, orders, bonuses, rows, and deeds (§4.2, §6, §7)', () => {
  it('uses reveal-start points for ALL tiebreaks in the same reveal', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    const p2 = state.players.u2;
    p1.points = 1; // lower at start of reveal!
    p2.points = 2;

    // Both pick Public Order A (resolved first, u1 wins +2 pts => now 3 pts > p2's 2 pts)
    // AND both pick machine row slot 0 (resolved after, u1 MUST STILL WIN using startPoints 1 < 2!)
    state.publicOrders[0].cardId = 5; // 2 steel + 1 cable (2 pts)
    p1.stock.steel = 2;
    p1.stock.cable = 1;
    p2.stock.steel = 2;
    p2.stock.cable = 1;
    p1.cash = 200;
    p2.cash = 200;

    expect(applyGameAction(state, 'u1', { type: 'pickOrder', pick: { kind: 'public', slotIndex: 0 } }).ok).toBe(true);
    expect(applyGameAction(state, 'u2', { type: 'pickOrder', pick: { kind: 'public', slotIndex: 0 } }).ok).toBe(true);
    expect(applyGameAction(state, 'u1', { type: 'pickCard', pick: { kind: 'machine', position: 0 } }).ok).toBe(true);
    expect(applyGameAction(state, 'u2', { type: 'pickCard', pick: { kind: 'machine', position: 0 } }).ok).toBe(true);

    resolveRevealAndDay(state);

    // u1 won BOTH because reveal-start points (1 vs 2) govern every tiebreak in that reveal
    expect(p1.points).toBe(3);
    expect(p2.points).toBe(2);
    const stipend = p1.lastDayReport!.stipendAdded!;
    expect([20, 30, 40, 50, 60]).toContain(stipend);
    expect(p2.lastDayReport?.stipendAdded).toBe(stipend);
    expect(p1.cash).toBe(200 + 95 - 40 + stipend); // won order ($95), bought machine ($40), +shared daily stipend
    expect(p2.cash).toBe(200 + stipend); // lost both, kept goods and cash, +shared daily stipend
    expect(p2.stock.steel).toBe(2);
    expect(p2.stock.cable).toBe(1);
  });

  it('applies Rush orders, Product boom, and non-stacking Premium finish bonuses', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    state.publicOrders[0].cardId = 5; // 2 steel + 1 cable -> 2 pts, $160
    p1.stock.steel = 2;
    p1.stock.cable = 1;
    // Two Premium finish furnaces making steel (must NOT stack!)
    p1.machines = [
      { instanceId: 'f1', cardId: 1, isStarter: false, slot: 1, runSetting: 'off', attachedUpgrade: 'premium_finish', leanInput: null, retoolRecipe: null },
      { instanceId: 'f2', cardId: 1, isStarter: false, slot: 2, runSetting: 'off', attachedUpgrade: 'premium_finish', leanInput: null, retoolRecipe: null },
    ];
    state.currentEvent = { cardId: 'product_boom', target: 'steel', startsRound: 1, endsRound: 5 };
    p1.tonightOrderPick = { kind: 'public', slotIndex: 0 };

    const startCash = p1.cash;
    resolveRevealAndDay(state);
    // 2 steel * $20 (Product boom) + 2 steel * $10 (Premium finish, non-stacking) + shared stipend
    const stipend = p1.lastDayReport!.stipendAdded!;
    expect([20, 30, 40, 50, 60]).toContain(stipend);
    expect(p1.cash).toBe(startCash + 95 + 60 + stipend);
    expect(p1.points).toBe(2);

    // Private order scores card.points - 1; Rush orders adds +1 to public only
    p1.privateOrderId = 1; // 4 steel, 2 pts, $160
    p1.stock.steel = 4;
    p1.tonightOrderPick = { kind: 'private' };
    state.currentEvent = { cardId: 'rush_orders', target: null, startsRound: 2, endsRound: 4 };
    resolveRevealAndDay(state);
    expect(p1.points).toBe(3); // 2 + (2 - 1) = 3 (no rush bonus on private)
  });

  it('pushes 1 or 2 leftmost machines every round, refills to 7, and refills upgrade row independently', () => {
    const state = makePlayingState();
    const m0 = state.machineRow[0].cardId;
    const m1 = state.machineRow[1].cardId;
    const u0 = state.upgradeRow[0].cardId;
    const u1 = state.upgradeRow[1].cardId;

    // Only buy machine row position 0; nobody buys upgrade row
    state.players.u1.cash = 100;
    state.players.u1.tonightCardPicks = [{ kind: 'machine', position: 0 }];
    resolveRevealAndDay(state);

    expect(state.machineRow).toHaveLength(7);
    expect(state.machineRow.map((s) => s.price)).toEqual([40, 50, 60, 70, 80, 90, 100]);
    expect(state.machineDiscard).not.toContain(m0);
    expect(state.machineDiscard).toContain(m1);
    expect([1, 2]).toContain(state.machineDiscard.length);
    // Upgrade row still discarded oldest card u0 independently!
    expect(state.upgradeRow[0].cardId).toBe(u1);
    expect(state.upgradeDiscard).toContain(u0);
    // All active players received the same shared random daily stipend
    const stipend = state.players.u1.lastDayReport!.stipendAdded!;
    expect([20, 30, 40, 50, 60]).toContain(stipend);
    expect(state.players.u2.lastDayReport?.stipendAdded).toBe(stipend);
    expect(state.players.u3.lastDayReport?.stipendAdded).toBe(stipend);
    expect(state.players.u1.cash).toBe(100 - 40 + stipend);
    expect(state.players.u2.cash).toBe(100 + stipend);
  });

  it('produces all 5 shared daily stipend amounts ($20-$60) across seeds', () => {
    const pushCounts = new Set<number>();
    const stipends = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const s = makePlayingState(seed);
      resolveRevealAndDay(s);
      pushCounts.add(s.machineDiscard.length);
      const st = s.players.u1.lastDayReport!.stipendAdded!;
      expect([20, 30, 40, 50, 60]).toContain(st);
      expect(s.players.u2.lastDayReport?.stipendAdded).toBe(st);
      expect(s.players.u3.lastDayReport?.stipendAdded).toBe(st);
      stipends.add(st);
    }
    expect(pushCounts.has(1)).toBe(true);
    expect(pushCounts.has(2)).toBe(true);
    expect(stipends).toEqual(new Set([20, 30, 40, 50, 60]));
  });

  it('supports Builders week (2 picks, no duplicate row card, 2 deeds) and Purchasing office', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    p1.cash = 500;
    p1.factoryUpgrades = ['purchasing_office'];
    state.currentEvent = { cardId: 'builders_week', target: null, startsRound: 1, endsRound: 4 };

    // Cannot pick same row card twice
    expect(applyGameAction(state, 'u1', { type: 'pickCard', pick: { kind: 'machine', position: 0 } }).ok).toBe(true);
    expect(applyGameAction(state, 'u1', { type: 'pickCard', pick: { kind: 'machine', position: 0 } }).ok).toBe(false);
    // Can pick a second different card
    expect(applyGameAction(state, 'u1', { type: 'pickCard', pick: { kind: 'upgrade', position: 0 } }).ok).toBe(true);

    // Purchasing office takes $10 off each (min $10): $40 -> $30, $40 -> $30, plus shared daily stipend
    resolveRevealAndDay(state);
    const s1 = p1.lastDayReport!.stipendAdded!;
    expect(p1.cash).toBe(500 - 60 + s1);

    // Two deeds in one night during Builders' week: $100 + $130 = $230, plus shared daily stipend
    expect(applyGameAction(state, 'u1', { type: 'pickCard', pick: { kind: 'deed' } }).ok).toBe(true);
    expect(applyGameAction(state, 'u1', { type: 'pickCard', pick: { kind: 'deed' } }).ok).toBe(true);
    resolveRevealAndDay(state);
    const s2 = p1.lastDayReport!.stipendAdded!;
    expect(p1.deedsBought).toBe(2);
    expect(p1.points).toBe(2);
    expect(p1.cash).toBe(500 - 60 + s1 - 230 + s2);
  });

  it('delivers bought machines set to Off and adds +1/day for small mine cards', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    p1.cash = 200;
    const beforeIron = p1.mines.iron_ore;
    const beforeSlots = p1.machines.length;

    // Force a regular machine in slot 0 and small iron ore mine (id 41) in slot 1
    state.machineRow[0] = { cardId: 1, price: 40 }; // Furnace
    state.machineRow[1] = { cardId: 41, price: 50 }; // Small iron ore mine (+1/day)

    expect(applyGameAction(state, 'u1', { type: 'pickCard', pick: { kind: 'machine', position: 0 } }).ok).toBe(true);
    resolveRevealAndDay(state);
    expect(p1.machines.length).toBe(beforeSlots + 1);
    expect(p1.machines[p1.machines.length - 1].runSetting).toBe('off');

    // Now buy small iron ore mine (+1/day, takes no slot)
    state.machineRow[0] = { cardId: 41, price: 40 };
    expect(applyGameAction(state, 'u1', { type: 'pickCard', pick: { kind: 'machine', position: 0 } }).ok).toBe(true);
    resolveRevealAndDay(state);
    expect(p1.mines.iron_ore).toBe(beforeIron + 1);
    expect(p1.machines.length).toBe(beforeSlots + 1);
  });

  it('auto-keeps first candidate for Private client if unchosen at finalize', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    p1.factoryUpgrades = ['private_client'];
    const pid = p1.privateOrderId!;
    const order = ORDER_BY_ID[pid];
    for (const [m, q] of Object.entries(order.needs)) {
      p1.stock[m as keyof typeof p1.stock] = q ?? 0;
    }
    p1.tonightOrderPick = { kind: 'private' };
    resolveRevealAndDay(state);

    expect(p1.privateOrderCandidates).toHaveLength(2);
    const first = p1.privateOrderCandidates[0];
    const second = p1.privateOrderCandidates[1];

    expect(applyGameAction(state, 'u1', { type: 'finalize' }).ok).toBe(true);
    expect(p1.privateOrderId).toBe(first);
    expect(p1.privateOrderCandidates).toEqual([]);
    expect(state.smallOrderDiscard).toContain(second);
  });
});
