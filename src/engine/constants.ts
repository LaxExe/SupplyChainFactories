import type {
  AdvancedMaterial,
  MaterialBag,
  MaterialId,
  MaterialTier,
  ProductMaterial,
  RawBag,
  RawMaterial,
} from './types';

export const GAME_CONSTANTS = {
  MIN_PLAYERS: 3,
  MAX_PLAYERS: 4,
  ROUNDS: 15,
  FIRST_EVENT_ROUND: 3,
  STARTING_CASH: 100,
  DAILY_STIPEND_OPTIONS: [20, 30, 40, 50, 60] as const,
  STARTING_MINE_OUTPUT: 3,
  STARTING_PRODUCT_QTY: 2,
  BASE_MACHINE_SLOTS: 8,
  EXPANSION_EXTRA_SLOTS: 2,
  MATERIAL_VALUES: {
    raw: 10,
    product: 40,
    advanced: 80,
  } as Record<MaterialTier, number>,
  ORDER_PAY_PER_POINT: 80,
  ORDER_PAY_MULTIPLIER: 0.6,
  ORDER_PAY_ROUND_TO: 5,
  PRIVATE_ORDER_POINT_PENALTY: 1,
  MACHINE_ROW_SIZE: 7,
  MACHINE_ROW_PRICES: [40, 50, 60, 70, 80, 90, 100] as const,
  UPGRADE_ROW_SIZE: 3,
  UPGRADE_ROW_PRICES: [40, 50, 60] as const,
  DEED_PRICES: [100, 130, 160, 190, 220] as const,
  MAX_DEEDS: 5,
  BASE_CARD_PICKS_PER_NIGHT: 1,
  BUILDERS_WEEK_CARD_PICKS: 2,
  VENDOR_RAW_PRICE: 15,
  VENDOR_ACCOUNT_RAW_PRICE: 12,
  VENDOR_SALE_RAW_PRICE: 10,
  VENDOR_RAW_LIMIT: 4,
  VENDOR_ACCOUNT_RAW_LIMIT: 6,
  VENDOR_BUY_RATIO: 0.5,
  BASE_SIGNED_CONTRACT_LIMIT: 3,
  TRADE_OFFICE_EXTRA_CONTRACTS: 1,
  MAX_OPEN_POSTS: 3,
  MAX_OPEN_OFFERS: 5,
  MIN_CONTRACT_UNITS: 1,
  MAX_CONTRACT_UNITS: 10,
  MIN_CONTRACT_CASH: 0,
  MAX_CONTRACT_CASH: 500,
  MIN_CONTRACT_DAYS: 1,
  MAX_CONTRACT_DAYS: 5,
  MIN_CONTRACT_FEE: 0,
  MAX_CONTRACT_FEE: 20,
  CRATE_EXTRA_MACHINE_CASH: 80,
  CRATE_EXTRA_MINE_OUTPUT: 1,
  MINE_CARD_OUTPUT: 2,
  PURCHASING_OFFICE_DISCOUNT: 10,
  MIN_CARD_PRICE: 10,
  PRODUCT_BOOM_BONUS: 20,
  PREMIUM_FINISH_BONUS: 10,
} as const;

export function computeOrderPay(points: number): number {
  const raw = points * GAME_CONSTANTS.ORDER_PAY_PER_POINT * GAME_CONSTANTS.ORDER_PAY_MULTIPLIER;
  return Math.round(raw / GAME_CONSTANTS.ORDER_PAY_ROUND_TO) * GAME_CONSTANTS.ORDER_PAY_ROUND_TO;
}

export const RAW_MATERIALS: RawMaterial[] = [
  'iron_ore',
  'coal',
  'bauxite',
  'copper_ore',
];

export const PRODUCT_MATERIALS: ProductMaterial[] = [
  'steel',
  'aluminum',
  'bronze',
  'motor_parts',
];

export const ADVANCED_MATERIALS: AdvancedMaterial[] = ['cable', 'alloy'];

