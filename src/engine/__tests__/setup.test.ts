import { describe, expect, it } from 'vitest';
import {
  COMPANIES,
  applyCrateChoice,
  createRoomState,
  joinRoom,
  startGame,
} from '@/engine';

describe('Setup and starting crates (§3)', () => {
  it('sets up a 3-player game with unused starter in small pile', () => {
    const state = createRoomState('r1', 'ABCD', 'u1', 'Ana', 42);
    expect(joinRoom(state, 'u2', 'Sam').ok).toBe(true);
    // Cannot start with 2 players
    expect(startGame(state, 'u1').ok).toBe(false);
    expect(joinRoom(state, 'u3', 'Lee').ok).toBe(true);
    // Non-host cannot start
    expect(startGame(state, 'u2').ok).toBe(false);

    expect(startGame(state, 'u1').ok).toBe(true);
    expect(state.phase).toBe('crate');
    expect(state.publicOrders[0].cardId).not.toBeNull();
    expect(state.publicOrders[1].cardId).not.toBeNull();
    expect(state.publicOrders[2].cardId).not.toBeNull();
    expect(state.machineRow).toHaveLength(7);
    expect(state.machineRow.map((s) => s.price)).toEqual([40, 50, 60, 70, 80, 90, 100]);
    expect(state.upgradeRow).toHaveLength(3);
    expect(state.upgradeRow.map((s) => s.price)).toEqual([40, 50, 60]);
    expect(state.machineDeck).toHaveLength(41);
    expect(state.upgradeDeck).toHaveLength(21);
    expect(state.currentEvent).toBeNull();
    expect(state.upcomingEvents).toHaveLength(2);
    expect(state.upcomingEvents[0].startsRound).toBe(3);

    // 28 small + 1 unused starter = 29 small cards total (2 dealt to public A & B => 27 in deck)
    expect(state.smallOrderDeck).toHaveLength(27);
    // 32 big - 1 dealt to public C => 31
    expect(state.bigOrderDeck).toHaveLength(31);

    // Starting companies are unique
    const assigned = state.playerIds.map((id) => state.players[id].company);
    expect(new Set(assigned).size).toBe(3);
  });

  it('reveals starting crates together and applies contents accurately', () => {
    const state = createRoomState('r1', 'ABCD', 'u1', 'Ana', 7);
    joinRoom(state, 'u2', 'Sam');
    joinRoom(state, 'u3', 'Lee');
    startGame(state, 'u1');

    const p1 = state.players.u1;
    const p2 = state.players.u2;
    const p3 = state.players.u3;
    const c1 = COMPANIES[p1.company!];
    const c2 = COMPANIES[p2.company!];
    const c3 = COMPANIES[p3.company!];

    // Cannot pick own basic machine or own raw mine
    expect(
      applyCrateChoice(state, 'u2', { type: 'extra_machine', machineCardId: c2.startingMachineCardId }).ok
    ).toBe(false);
    expect(
      applyCrateChoice(state, 'u3', { type: 'extra_mine', rawMaterial: c3.mines[0] }).ok
    ).toBe(false);

    const otherMachine = ([1, 2, 3, 4] as const).find((id) => id !== c2.startingMachineCardId)!;
    const otherRaw = (['iron_ore', 'coal', 'bauxite', 'copper_ore'] as const).find(
      (m) => !c3.mines.includes(m)
    )!;

    expect(applyCrateChoice(state, 'u1', { type: 'extra_goods' }).ok).toBe(true);
    expect(state.phase).toBe('crate'); // still waiting for u2, u3
    expect(p1.crateRevealed).toBe(false);

    expect(applyCrateChoice(state, 'u2', { type: 'extra_machine', machineCardId: otherMachine }).ok).toBe(true);
    expect(applyCrateChoice(state, 'u3', { type: 'extra_mine', rawMaterial: otherRaw }).ok).toBe(true);

    // All revealed together and night 1 starts
    expect(state.phase).toBe('night');
    expect(state.round).toBe(1);
    expect(p1.crateRevealed).toBe(true);
    expect(p1.stock[c1.startingProduct]).toBe(2);
    const otherProducts = (['steel', 'aluminum', 'bronze', 'motor_parts'] as const).filter(
      (m) => m !== c1.startingProduct
    );
    for (const op of otherProducts) {
      expect(p1.stock[op]).toBe(1);
    }

    expect(p1.machines[0].runSetting).toBe('off');
    expect(p2.cash).toBe(180);
    expect(p2.machines).toHaveLength(2);
    expect(p2.machines[1].cardId).toBe(otherMachine);
    expect(p2.machines[1].slot).toBe(2);
    expect(p2.machines[1].runSetting).toBe('off');

    expect(p3.mines[otherRaw]).toBe(1);
  });

  it('produces identical setup for the same seed', () => {
    const a = createRoomState('r1', 'XXXX', 'u1', 'Ana', 12345);
    const b = createRoomState('r2', 'YYYY', 'u1', 'Ana', 12345);
    joinRoom(a, 'u2', 'Sam');
    joinRoom(a, 'u3', 'Lee');
    joinRoom(b, 'u2', 'Sam');
    joinRoom(b, 'u3', 'Lee');
    startGame(a, 'u1');
    startGame(b, 'u1');

    expect(a.publicOrders).toEqual(b.publicOrders);
    expect(a.machineRow).toEqual(b.machineRow);
    expect(a.upgradeRow).toEqual(b.upgradeRow);
    expect(a.upcomingEvents).toEqual(b.upcomingEvents);
    expect(a.smallOrderDeck).toEqual(b.smallOrderDeck);
  });
});
