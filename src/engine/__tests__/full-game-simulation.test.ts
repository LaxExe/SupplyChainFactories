import { describe, expect, it } from 'vitest';
import {
  applyCrateChoice,
  applyGameAction,
  createRoomState,
  joinRoom,
  projectClientView,
  startGame,
} from '@/engine';
import type { CanonicalGameState } from '@/engine';

function runFull15RoundGame(seed: number, playerCount: 3 | 4): CanonicalGameState {
  const s = createRoomState('sim1', 'SIM1', 'u1', 'Ana', seed);
  joinRoom(s, 'u2', 'Sam');
  joinRoom(s, 'u3', 'Lee');
  if (playerCount === 4) joinRoom(s, 'u4', 'Mia');
  startGame(s, 'u1');

  for (const uid of s.playerIds) {
    applyCrateChoice(s, uid, { type: 'extra_goods' });
  }

  for (let round = 1; round <= 15; round++) {
    expect(s.round).toBe(round);
    expect(s.phase).toBe('night');

    // Simple bot actions per player: buy iron if affordable, try picking private/public order, maybe buy deed
    for (const uid of s.playerIds) {
      const p = s.players[uid];
      if (!p.removed && p.cash >= 15 && !s.currentEvent?.cardId.includes('closed')) {
        applyGameAction(s, uid, { type: 'vendorBuy', items: { iron_ore: 1 } });
      }
      if (!p.removed && p.cash >= 120 && p.deedsBought === 0) {
        applyGameAction(s, uid, { type: 'pickCard', pick: { kind: 'deed' } });
      }
      applyGameAction(s, uid, { type: 'pickOrder', pick: { kind: 'private' } });
      applyGameAction(s, uid, { type: 'finalize' });
    }
  }

  return s;
}

describe('Full game simulation, replay, removal, and visibility (§1, §10.2, §10.3, §10.4)', () => {
  it('completes a full 15-round 3-player game and stops at Reveal 15 (no Day 15)', () => {
    const s = runFull15RoundGame(2026, 3);
    expect(s.status).toBe('finished');
    expect(s.phase).toBe('finished');
    expect(s.round).toBe(15);
    expect(s.standings).toHaveLength(3);
    // Day 15 must NOT have run — lastDayReport.round is 14
    for (const uid of s.playerIds) {
      expect(s.players[uid].lastDayReport?.round).toBe(14);
    }
  });

  it('completes a full 15-round 4-player game with identical replay from same seed', () => {
    const a = runFull15RoundGame(5555, 4);
    const b = runFull15RoundGame(5555, 4);
    expect(a.standings).toEqual(b.standings);
    expect(a.lastReveal).toEqual(b.lastReveal);
  });

  it('strictly enforces §10.2 visibility in projectClientView', () => {
    const s = createRoomState('vis1', 'VIS1', 'u1', 'Ana', 101);
    joinRoom(s, 'u2', 'Sam');
    joinRoom(s, 'u3', 'Lee');
    startGame(s, 'u1');
    for (const uid of s.playerIds) {
      applyCrateChoice(s, uid, { type: 'extra_goods' });
    }

    // u1 posts an anonymous contract
    applyGameAction(s, 'u1', {
      type: 'postContract',
      posterSide: 'seller',
      terms: { kind: 'supply', material: 'steel', qtyPerDay: 1, pricePerDay: 40, days: 2, feePerDayLeft: 5 },
    });

    const viewU2 = projectClientView(s, 'u2');
    const serialized = JSON.stringify(viewU2);

    // Public posts must NEVER expose posterUid
    expect((viewU2.posts[0] as unknown as Record<string, unknown>).posterUid).toBeUndefined();
    expect(viewU2.posts[0].isMine).toBe(false);
    // Rivals' public summary must NOT contain stock, mines, machines, or privateOrderId
    const u1Pub = viewU2.room.players.u1 as unknown as Record<string, unknown>;
    expect(u1Pub.stock).toBeUndefined();
    expect(u1Pub.mines).toBeUndefined();
    expect(u1Pub.machines).toBeUndefined();
    expect(u1Pub.privateOrderId).toBeUndefined();
    // Serialized view for u2 must NOT leak seed or rngState or deck arrays
    expect(serialized).not.toContain('rngState');
    expect(serialized).not.toContain('smallOrderDeck');
    expect(serialized).not.toContain('bigOrderDeck');
    expect(serialized).not.toContain('posterUid');
  });

  it('lets a player leave mid-game without stalling the others', () => {
    const s = createRoomState('lv1', 'LV01', 'u1', 'Ana', 11);
    joinRoom(s, 'u2', 'Sam');
    joinRoom(s, 'u3', 'Lee');
    startGame(s, 'u1');
    // Leaving during crate selection reveals crates once the rest have chosen
    applyCrateChoice(s, 'u1', { type: 'extra_goods' });
    applyCrateChoice(s, 'u2', { type: 'extra_goods' });
    expect(s.phase).toBe('crate');
    expect(applyGameAction(s, 'u3', { type: 'leaveGame' }).ok).toBe(true);
    expect(s.players.u3.removed).toBe(true);
    expect(s.phase).toBe('night');

    // Leaving during the night advances when everyone else is finalized
    applyGameAction(s, 'u1', { type: 'finalize' });
    expect(s.round).toBe(1);
    expect(applyGameAction(s, 'u2', { type: 'leaveGame' }).ok).toBe(true);
    expect(s.round).toBe(2);
    expect(s.players.u2.removed).toBe(true);

    // A player who left cannot come back with the room code
    expect(joinRoom(s, 'u2', 'Sam').ok).toBe(false);
    expect(s.players.u2.connected).toBe(false);
  });

  it('allows host to remove a disconnected player and keeps the game running (§10.4)', () => {
    const s = createRoomState('rem1', 'REM1', 'u1', 'Ana', 9);
    joinRoom(s, 'u2', 'Sam');
    joinRoom(s, 'u3', 'Lee');
    startGame(s, 'u1');
    for (const uid of s.playerIds) {
      applyCrateChoice(s, uid, { type: 'extra_goods' });
    }

    applyGameAction(s, 'u1', { type: 'finalize' });
    applyGameAction(s, 'u2', { type: 'finalize' });
    // u3 disconnects — host removes u3 -> night advances immediately with 2 players remaining!
    const res = applyGameAction(s, 'u1', { type: 'removePlayer', targetUid: 'u3' });
    expect(res.ok).toBe(true);
    expect(res.ok && res.triggeredReveal).toBe(true);
    expect(s.players.u3.removed).toBe(true);
    expect(s.round).toBe(2);
    expect(s.phase).toBe('night');
  });
});
