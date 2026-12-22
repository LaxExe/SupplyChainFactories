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

describe('Vendor and Contracts (§8, §10.1)', () => {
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

  it('handles full Supply contract lifecycle, Broker same-night accept, short fees, cancel, and Trade office', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    const p2 = state.players.u2;
    p1.mines = { iron_ore: 0, coal: 0, bauxite: 0, copper_ore: 0 };
    p2.mines = { iron_ore: 0, coal: 0, bauxite: 0, copper_ore: 0 };
    p1.machines = [];
    p2.machines = [];
    p1.stock.iron_ore = 2;
    p2.cash = 100;

    // Night 1: u1 posts Supply (seller of 1 iron_ore/day, $30/day, 2 days, $10 fee)
    expect(
      applyGameAction(state, 'u1', {
        type: 'postContract',
        posterSide: 'seller',
        terms: { kind: 'supply', material: 'iron_ore', qtyPerDay: 1, pricePerDay: 30, days: 2, feePerDayLeft: 10 },
      }).ok
    ).toBe(true);
    const postId = state.posts[0].id;

    // Night 1: u2 sends offer
    expect(
      applyGameAction(state, 'u2', {
        type: 'sendOffer',
        postId,
        terms: { kind: 'supply', material: 'iron_ore', qtyPerDay: 1, pricePerDay: 30, days: 2, feePerDayLeft: 10 },
      }).ok
    ).toBe(true);
    const offerId = state.offers[0].id;

    // Without Broker, u1 CANNOT accept same night
    expect(applyGameAction(state, 'u1', { type: 'acceptOffer', offerId }).ok).toBe(false);

    // Advance to Night 2: now u1 sees and accepts
    resolveRevealAndDay(state);
    const stipend1 = p1.lastDayReport!.stipendAdded!;
    expect(applyGameAction(state, 'u1', { type: 'acceptOffer', offerId }).ok).toBe(true);

    // Reveal 2 signs & Day 2 makes first delivery (daysLeft starts 2 -> 1)
    resolveRevealAndDay(state);
    const stipend2 = p1.lastDayReport!.stipendAdded!;
    const contract = state.contracts[0];
    expect(contract.status).toBe('active');
    expect(contract.daysLeft).toBe(1);
    expect(p1.stock.iron_ore).toBe(1);
    expect(p2.stock.iron_ore).toBe(1);
    expect(p1.cash).toBe(100 + stipend1 + 30 + stipend2);
    expect(p2.cash).toBe(100 + stipend1 - 30 + stipend2);

    // Test cancel fee with Trade office (halved, rounded up)
    // Add 1 day left = 1, fee = 11 -> raw $11 -> ceil(11/2) = $6
    if (contract.terms.kind === 'supply') contract.terms.feePerDayLeft = 11;
    p1.factoryUpgrades.push('trade_office');
    expect(applyGameAction(state, 'u1', { type: 'cancelContract', contractId: contract.id }).ok).toBe(true);
    expect(contract.status).toBe('cancelled');
    expect(p1.cash).toBe(100 + stipend1 + 30 + stipend2 - 6);
    expect(p2.cash).toBe(100 + stipend1 - 30 + stipend2 + 6);
  });

  it('voids Loan up-front when lender lacks unreserved cash, and charges late fees when overdue', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    const p2 = state.players.u2;
    p1.factoryUpgrades = ['broker']; // allow same-night accept
    p1.cash = 100;
    p2.cash = 0;

    // p1 reserves $40 for machine card, leaving $60 unreserved
    expect(applyGameAction(state, 'u1', { type: 'pickCard', pick: { kind: 'machine', position: 0 } }).ok).toBe(true);

    // Loan needs $80 up-front -> exceeds unreserved $60, should void at signing!
    applyGameAction(state, 'u1', {
      type: 'postContract',
      posterSide: 'lender',
      terms: { kind: 'loan', principal: 80, repayment: 100, dueDays: 1, lateFeePerDay: 15 },
    });
    const postId = state.posts[0].id;
    applyGameAction(state, 'u2', {
      type: 'sendOffer',
      postId,
      terms: { kind: 'loan', principal: 80, repayment: 100, dueDays: 1, lateFeePerDay: 15 },
    });
    const offerId = state.offers[0].id;
    expect(applyGameAction(state, 'u1', { type: 'acceptOffer', offerId }).ok).toBe(true);

    resolveRevealAndDay(state);
    expect(state.contracts).toHaveLength(0);
    expect(state.offers[0].status).toBe('void');

    // Now test due day & negative cash late fee retry
    state.contracts.push({
      id: 'loan1',
      signOrder: 1,
      type: 'loan',
      posterUid: 'u1',
      offererUid: 'u2',
      posterSide: 'lender',
      terms: { kind: 'loan', principal: 50, repayment: 70, dueDays: 1, lateFeePerDay: 75 },
      signedRound: state.round,
      daysLeft: 0,
      dueDay: state.round, // m + 1 - 1 = m
      status: 'active',
      endReason: null,
      pendingRateChange: null,
    });
    p2.cash = 10; // can't pay $70
    resolveRevealAndDay(state);
    const lateStipend = p2.lastDayReport!.stipendAdded!;
    expect(state.contracts[0].status).toBe('active');
    expect(p2.cash).toBe(10 - 75 + lateStipend); // negative even after max $60 stipend!
    expect(p2.cash).toBeLessThan(0);

    // Negative cash blocks vendor buy and card picks (§8.7)
    expect(applyGameAction(state, 'u2', { type: 'vendorBuy', items: { iron_ore: 1 } }).ok).toBe(false);
    expect(applyGameAction(state, 'u2', { type: 'pickCard', pick: { kind: 'machine', position: 0 } }).ok).toBe(false);
  });

  it('handles both-short Supply termination with zero fee and Open contracts free cancel', () => {
    const state = makePlayingState();
    const p1 = state.players.u1;
    const p2 = state.players.u2;
    p1.machines = [];
    p2.machines = [];
    p1.mines = { iron_ore: 0, coal: 0, bauxite: 0, copper_ore: 0 };
    p1.stock.steel = 0;
    p2.cash = 10;
    state.contracts.push({
      id: 'c_both',
      signOrder: 1,
      type: 'supply',
      posterUid: 'u1',
      offererUid: 'u2',
      posterSide: 'seller',
      terms: { kind: 'supply', material: 'steel', qtyPerDay: 2, pricePerDay: 60, days: 3, feePerDayLeft: 20 },
      signedRound: 1,
      daysLeft: 3,
      dueDay: null,
      status: 'active',
      endReason: null,
      pendingRateChange: null,
    });

    const p1Cash = p1.cash;
    resolveRevealAndDay(state);
    const endStipend = p1.lastDayReport!.stipendAdded!;
    expect(state.contracts[0].status).toBe('ended');
    expect(p1.cash).toBe(p1Cash + endStipend); // shared daily stipend, zero fee
    expect(p2.cash).toBe(10 + endStipend); // 10 + shared daily stipend, zero fee!

    // Open contracts allows free cancel
    state.contracts.push({
      id: 'c_open',
      signOrder: 2,
      type: 'swap',
      posterUid: 'u1',
      offererUid: 'u2',
      posterSide: 'sideA',
      terms: { kind: 'swap', posterMaterial: 'iron_ore', posterQtyPerDay: 1, otherMaterial: 'coal', otherQtyPerDay: 1, days: 3, feePerDayLeft: 20 },
      signedRound: 2,
      daysLeft: 3,
      dueDay: null,
      status: 'active',
      endReason: null,
      pendingRateChange: null,
    });
    state.currentEvent = { cardId: 'open_contracts', target: null, startsRound: 2, endsRound: 4 };
    expect(applyGameAction(state, 'u1', { type: 'cancelContract', contractId: 'c_open' }).ok).toBe(true);
    expect(p1.cash).toBe(p1Cash + endStipend);
  });
});
