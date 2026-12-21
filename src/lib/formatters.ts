import {
  EVENT_BY_ID,
  MACHINE_BY_ID,
  MATERIAL_META,
  formatMaterialList,
  type ActiveEvent,
  type ContractTerms,
  type MachineCard,
  type OrderCard,
  type PosterSide,
} from '@/engine';
import type { ArtKind } from '@/components/CardArt';

export function getMachineArt(card: MachineCard): ArtKind {
  if (card.type === 'mine') return 'mine';
  if (card.outputs.cable) return 'cable';
  if (card.outputs.alloy) return 'alloy';
  if (card.outputs.motor_parts && !card.outputs.steel && !card.outputs.bronze) return 'motor';
  if (card.outputs.bronze && !card.outputs.steel) return 'foundry';
  if (card.outputs.aluminum && !card.outputs.steel) return 'smelter';
  return 'furnace';
}

export function getEventArt(eventId: ActiveEvent['cardId']): ArtKind {
  if (eventId === 'power_cut' || eventId === 'cheap_power') return 'event_power';
  if (eventId === 'mine_strike' || eventId === 'rich_vein') return 'event_mine';
  if (eventId === 'vendor_closed' || eventId === 'vendor_sale' || eventId === 'surplus_sale') {
    return 'event_vendor';
  }
  if (eventId === 'open_contracts' || eventId === 'builders_week') return 'event_contract';
  return 'event_orders';
}

export function getOrderArt(order: OrderCard): ArtKind {
  return order.pile === 'big' ? 'order_big' : 'order';
}

export function formatOrderNeeds(order: OrderCard): string {
  return formatMaterialList(order.needs);
}

export function formatEventEffect(ev: ActiveEvent): string {
  const def = EVENT_BY_ID[ev.cardId];
  if (!ev.target) return def.effect;
  return def.effect.replace(
    /the target ore|the boom product/g,
    MATERIAL_META[ev.target].name.toLowerCase()
  );
}

export function formatContractTerms(
  terms: ContractTerms,
  posterSide: PosterSide,
  perspective: 'poster' | 'viewer' | 'role',
  roleLabel?: string
): { topLine: string; name: string; rule: string; art: ArtKind } {
  const isPoster = perspective === 'poster';
  if (terms.kind === 'supply') {
    const mat = MATERIAL_META[terms.material].name.toLowerCase();
    const verb =
      perspective === 'role'
        ? roleLabel === 'Seller'
          ? 'Selling'
          : 'Buying'
        : isPoster
        ? posterSide === 'seller'
          ? 'Selling'
          : 'Buying'
        : posterSide === 'seller'
        ? 'Offer to buy'
        : 'Offer to sell';
    return {
      topLine: 'Contract · Supply',
      name: 'Supply',
      rule: `${verb} ${terms.qtyPerDay} ${mat}/day, $${terms.pricePerDay}/day, fee $${terms.feePerDayLeft}`,
      art: 'supply',
    };
  }
  if (terms.kind === 'swap') {
    const pm = MATERIAL_META[terms.posterMaterial].name.toLowerCase();
    const om = MATERIAL_META[terms.otherMaterial].name.toLowerCase();
    return {
      topLine: 'Contract · Swap',
      name: 'Swap',
      rule: `${terms.posterQtyPerDay} ${pm} ↔ ${terms.otherQtyPerDay} ${om}/day, fee $${terms.feePerDayLeft}`,
      art: 'swap',
    };
  }
  if (terms.kind === 'loan') {
    const verb =
      perspective === 'role'
        ? roleLabel === 'Lender'
          ? 'Lend'
          : 'Borrow'
        : isPoster
        ? posterSide === 'lender'
          ? 'Lending'
          : 'Borrowing'
        : posterSide === 'lender'
        ? 'Borrow'
        : 'Lend';
    return {
      topLine: 'Contract · Loan',
      name: 'Loan',
      rule: `${verb} $${terms.principal}, repay $${terms.repayment}, late $${terms.lateFeePerDay}/d`,
      art: 'loan',
    };
  }
  // iou
  const upfront =
    terms.upfrontKind === 'cash'
      ? `$${terms.upfrontCash}`
      : `${terms.upfrontQty} ${MATERIAL_META[terms.upfrontMaterial!].name.toLowerCase()}`;
  const owed = `${terms.owedQty} ${MATERIAL_META[terms.owedMaterial].name.toLowerCase()}`;
  return {
    topLine: 'Contract · IOU',
    name: 'IOU',
    rule: `Now ${upfront} → ${owed} in ${terms.dueDays}d, late $${terms.lateFeePerDay}/d`,
    art: 'iou',
  };
}

export function machineName(cardId: number): string {
  return MACHINE_BY_ID[cardId]?.name ?? `Machine #${cardId}`;
}
