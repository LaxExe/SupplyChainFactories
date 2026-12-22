import { describe, expect, it } from 'vitest';
import {
  applyCrateChoice,
  applyGameAction,
  createRoomState,
  joinRoom,
  resolveRevealAndDay,
  startGame,
} from '@/engine';
import type { CanonicalGameState } from '@/engine';

function makePlayingState(seed = 1): CanonicalGameState {
  const s = createRoomState('r1', 'PROD', 'u1', 'Ana', seed);
  joinRoom(s, 'u2', 'Sam');
  joinRoom(s, 'u3', 'Lee');
  startGame(s, 'u1');
  for (const uid of s.playerIds) {
    applyCrateChoice(s, uid, { type: 'extra_goods' });
  }
  return s;
}

describe('Production (§5)', () => {
  it('runs Pass 1 before Pass 2 and respects slot order', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    p1.stock = {
      iron_ore: 2,
      coal: 2,
      bauxite: 0,
      copper_ore: 2,
      steel: 0,
      aluminum: 0,
      bronze: 0,
      motor_parts: 0,
      cable: 0,
      alloy: 0,
    };
    p1.mines = { iron_ore: 0, coal: 0, bauxite: 0, copper_ore: 0 };
    // Put Pass 2 Wire drawer in slot 1, Pass 1 Furnace in slot 2 to prove pass order overrides slot order!
    p1.machines = [
      {
        instanceId: 'wire',
        cardId: 17, // Wire drawer: 1 steel + 2 copper ore -> 1 cable (Pass 2)
        isStarter: false,
        slot: 1,
        runSetting: 'once',
        attachedUpgrade: null,
        leanInput: null,
        retoolRecipe: null,
      },
      {
        instanceId: 'furn',
        cardId: 1, // Furnace: 1 iron ore + 1 coal -> 1 steel (Pass 1)
        isStarter: false,
        slot: 2,
        runSetting: 'once',
        attachedUpgrade: null,
        leanInput: null,
        retoolRecipe: null,
      },
    ];

    resolveRevealAndDay(state);
    expect(p1.stock.steel).toBe(0);
    expect(p1.stock.cable).toBe(1);
    expect(p1.stock.iron_ore).toBe(1);
    expect(p1.stock.coal).toBe(1);
    expect(p1.stock.copper_ore).toBe(0);
  });

  it('protects goods needed for contract shipments while allowing day output to ship', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    const p2 = state.players.u2;
    p1.mines = { iron_ore: 0, coal: 0, bauxite: 0, copper_ore: 0 };
    p1.stock = {
      iron_ore: 0,
      coal: 0,
      bauxite: 0,
      copper_ore: 2,
      steel: 1, // Protected for supply contract!
      aluminum: 0,
      bronze: 0,
      motor_parts: 0,
      cable: 0,
      alloy: 0,
    };
    p1.machines = [
      {
        instanceId: 'wire',
        cardId: 17, // needs 1 steel + 2 copper ore -> 1 cable
        isStarter: false,
        slot: 1,
        runSetting: 'once',
        attachedUpgrade: null,
        leanInput: null,
        retoolRecipe: null,
      },
    ];
    p2.cash = 100;
    state.contracts.push({
      id: 'c1',
      signOrder: 1,
      type: 'supply',
      posterUid: 'u1',
      offererUid: 'u2',
      posterSide: 'seller',
      terms: {
        kind: 'supply',
        material: 'steel',
        qtyPerDay: 1,
        pricePerDay: 40,
        days: 2,
        feePerDayLeft: 10,
      },
      signedRound: 1,
      daysLeft: 2,
      dueDay: null,
      status: 'active',
      endReason: null,
      pendingRateChange: null,
    });

    resolveRevealAndDay(state);
    // Wire drawer must NOT consume the protected 1 steel
    expect(p1.stock.cable).toBe(0);
    // Contract succeeds using the protected steel
    expect(p1.stock.steel).toBe(0);
    expect(p2.stock.steel).toBeGreaterThanOrEqual(1);
    expect(p1.cash).toBe(100 + 40 + (p1.lastDayReport?.stipendAdded ?? 0)); // 100 + $40 contract + shared daily stipend
  });

  it('applies Lean design (first run only), Overdrive, Power cut, and Cheap power', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    p1.mines = { iron_ore: 0, coal: 0, bauxite: 0, copper_ore: 0 };
    p1.stock = {
      iron_ore: 5,
      coal: 6,
      bauxite: 0,
      copper_ore: 0,
      steel: 0,
      aluminum: 0,
      bronze: 0,
      motor_parts: 0,
      cable: 0,
      alloy: 0,
    };
    p1.machines = [
      {
        instanceId: 'bigf',
        cardId: 13, // Big furnace: 2 iron + 2 coal -> 2 steel
        isStarter: false,
        slot: 1,
        runSetting: 'three',
        attachedUpgrade: 'overdrive',
        leanInput: null,
        retoolRecipe: null,
      },
    ];

    // Test Power cut caps at 1 run
    state.currentEvent = { cardId: 'power_cut', target: null, startsRound: 1, endsRound: 3 };
    resolveRevealAndDay(state);
    expect(p1.stock.steel).toBe(2);

    // Test Cheap power adds 1 run (Twice -> 3 runs!)
    p1.stock.iron_ore = 6;
    p1.stock.coal = 6;
    p1.stock.steel = 0;
    p1.machines[0].runSetting = 'twice';
    state.currentEvent = { cardId: 'cheap_power', target: null, startsRound: 2, endsRound: 5 };
    resolveRevealAndDay(state);
    expect(p1.stock.steel).toBe(6);

    // Test Lean design reduces chosen 2+ input by 1 on first run ONLY
    p1.stock.iron_ore = 3; // run 1 needs 1, run 2 needs 2 => total 3!
    p1.stock.coal = 4;
    p1.stock.steel = 0;
    p1.machines[0].attachedUpgrade = 'lean_design';
    p1.machines[0].leanInput = 'iron_ore';
    p1.machines[0].runSetting = 'twice';
    state.currentEvent = null;
    resolveRevealAndDay(state);
    expect(p1.stock.steel).toBe(4);
    expect(p1.stock.iron_ore).toBe(0);
    expect(p1.stock.coal).toBe(0);
  });

  it('applies Mine strike (half rounded up) and Rich vein (+2 if >0)', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    p1.machines = [];
    p1.mines = { iron_ore: 3, coal: 5, bauxite: 0, copper_ore: 0 };
    p1.stock.iron_ore = 0;
    p1.stock.coal = 0;
    state.currentEvent = { cardId: 'mine_strike', target: 'iron_ore', startsRound: 1, endsRound: 3 };
    resolveRevealAndDay(state);
    expect(p1.stock.iron_ore).toBe(2); // ceil(3/2) = 2

    p1.stock.bauxite = 0;
    p1.stock.coal = 0;
    state.currentEvent = { cardId: 'rich_vein', target: 'bauxite', startsRound: 2, endsRound: 4 };
    resolveRevealAndDay(state);
    expect(p1.stock.bauxite).toBe(0); // 0 output stays 0
  });

  it('blocks finalizing when machines exceed slot limit until one is thrown away', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    p1.machines = Array.from({ length: 7 }, (_, i) => ({
      instanceId: `m${i}`,
      cardId: 1,
      isStarter: false,
      slot: i + 1,
      runSetting: 'off',
      attachedUpgrade: null,
      leanInput: null,
      retoolRecipe: null,
    }));

    expect(applyGameAction(state, 'u1', { type: 'finalize' }).ok).toBe(false);
    expect(applyGameAction(state, 'u1', { type: 'throwAwayMachine', instanceId: 'm6' }).ok).toBe(true);
    expect(applyGameAction(state, 'u1', { type: 'finalize' }).ok).toBe(true);
  });
});
