import { describe, expect, it } from 'vitest';
import {
  applyCrateChoice,
  applyGameAction,
  createRoomState,
  joinRoom,
  projectClientView,
  resolveRevealAndDay,
  startGame,
} from '@/engine';
import type { CanonicalGameState } from '@/engine';

function makePlayingState(seed = 77): CanonicalGameState {
  const s = createRoomState('r1', 'CTR1', 'u1', 'Ana', seed);
  joinRoom(s, 'u2', 'Sam');
  joinRoom(s, 'u3', 'Lee');
  startGame(s, 'u1');
  for (const uid of s.playerIds) {
    applyCrateChoice(s, uid, { type: 'extra_goods' });
  }
  return s;
}

describe('Vendor and trading (§8, §10.1)', () => {
  it('enforces vendor limits, Vendor account, Vendor sale, Vendor closed, Sales office, Surplus sale', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    p1.cash = 200;

    // Limit 4 raw units at $15
    expect(applyGameAction(state, 'u1', { type: 'vendorBuy', items: { iron_ore: 5 } }).ok).toBe(false);
    expect(applyGameAction(state, 'u1', { type: 'vendorBuy', items: { iron_ore: 4 } }).ok).toBe(true);
    expect(p1.cash).toBe(140);

    // Vendor closed blocks buying, allows selling
    state.currentEvent = { cardId: 'vendor_closed', target: null, startsRound: 1, endsRound: 3 };
    p1.vendorBuysTonight = 0;
    expect(applyGameAction(state, 'u1', { type: 'vendorBuy', items: { coal: 1 } }).ok).toBe(false);
    expect(applyGameAction(state, 'u1', { type: 'vendorSell', material: 'iron_ore', qty: 1 }).ok).toBe(true);
    expect(p1.cash).toBe(145); // half of $10

    // Sales office sells 1 raw or product at full value once a night
    p1.factoryUpgrades = ['sales_office'];
    expect(applyGameAction(state, 'u1', { type: 'vendorSell', material: 'iron_ore', qty: 1, useSalesOffice: true }).ok).toBe(true);
    expect(p1.cash).toBe(155); // full $10
    expect(applyGameAction(state, 'u1', { type: 'vendorSell', material: 'iron_ore', qty: 1, useSalesOffice: true }).ok).toBe(false);

    // Surplus sale sells everything at full value
    p1.stock.cable = 1;
    state.currentEvent = { cardId: 'surplus_sale', target: null, startsRound: 1, endsRound: 3 };
    expect(applyGameAction(state, 'u1', { type: 'vendorSell', material: 'cable', qty: 1 }).ok).toBe(true);
    expect(p1.cash).toBe(235); // full $80

    // Vendor account + Vendor sale => $10 (not $12), limit 6
    p1.factoryUpgrades.push('vendor_account');
    p1.vendorBuysTonight = 0;
    state.currentEvent = { cardId: 'vendor_sale', target: null, startsRound: 1, endsRound: 3 };
    expect(applyGameAction(state, 'u1', { type: 'vendorBuy', items: { coal: 6 } }).ok).toBe(true);
    expect(p1.cash).toBe(175);
  });

  it('gives each company default offers: sell its 2 mined raws, buy the other 2', () => {
    const state = makePlayingState();
    for (const uid of state.playerIds) {
      const p = state.players[uid];
      const mine = state.tradeOffers.filter((o) => o.ownerUid === uid);
      expect(mine).toHaveLength(4);
      for (const o of mine) {
        const mined = p.mines[o.material as keyof typeof p.mines] > 0;
        expect(o.side).toBe(mined ? 'sell' : 'buy');
      }
    }
  });

  it('adds and removes offers, with no duplicates', () => {
    const state = makePlayingState();
    const before = state.tradeOffers.filter((o) => o.ownerUid === 'u1').length;
    expect(applyGameAction(state, 'u1', { type: 'addTradeOffer', side: 'sell', material: 'steel' }).ok).toBe(true);
    expect(applyGameAction(state, 'u1', { type: 'addTradeOffer', side: 'sell', material: 'steel' }).ok).toBe(false);
    const steel = state.tradeOffers.find((o) => o.ownerUid === 'u1' && o.material === 'steel')!;
    expect(applyGameAction(state, 'u2', { type: 'removeTradeOffer', offerId: steel.id }).ok).toBe(false);
    expect(applyGameAction(state, 'u1', { type: 'removeTradeOffer', offerId: steel.id }).ok).toBe(true);
    expect(state.tradeOffers.filter((o) => o.ownerUid === 'u1')).toHaveLength(before);
  });

  it('runs a talk: interest, next-night answer, accept, and the swap at reveal', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    const p2 = state.players.u2;
    state.tradeOffers = [{ id: 't_sell', ownerUid: 'u1', side: 'sell', material: 'coal', createdRound: 1 }];
    p1.stock.coal = 5;
    p1.cash = 100;
    p2.cash = 100;

    // u2 is interested: 3 coal for $30
    expect(applyGameAction(state, 'u2', { type: 'startTalk', offerId: 't_sell', qty: 3, price: 30 }).ok).toBe(true);
    const talk = state.talks[0];
    expect(talk.sellerUid).toBe('u1');
    expect(talk.buyerUid).toBe('u2');
    // Can't open a second talk on the same offer, and u1 can't answer until next night
    expect(applyGameAction(state, 'u2', { type: 'startTalk', offerId: 't_sell', qty: 1, price: 5 }).ok).toBe(false);
    expect(applyGameAction(state, 'u1', { type: 'answerTalk', talkId: talk.id, response: 'accept' }).ok).toBe(false);

    // The views never name the other player
    const v1 = projectClientView(state, 'u1');
    expect(JSON.stringify(v1.me.talks)).not.toContain('u2');
    expect(v1.me.talks[0].waitingForReply).toBe(true);

    resolveRevealAndDay(state);
    expect(talk.status).toBe('open');

    // Night 2: u1 counters at $36; u2 can't answer until night 3
    expect(projectClientView(state, 'u1').me.talks[0].canAnswer).toBe(true);
    expect(applyGameAction(state, 'u1', { type: 'answerTalk', talkId: talk.id, response: 'counter', qty: 3, price: 36 }).ok).toBe(true);
    expect(applyGameAction(state, 'u2', { type: 'answerTalk', talkId: talk.id, response: 'accept' }).ok).toBe(false);
    resolveRevealAndDay(state);

    // Night 3: u2 accepts; the trade happens at this reveal
    const c1 = p1.cash;
    const c2 = p2.cash;
    const s1 = p1.stock.coal;
    const s2 = p2.stock.coal;
    expect(applyGameAction(state, 'u2', { type: 'answerTalk', talkId: talk.id, response: 'accept' }).ok).toBe(true);
    expect(talk.status).toBe('accepted');
    resolveRevealAndDay(state);
    expect(talk.status).toBe('traded');
    const stipend1 = p1.lastDayReport?.stipendAdded ?? 0;
    const stipend2 = p2.lastDayReport?.stipendAdded ?? 0;
    const mine1 = p1.lastDayReport?.minesAdded.coal ?? 0;
    const mine2 = p2.lastDayReport?.minesAdded.coal ?? 0;
    expect(p1.cash).toBe(c1 + 36 + stipend1);
    expect(p2.cash).toBe(c2 - 36 + stipend2);
    // Starting machines are Off, so nothing else uses the coal
    expect(p1.stock.coal).toBe(s1 - 3 + mine1);
    expect(p2.stock.coal).toBe(s2 + 3 + mine2);
    // Offer stays up afterwards
    expect(state.tradeOffers.some((o) => o.id === 't_sell')).toBe(true);
  });

  it('calls the trade off at reveal if the seller is short, with no fee', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    const p2 = state.players.u2;
    state.tradeOffers = [{ id: 't_buy', ownerUid: 'u1', side: 'buy', material: 'alloy', createdRound: 1 }];
    p2.stock.alloy = 0;
    p1.cash = 300;
    p2.cash = 300;
    // Broker: u1 sees u2's price the same night
    p1.factoryUpgrades.push('broker');
    expect(applyGameAction(state, 'u2', { type: 'startTalk', offerId: 't_buy', qty: 1, price: 80 }).ok).toBe(true);
    const talk = state.talks[0];
    expect(applyGameAction(state, 'u1', { type: 'answerTalk', talkId: talk.id, response: 'accept' }).ok).toBe(true);
    const c1 = p1.cash;
    const c2 = p2.cash;
    resolveRevealAndDay(state);
    expect(talk.status).toBe('failed');
    expect(p1.cash).toBe(c1 + (p1.lastDayReport?.stipendAdded ?? 0));
    expect(p2.cash).toBe(c2 + (p2.lastDayReport?.stipendAdded ?? 0));
  });

  it('limits open talks to 3 (5 with Trade office) and expires unanswered talks after 2 nights', () => {
    const state = makePlayingState();
    state.tradeOffers = ['coal', 'iron_ore', 'bauxite', 'copper_ore'].map((m, i) => ({
      id: `o${i}`,
      ownerUid: i % 2 === 0 ? 'u1' : 'u3',
      side: 'sell' as const,
      material: m as 'coal',
      createdRound: 1,
    }));
    state.players.u2.cash = 500;
    for (let i = 0; i < 3; i++) {
      expect(applyGameAction(state, 'u2', { type: 'startTalk', offerId: `o${i}`, qty: 1, price: 10 }).ok).toBe(true);
    }
    expect(applyGameAction(state, 'u2', { type: 'startTalk', offerId: 'o3', qty: 1, price: 10 }).ok).toBe(false);
    state.players.u2.factoryUpgrades.push('trade_office');
    expect(applyGameAction(state, 'u2', { type: 'startTalk', offerId: 'o3', qty: 1, price: 10 }).ok).toBe(true);

    // Nobody answers: night 1 sent, nights 2 and 3 unanswered -> ended at night 3's reveal
    resolveRevealAndDay(state); // reveal 1
    resolveRevealAndDay(state); // reveal 2: the owners had night 2 to answer
    expect(state.talks.every((t) => t.status === 'open')).toBe(true);
    resolveRevealAndDay(state); // reveal 3: no answer on nights 2 or 3
    expect(state.talks.every((t) => t.status === 'expired')).toBe(true);
  });

  it('lets either side walk away', () => {
    const state = makePlayingState();
    state.tradeOffers = [{ id: 'w', ownerUid: 'u1', side: 'sell', material: 'coal', createdRound: 1 }];
    applyGameAction(state, 'u2', { type: 'startTalk', offerId: 'w', qty: 1, price: 10 });
    const talk = state.talks[0];
    expect(applyGameAction(state, 'u3', { type: 'answerTalk', talkId: talk.id, response: 'walk' }).ok).toBe(false);
    expect(applyGameAction(state, 'u1', { type: 'answerTalk', talkId: talk.id, response: 'walk' }).ok).toBe(true);
    expect(talk.status).toBe('walked');
  });
});
