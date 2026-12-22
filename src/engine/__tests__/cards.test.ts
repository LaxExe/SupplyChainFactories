import { describe, expect, it } from 'vitest';
import {
  EVENT_CARDS,
  MACHINE_CARDS,
  MATERIAL_META,
  ORDER_CARDS,
  UPGRADE_CARDS,
  computeOrderPay,
} from '@/engine';

describe('Card decks match spec §12', () => {
  it('has exactly 64 orders with valid point and pay formulas', () => {
    expect(ORDER_CARDS).toHaveLength(64);
    expect(ORDER_CARDS.filter((c) => c.pile === 'starter')).toHaveLength(4);
    expect(ORDER_CARDS.filter((c) => c.pile === 'small')).toHaveLength(28);
    expect(ORDER_CARDS.filter((c) => c.pile === 'big')).toHaveLength(32);

    const ids = new Set(ORDER_CARDS.map((c) => c.id));
    expect(ids.size).toBe(64);

    for (const order of ORDER_CARDS) {
      let products = 0;
      let advanced = 0;
      for (const [mat, qty] of Object.entries(order.needs)) {
        const tier = MATERIAL_META[mat as keyof typeof MATERIAL_META].tier;
        expect(tier).not.toBe('raw');
        if (tier === 'product') products += qty ?? 0;
        if (tier === 'advanced') advanced += qty ?? 0;
      }
      const computedPoints = (products + 2 * advanced) / 2;
      expect(order.points, `order #${order.id} ${order.name}`).toBe(computedPoints);
      expect(order.pays, `order #${order.id} ${order.name}`).toBe(computeOrderPay(order.points));
    }
  });

  it('spot-checks key orders from PDF screenshots', () => {
    const drawbridge = ORDER_CARDS.find((c) => c.id === 37)!;
    expect(drawbridge.name).toBe('Drawbridge');
    expect(drawbridge.needs).toEqual({ steel: 4, bronze: 2, cable: 1 });
    expect(drawbridge.points).toBe(4);
    expect(drawbridge.pays).toBe(190);

    const rocket = ORDER_CARDS.find((c) => c.id === 64)!;
    expect(rocket.name).toBe('Rocket launch pad');
    expect(rocket.needs).toEqual({ aluminum: 3, motor_parts: 5, alloy: 2 });
    expect(rocket.points).toBe(6);
    expect(rocket.pays).toBe(290);
  });

  it('has exactly 48 machines including 16 mines (8 at +2/day and 8 at +1/day)', () => {
    expect(MACHINE_CARDS).toHaveLength(48);
    const mines = MACHINE_CARDS.filter((m) => m.type === 'mine');
    expect(mines).toHaveLength(16);
    expect(mines.filter((m) => m.mineOutput?.amount === 2)).toHaveLength(8);
    expect(mines.filter((m) => m.mineOutput?.amount === 1)).toHaveLength(8);
    expect(MACHINE_CARDS.filter((m) => m.type === 'basic')).toHaveLength(4);
    expect(MACHINE_CARDS.filter((m) => m.pass === 2)).toHaveLength(8);
  });

  it('has exactly 24 upgrade cards with exact copy counts', () => {
    expect(UPGRADE_CARDS).toHaveLength(24);
    const counts: Record<string, number> = {};
    for (const u of UPGRADE_CARDS) {
      counts[u.upgradeType] = (counts[u.upgradeType] ?? 0) + 1;
    }
    expect(counts).toEqual({
      overdrive: 5,
      lean_design: 4,
      premium_finish: 3,
      retool_frame: 3,
      expansion: 2,
      deep_shafts: 1,
      trade_office: 1,
      broker: 1,
      vendor_account: 1,
      sales_office: 1,
      purchasing_office: 1,
      private_client: 1,
    });
  });

  it('has exactly 12 event cards with correct rounds', () => {
    expect(EVENT_CARDS).toHaveLength(12);
    const byId = Object.fromEntries(EVENT_CARDS.map((e) => [e.id, e]));
    expect(byId.mine_strike.rounds).toBe(3);
    expect(byId.mine_strike.targetKind).toBe('raw');
    expect(byId.rich_vein.rounds).toBe(3);
    expect(byId.product_boom.rounds).toBe(5);
    expect(byId.product_boom.targetKind).toBe('product');
    expect(byId.big_projects.rounds).toBe(5);
    expect(byId.builders_week.rounds).toBe(4);
    expect(byId.surplus_sale.rounds).toBe(4);
  });
});
