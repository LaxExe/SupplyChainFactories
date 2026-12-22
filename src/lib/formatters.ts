import {
  EVENT_BY_ID,
  MACHINE_BY_ID,
  MATERIAL_META,
  formatMaterialList,
  type ActiveEvent,
  type MachineCard,
  type OrderCard,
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
  if (eventId === 'fast_talks' || eventId === 'builders_week') return 'event_contract';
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

export function machineName(cardId: number): string {
  return MACHINE_BY_ID[cardId]?.name ?? `Machine #${cardId}`;
}
