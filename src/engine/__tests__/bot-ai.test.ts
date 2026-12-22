import { describe, expect, it } from 'vitest';
import { applyGameAction, createRoomState } from '../index';

describe('Medium AI Bots', () => {
  it('lets host add and remove bots in the lobby up to 4 players', () => {
    const state = createRoomState('r1', 'BOT123', 'human1', 'Alex', 42);
    expect(state.playerIds).toHaveLength(1);

    const add1 = applyGameAction(state, 'human1', { type: 'addBot' });
    const add2 = applyGameAction(state, 'human1', { type: 'addBot' });
    const add3 = applyGameAction(state, 'human1', { type: 'addBot' });
    expect(add1.ok && add2.ok && add3.ok).toBe(true);
    expect(state.playerIds).toHaveLength(4);

    // 5th player rejected
    const add4 = applyGameAction(state, 'human1', { type: 'addBot' });
    expect(add4.ok).toBe(false);

    // Remove a bot
    const botId = state.playerIds.find((id) => state.players[id].isBot)!;
    const rem = applyGameAction(state, 'human1', { type: 'removeBot', targetUid: botId });
    expect(rem.ok).toBe(true);
    expect(state.playerIds).toHaveLength(3);
  });

  it('plays a complete 15-round game with 1 human and 2 Medium AI bots scoring real points', () => {
    const state = createRoomState('r2', 'BOTSIM', 'human1', 'Alex', 2026);
    expect(applyGameAction(state, 'human1', { type: 'addBot' }).ok).toBe(true);
    expect(applyGameAction(state, 'human1', { type: 'addBot' }).ok).toBe(true);
    expect(applyGameAction(state, 'human1', { type: 'startGame' }).ok).toBe(true);

    // Immediately after startGame, bots should have already picked their crates!
    expect(state.phase).toBe('crate');
    const botIds = state.playerIds.filter((id) => state.players[id].isBot);
    expect(botIds).toHaveLength(2);
    for (const bid of botIds) {
      expect(state.players[bid].finalized).toBe(true);
      expect(state.players[bid].crateChoice).not.toBeNull();
    }

    // Human picks a crate -> automatically enters Night 1 and bots immediately play & finalize Night 1!
    const crateRes = applyGameAction(state, 'human1', {
      type: 'chooseCrate',
      choice: { type: 'extra_goods' },
    });
    expect(crateRes.ok).toBe(true);
    expect(state.phase).toBe('night');
    expect(state.round).toBe(1);
    for (const bid of botIds) {
      expect(state.players[bid].finalized).toBe(true);
    }

    // Play through all 15 rounds (human just finalizes each night while bots play full turns)
    for (let round = 1; round <= 15; round++) {
      expect(state.round).toBe(round);
      expect(state.phase).toBe('night');

      // Bots should already be finalized and waiting on the human
      for (const bid of botIds) {
        expect(state.players[bid].finalized).toBe(true);
      }

      const fin = applyGameAction(state, 'human1', { type: 'finalize' });
      expect(fin.ok).toBe(true);
      if (fin.ok) expect(fin.triggeredReveal).toBe(true);
    }

    expect(state.phase).toBe('finished');
    expect(state.standings).not.toBeNull();

    // Verify bots played competently: bought machines/deeds, ran production, and scored strong points
    const totalBotPoints = botIds.reduce((sum, bid) => sum + state.players[bid].points, 0);
    const totalBotMachines = botIds.reduce((sum, bid) => sum + state.players[bid].machines.length, 0);
    expect(totalBotPoints).toBeGreaterThanOrEqual(8);
    expect(totalBotMachines).toBeGreaterThanOrEqual(4);

    // Verify bots actively traded during the game (including Clara the Active Trader)
    expect(state.talks.length).toBeGreaterThanOrEqual(3);
    const claraId = botIds.find((id) => state.players[id].displayName.startsWith('Clara'));
    expect(claraId).toBeDefined();
    const claraTalks = state.talks.filter(
      (t) => t.ownerUid === claraId || t.otherUid === claraId
    );
    expect(claraTalks.length).toBeGreaterThanOrEqual(2);
  });
});