export const ALL_MATERIALS: MaterialId[] = [
  ...RAW_MATERIALS,
  ...PRODUCT_MATERIALS,
  ...ADVANCED_MATERIALS,
];

export interface MaterialMeta {
  id: MaterialId;
  name: string;
  tier: MaterialTier;
  value: number;
  markShape: 'circle' | 'square' | 'diamond';
  color: string;
  colorName: string;
}

export const MATERIAL_META: Record<MaterialId, MaterialMeta> = {
  iron_ore: {
    id: 'iron_ore',
    name: 'Iron ore',
    tier: 'raw',
    value: 10,
    markShape: 'circle',
    color: '#7A7A7A',
    colorName: 'Grey',
  },
  coal: {
    id: 'coal',
    name: 'Coal',
    tier: 'raw',
    value: 10,
    markShape: 'circle',
    color: '#1A1A1A',
    colorName: 'Black',
  },
  bauxite: {
    id: 'bauxite',
    name: 'Bauxite',
    tier: 'raw',
    value: 10,
    markShape: 'circle',
    color: '#A54A2A',
    colorName: 'Rust',
  },
  copper_ore: {
    id: 'copper_ore',
    name: 'Copper ore',
    tier: 'raw',
    value: 10,
    markShape: 'circle',
    color: '#E07A22',
    colorName: 'Orange',
  },
  steel: {
    id: 'steel',
    name: 'Steel',
    tier: 'product',
    value: 40,
    markShape: 'square',
    color: '#2F6FB0',
    colorName: 'Blue',
  },
  aluminum: {
    id: 'aluminum',
    name: 'Aluminum',
    tier: 'product',
    value: 40,
    markShape: 'square',
    color: '#B8BEC4',
    colorName: 'Light grey',
  },
  bronze: {
    id: 'bronze',
    name: 'Bronze',
    tier: 'product',
    value: 40,
    markShape: 'square',
    color: '#9A8C38',
    colorName: 'Olive-gold',
  },
  motor_parts: {
    id: 'motor_parts',
    name: 'Motor parts',
    tier: 'product',
    value: 40,
    markShape: 'square',
    color: '#2F8A4E',
    colorName: 'Green',
  },
  cable: {
    id: 'cable',
    name: 'Cable',
    tier: 'advanced',
    value: 80,
    markShape: 'diamond',
    color: '#C83737',
    colorName: 'Red',
  },
  alloy: {
    id: 'alloy',
    name: 'Alloy',
    tier: 'advanced',
    value: 80,
    markShape: 'diamond',
    color: '#7B4FA3',
    colorName: 'Purple',
  },
};

export function emptyMaterialBag(): MaterialBag {
  return {
    iron_ore: 0,
    coal: 0,
    bauxite: 0,
    copper_ore: 0,
    steel: 0,
    aluminum: 0,
    bronze: 0,
    motor_parts: 0,
    cable: 0,
    alloy: 0,
  };
}

export function emptyRawBag(): RawBag {
  return {
    iron_ore: 0,
    coal: 0,
    bauxite: 0,
    copper_ore: 0,
  };
}

export function cloneMaterialBag(bag: MaterialBag): MaterialBag {
  return { ...bag };
}

export function isRawMaterial(id: string): id is RawMaterial {
  return (RAW_MATERIALS as string[]).includes(id);
}

export function isProductMaterial(id: string): id is ProductMaterial {
  return (PRODUCT_MATERIALS as string[]).includes(id);
}

export function isMaterialId(id: string): id is MaterialId {
  return (ALL_MATERIALS as string[]).includes(id);
}

export function formatMaterialList(bag: Partial<Record<MaterialId, number>>): string {
  const parts: string[] = [];
  for (const mat of ALL_MATERIALS) {
    const qty = bag[mat];
    if (qty && qty > 0) {
      parts.push(`${qty} ${MATERIAL_META[mat].name.toLowerCase()}`);
    }
  }
  return parts.join(' + ');
}
