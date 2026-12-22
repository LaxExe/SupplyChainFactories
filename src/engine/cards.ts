import type {
  BasicMachineCardId,
  CompanyDef,
  CompanyId,
  EventCard,
  EventType,
  FactoryUpgradeType,
  MachineCard,
  MachineUpgradeType,
  OrderCard,
  UpgradeCard,
  UpgradeType,
} from './types';
import { formatMaterialList } from './constants';

export const COMPANIES: Record<CompanyId, CompanyDef> = {
  steelworks: {
    id: 'steelworks',
    name: 'Steelworks',
    mines: ['iron_ore', 'coal'],
    startingMachineCardId: 1,
    startingProduct: 'steel',
    starterOrderId: 1,
  },
  aluminum_works: {
    id: 'aluminum_works',
    name: 'Aluminum works',
    mines: ['bauxite', 'coal'],
    startingMachineCardId: 2,
    startingProduct: 'aluminum',
    starterOrderId: 2,
  },
  bronze_works: {
    id: 'bronze_works',
    name: 'Bronze works',
    mines: ['bauxite', 'copper_ore'],
    startingMachineCardId: 3,
    startingProduct: 'bronze',
    starterOrderId: 3,
  },
  motor_works: {
    id: 'motor_works',
    name: 'Motor works',
    mines: ['copper_ore', 'iron_ore'],
    startingMachineCardId: 4,
    startingProduct: 'motor_parts',
    starterOrderId: 4,
  },
};

export const COMPANY_IDS: CompanyId[] = [
  'steelworks',
  'aluminum_works',
  'bronze_works',
  'motor_works',
];

export const BASIC_MACHINE_IDS: BasicMachineCardId[] = [1, 2, 3, 4];

// All 64 order cards (Spec §12.1 — verified against PDF screenshots)
export const ORDER_CARDS: OrderCard[] = [
  // Starter (1-4)
  { id: 1, name: 'Steel beams', pile: 'starter', needs: { steel: 4 }, points: 2, pays: 95 },
  { id: 2, name: 'Window frames', pile: 'starter', needs: { aluminum: 4 }, points: 2, pays: 95 },
  { id: 3, name: 'Bearing set', pile: 'starter', needs: { bronze: 4 }, points: 2, pays: 95 },
  { id: 4, name: 'Pump motors', pile: 'starter', needs: { motor_parts: 4 }, points: 2, pays: 95 },
  // Small (5-32)
  { id: 5, name: 'Fence sensors', pile: 'small', needs: { steel: 2, cable: 1 }, points: 2, pays: 95 },
  { id: 6, name: 'Drone shells', pile: 'small', needs: { aluminum: 2, alloy: 1 }, points: 2, pays: 95 },
  { id: 7, name: 'Valve kit', pile: 'small', needs: { bronze: 2, alloy: 1 }, points: 2, pays: 95 },
  { id: 8, name: 'Power tools', pile: 'small', needs: { motor_parts: 2, cable: 1 }, points: 2, pays: 95 },
  { id: 9, name: 'Drill bits', pile: 'small', needs: { steel: 2, alloy: 1 }, points: 2, pays: 95 },
  { id: 10, name: 'Light poles', pile: 'small', needs: { aluminum: 2, cable: 1 }, points: 2, pays: 95 },
  { id: 11, name: 'Switchboard', pile: 'small', needs: { bronze: 2, cable: 1 }, points: 2, pays: 95 },
  { id: 12, name: 'Racing engine', pile: 'small', needs: { motor_parts: 2, alloy: 1 }, points: 2, pays: 95 },
  { id: 13, name: 'Truck frame', pile: 'small', needs: { steel: 4, aluminum: 2 }, points: 3, pays: 145 },
  { id: 14, name: 'Trailer body', pile: 'small', needs: { steel: 2, aluminum: 4 }, points: 3, pays: 145 },
  { id: 15, name: 'Boat propeller', pile: 'small', needs: { bronze: 4, motor_parts: 2 }, points: 3, pays: 145 },
  { id: 16, name: 'Water pump', pile: 'small', needs: { bronze: 2, motor_parts: 4 }, points: 3, pays: 145 },
  { id: 17, name: 'Armor plate', pile: 'small', needs: { steel: 2, alloy: 2 }, points: 3, pays: 145 },
  { id: 18, name: 'Solar mounts', pile: 'small', needs: { aluminum: 2, cable: 2 }, points: 3, pays: 145 },
  { id: 19, name: 'Ship wiring', pile: 'small', needs: { bronze: 2, cable: 2 }, points: 3, pays: 145 },
  { id: 20, name: 'Turbine rotor', pile: 'small', needs: { motor_parts: 2, alloy: 2 }, points: 3, pays: 145 },
  { id: 21, name: 'Gate hardware', pile: 'small', needs: { steel: 4, bronze: 2 }, points: 3, pays: 145 },
  { id: 22, name: 'Bell tower', pile: 'small', needs: { steel: 2, bronze: 4 }, points: 3, pays: 145 },
  { id: 23, name: 'Ventilation fans', pile: 'small', needs: { aluminum: 4, motor_parts: 2 }, points: 3, pays: 145 },
  { id: 24, name: 'Electric scooters', pile: 'small', needs: { aluminum: 2, motor_parts: 4 }, points: 3, pays: 145 },
  { id: 25, name: 'Radio mast', pile: 'small', needs: { steel: 2, cable: 1, alloy: 1 }, points: 3, pays: 145 },
  { id: 26, name: 'Weather balloon rig', pile: 'small', needs: { aluminum: 2, cable: 1, alloy: 1 }, points: 3, pays: 145 },
  { id: 27, name: 'Diving gear', pile: 'small', needs: { bronze: 2, cable: 1, alloy: 1 }, points: 3, pays: 145 },
  { id: 28, name: 'Robot arm', pile: 'small', needs: { motor_parts: 2, cable: 1, alloy: 1 }, points: 3, pays: 145 },
  { id: 29, name: 'Museum dome', pile: 'small', needs: { steel: 2, aluminum: 2, bronze: 2 }, points: 3, pays: 145 },
  { id: 30, name: 'Conveyor belt', pile: 'small', needs: { steel: 2, aluminum: 2, motor_parts: 2 }, points: 3, pays: 145 },
  { id: 31, name: 'Harbor winch', pile: 'small', needs: { steel: 2, bronze: 2, motor_parts: 2 }, points: 3, pays: 145 },
  { id: 32, name: 'Seaplane floats', pile: 'small', needs: { aluminum: 2, bronze: 2, motor_parts: 2 }, points: 3, pays: 145 },
  // Big (33-64)
  { id: 33, name: 'Freight lift', pile: 'big', needs: { steel: 4, bronze: 2, motor_parts: 2 }, points: 4, pays: 190 },
  { id: 34, name: 'Concert hall roof', pile: 'big', needs: { steel: 2, aluminum: 2, bronze: 4 }, points: 4, pays: 190 },
  { id: 35, name: 'Delivery vans', pile: 'big', needs: { steel: 2, aluminum: 2, motor_parts: 4 }, points: 4, pays: 190 },
  { id: 36, name: 'Patrol boat', pile: 'big', needs: { aluminum: 4, bronze: 2, motor_parts: 2 }, points: 4, pays: 190 },
  { id: 37, name: 'Drawbridge', pile: 'big', needs: { steel: 4, bronze: 2, cable: 1 }, points: 4, pays: 190 },
  { id: 38, name: 'Deep-sea anchor', pile: 'big', needs: { steel: 2, bronze: 4, alloy: 1 }, points: 4, pays: 190 },
  { id: 39, name: 'Glider fleet', pile: 'big', needs: { aluminum: 4, motor_parts: 2, alloy: 1 }, points: 4, pays: 190 },
  { id: 40, name: 'Tram cars', pile: 'big', needs: { aluminum: 2, motor_parts: 4, cable: 1 }, points: 4, pays: 190 },
  { id: 41, name: 'Lighthouse', pile: 'big', needs: { steel: 3, aluminum: 2, bronze: 3 }, points: 4, pays: 190 },
  { id: 42, name: 'Mining drill', pile: 'big', needs: { steel: 3, bronze: 3, motor_parts: 2 }, points: 4, pays: 190 },
  { id: 43, name: 'Farm tractors', pile: 'big', needs: { steel: 2, aluminum: 3, motor_parts: 3 }, points: 4, pays: 190 },
  { id: 44, name: 'Ferry engines', pile: 'big', needs: { aluminum: 3, bronze: 2, motor_parts: 3 }, points: 4, pays: 190 },
  { id: 45, name: 'Cable car', pile: 'big', needs: { steel: 2, cable: 2, alloy: 1 }, points: 4, pays: 190 },
  { id: 46, name: 'Satellite frame', pile: 'big', needs: { aluminum: 2, cable: 1, alloy: 2 }, points: 4, pays: 190 },
  { id: 47, name: 'Research submarine', pile: 'big', needs: { bronze: 2, cable: 1, alloy: 2 }, points: 4, pays: 190 },
  { id: 48, name: 'Wind turbine', pile: 'big', needs: { motor_parts: 2, cable: 2, alloy: 1 }, points: 4, pays: 190 },
  { id: 49, name: 'Construction crane', pile: 'big', needs: { steel: 6, aluminum: 2, motor_parts: 2 }, points: 5, pays: 240 },
  { id: 50, name: 'Airport hangar', pile: 'big', needs: { steel: 2, aluminum: 6, bronze: 2 }, points: 5, pays: 240 },
  { id: 51, name: 'Assembly robots', pile: 'big', needs: { steel: 2, bronze: 2, motor_parts: 6 }, points: 5, pays: 240 },
  { id: 52, name: 'Desalination plant', pile: 'big', needs: { aluminum: 2, bronze: 6, motor_parts: 2 }, points: 5, pays: 240 },
  { id: 53, name: 'Bank vault', pile: 'big', needs: { steel: 6, alloy: 2 }, points: 5, pays: 240 },
  { id: 54, name: 'Transmission towers', pile: 'big', needs: { aluminum: 6, cable: 2 }, points: 5, pays: 240 },
  { id: 55, name: 'Tidal generator', pile: 'big', needs: { bronze: 6, cable: 2 }, points: 5, pays: 240 },
  { id: 56, name: 'Jet engines', pile: 'big', needs: { motor_parts: 6, alloy: 2 }, points: 5, pays: 240 },
  { id: 57, name: 'Sports stadium', pile: 'big', needs: { steel: 5, aluminum: 4, bronze: 3 }, points: 6, pays: 290 },
  { id: 58, name: 'Bullet train', pile: 'big', needs: { steel: 4, aluminum: 5, motor_parts: 3 }, points: 6, pays: 290 },
  { id: 59, name: 'Icebreaker ship', pile: 'big', needs: { steel: 3, bronze: 5, motor_parts: 4 }, points: 6, pays: 290 },
  { id: 60, name: 'Hydro dam turbines', pile: 'big', needs: { aluminum: 3, bronze: 4, motor_parts: 5 }, points: 6, pays: 290 },
  { id: 61, name: 'Oil platform', pile: 'big', needs: { steel: 5, bronze: 3, alloy: 2 }, points: 6, pays: 290 },
  { id: 62, name: 'Suspension bridge', pile: 'big', needs: { steel: 3, bronze: 5, cable: 2 }, points: 6, pays: 290 },
  { id: 63, name: 'Space telescope', pile: 'big', needs: { aluminum: 5, motor_parts: 3, cable: 2 }, points: 6, pays: 290 },
  { id: 64, name: 'Rocket launch pad', pile: 'big', needs: { aluminum: 3, motor_parts: 5, alloy: 2 }, points: 6, pays: 290 },
];

export const ORDER_BY_ID: Record<number, OrderCard> = Object.fromEntries(
  ORDER_CARDS.map((c) => [c.id, c])
);

// All 48 machine deck cards (Spec §12.2 + 8 small +1 mine cards)
export const MACHINE_CARDS: MachineCard[] = [
  // Basic (1-4)
  { id: 1, name: 'Furnace', type: 'basic', pass: 1, inputs: { iron_ore: 1, coal: 1 }, outputs: { steel: 1 } },
  { id: 2, name: 'Smelter', type: 'basic', pass: 1, inputs: { bauxite: 1, coal: 1 }, outputs: { aluminum: 1 } },
  { id: 3, name: 'Foundry', type: 'basic', pass: 1, inputs: { bauxite: 1, copper_ore: 1 }, outputs: { bronze: 1 } },
  { id: 4, name: 'Motor shop', type: 'basic', pass: 1, inputs: { iron_ore: 1, copper_ore: 1 }, outputs: { motor_parts: 1 } },
  // Single ore (5-12)
  { id: 5, name: 'Coal furnace', type: 'single_ore', pass: 1, inputs: { coal: 3 }, outputs: { steel: 1 } },
  { id: 6, name: 'Iron furnace', type: 'single_ore', pass: 1, inputs: { iron_ore: 3 }, outputs: { steel: 1 } },
  { id: 7, name: 'Coal smelter', type: 'single_ore', pass: 1, inputs: { coal: 3 }, outputs: { aluminum: 1 } },
  { id: 8, name: 'Bauxite smelter', type: 'single_ore', pass: 1, inputs: { bauxite: 3 }, outputs: { aluminum: 1 } },
  { id: 9, name: 'Copper foundry', type: 'single_ore', pass: 1, inputs: { copper_ore: 3 }, outputs: { bronze: 1 } },
  { id: 10, name: 'Bauxite foundry', type: 'single_ore', pass: 1, inputs: { bauxite: 3 }, outputs: { bronze: 1 } },
  { id: 11, name: 'Copper motor press', type: 'single_ore', pass: 1, inputs: { copper_ore: 3 }, outputs: { motor_parts: 1 } },
  { id: 12, name: 'Iron motor press', type: 'single_ore', pass: 1, inputs: { iron_ore: 3 }, outputs: { motor_parts: 1 } },
  // Big (13-16)
  { id: 13, name: 'Big furnace', type: 'big', pass: 1, inputs: { iron_ore: 2, coal: 2 }, outputs: { steel: 2 } },
  { id: 14, name: 'Big smelter', type: 'big', pass: 1, inputs: { bauxite: 2, coal: 2 }, outputs: { aluminum: 2 } },
  { id: 15, name: 'Big foundry', type: 'big', pass: 1, inputs: { bauxite: 2, copper_ore: 2 }, outputs: { bronze: 2 } },
  { id: 16, name: 'Big motor shop', type: 'big', pass: 1, inputs: { iron_ore: 2, copper_ore: 2 }, outputs: { motor_parts: 2 } },
  // Upgrade (17-20)
  { id: 17, name: 'Wire drawer', type: 'upgrade', pass: 2, inputs: { steel: 1, copper_ore: 2 }, outputs: { cable: 1 } },
  { id: 18, name: 'Motor winder', type: 'upgrade', pass: 2, inputs: { motor_parts: 1, coal: 2 }, outputs: { cable: 1 } },
  { id: 19, name: 'Foil roller', type: 'upgrade', pass: 2, inputs: { aluminum: 1, copper_ore: 2 }, outputs: { alloy: 1 } },
  { id: 20, name: 'Bronze alloyer', type: 'upgrade', pass: 2, inputs: { bronze: 1, coal: 2 }, outputs: { alloy: 1 } },
  // Bulk (21-24)
  { id: 21, name: 'Steel cable mill', type: 'bulk', pass: 2, inputs: { steel: 3 }, outputs: { cable: 2 } },
  { id: 22, name: 'Motor cable mill', type: 'bulk', pass: 2, inputs: { motor_parts: 3 }, outputs: { cable: 2 } },
  { id: 23, name: 'Aluminum alloy mill', type: 'bulk', pass: 2, inputs: { aluminum: 3 }, outputs: { alloy: 2 } },
  { id: 24, name: 'Bronze alloy mill', type: 'bulk', pass: 2, inputs: { bronze: 3 }, outputs: { alloy: 2 } },
  // Two in one (25-28)
  { id: 25, name: 'Steel and motor works', type: 'two_in_one', pass: 1, inputs: { iron_ore: 2, coal: 1, copper_ore: 1 }, outputs: { steel: 1, motor_parts: 1 } },
  { id: 26, name: 'Twin furnace', type: 'two_in_one', pass: 1, inputs: { iron_ore: 1, bauxite: 1, coal: 2 }, outputs: { steel: 1, aluminum: 1 } },
  { id: 27, name: 'Twin foundry', type: 'two_in_one', pass: 1, inputs: { iron_ore: 1, bauxite: 1, copper_ore: 2 }, outputs: { motor_parts: 1, bronze: 1 } },
  { id: 28, name: 'Twin smelter', type: 'two_in_one', pass: 1, inputs: { bauxite: 2, coal: 1, copper_ore: 1 }, outputs: { aluminum: 1, bronze: 1 } },
  // From scratch (29-32)
  { id: 29, name: 'Cable line', type: 'from_scratch', pass: 1, inputs: { iron_ore: 2, coal: 1, copper_ore: 1 }, outputs: { cable: 1 } },
  { id: 30, name: 'Copper cable line', type: 'from_scratch', pass: 1, inputs: { iron_ore: 1, coal: 1, copper_ore: 2 }, outputs: { cable: 1 } },
  { id: 31, name: 'Alloy line', type: 'from_scratch', pass: 1, inputs: { bauxite: 2, coal: 1, copper_ore: 1 }, outputs: { alloy: 1 } },
  { id: 32, name: 'Copper alloy line', type: 'from_scratch', pass: 1, inputs: { bauxite: 1, coal: 1, copper_ore: 2 }, outputs: { alloy: 1 } },
  // Mines (33-40)
  { id: 33, name: 'Iron ore mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'iron_ore', amount: 2 } },
  { id: 34, name: 'Iron ore mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'iron_ore', amount: 2 } },
  { id: 35, name: 'Coal mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'coal', amount: 2 } },
  { id: 36, name: 'Coal mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'coal', amount: 2 } },
  { id: 37, name: 'Bauxite mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'bauxite', amount: 2 } },
  { id: 38, name: 'Bauxite mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'bauxite', amount: 2 } },
  { id: 39, name: 'Copper ore mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'copper_ore', amount: 2 } },
  { id: 40, name: 'Copper ore mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'copper_ore', amount: 2 } },
  // Small mines (41-48, +1/day each, no slot)
  { id: 41, name: 'Small iron ore mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'iron_ore', amount: 1 } },
  { id: 42, name: 'Small iron ore mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'iron_ore', amount: 1 } },
  { id: 43, name: 'Small coal mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'coal', amount: 1 } },
  { id: 44, name: 'Small coal mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'coal', amount: 1 } },
  { id: 45, name: 'Small bauxite mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'bauxite', amount: 1 } },
  { id: 46, name: 'Small bauxite mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'bauxite', amount: 1 } },
  { id: 47, name: 'Small copper ore mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'copper_ore', amount: 1 } },
  { id: 48, name: 'Small copper ore mine', type: 'mine', pass: null, inputs: {}, outputs: {}, mineOutput: { material: 'copper_ore', amount: 1 } },
];

export const MACHINE_BY_ID: Record<number, MachineCard> = Object.fromEntries(
  MACHINE_CARDS.map((c) => [c.id, c])
);

export const MACHINE_TYPE_LABELS: Record<MachineCard['type'], string> = {
  basic: 'Basic',
  single_ore: 'Single ore',
  big: 'Big',
  upgrade: 'Upgrader',
  bulk: 'Bulk',
  two_in_one: '2-in-1',
  from_scratch: 'From scratch',
  mine: 'Mine',
};

export function describeMachineRecipe(card: MachineCard): string {
  if (card.mineOutput) {
    return `+${card.mineOutput.amount} ${card.mineOutput.material.replace('_', ' ')} a day`;
  }
  return `${formatMaterialList(card.inputs)} → ${formatMaterialList(card.outputs)}`;
}

// Upgrade definitions (Spec §12.3 — 24 cards total)
interface UpgradeDef {
  upgradeType: UpgradeType;
  name: string;
  kind: 'machine' | 'factory';
  copies: number;
  effect: string;
}

export const UPGRADE_DEFS: Record<UpgradeType, UpgradeDef> = {
  overdrive: {
    upgradeType: 'overdrive',
    name: 'Overdrive',
    kind: 'machine',
    copies: 5,
    effect: 'The machine can be set to Three times a day',
  },
  lean_design: {
    upgradeType: 'lean_design',
    name: 'Lean design',
    kind: 'machine',
    copies: 4,
    effect: 'First run each day needs 1 fewer of a chosen 2+ input',
  },
  premium_finish: {
    upgradeType: 'premium_finish',
    name: 'Premium finish',
    kind: 'machine',
    copies: 3,
    effect: '+$10 per unit in orders of the goods this machine makes',
  },
  retool_frame: {
    upgradeType: 'retool_frame',
    name: 'Retool frame',
    kind: 'machine',
    copies: 3,
    effect: 'Basic machine: choose any of the 4 basic recipes each night',
  },
  expansion: {
    upgradeType: 'expansion',
    name: 'Expansion',
    kind: 'factory',
    copies: 2,
    effect: '+2 machine slots (10 total)',
  },
  deep_shafts: {
    upgradeType: 'deep_shafts',
    name: 'Deep shafts',
    kind: 'factory',
    copies: 1,
    effect: 'Choose one starting mine: +1 a day',
  },
  trade_office: {
    upgradeType: 'trade_office',
    name: 'Trade office',
    kind: 'factory',
    copies: 1,
    effect: '+1 signed contract; cancel fees halved, rounded up',
  },
  broker: {
    upgradeType: 'broker',
    name: 'Broker',
    kind: 'factory',
    copies: 1,
    effect: 'Offers on your posts arrive the same night',
  },
  vendor_account: {
    upgradeType: 'vendor_account',
    name: 'Vendor account',
    kind: 'factory',
    copies: 1,
    effect: 'Vendor sells you up to 6 raw a night at $12',
  },
  sales_office: {
    upgradeType: 'sales_office',
    name: 'Sales office',
    kind: 'factory',
    copies: 1,
    effect: 'Once a night, sell 1 raw or product at full value',
  },
  purchasing_office: {
    upgradeType: 'purchasing_office',
    name: 'Purchasing office',
    kind: 'factory',
    copies: 1,
    effect: 'Machine & upgrade cards cost $10 less (min $10)',
  },
  private_client: {
    upgradeType: 'private_client',
    name: 'Private client',
    kind: 'factory',
    copies: 1,
    effect: 'Draw 2 private orders, keep 1',
  },
};

const UPGRADE_ORDER: UpgradeType[] = [
  'overdrive',
  'lean_design',
  'premium_finish',
  'retool_frame',
  'expansion',
  'deep_shafts',
  'trade_office',
  'broker',
  'vendor_account',
  'sales_office',
  'purchasing_office',
  'private_client',
];

export const UPGRADE_CARDS: UpgradeCard[] = (() => {
  const list: UpgradeCard[] = [];
  let id = 1;
  for (const type of UPGRADE_ORDER) {
    const def = UPGRADE_DEFS[type];
    for (let i = 0; i < def.copies; i++) {
      list.push({
        id: id++,
        upgradeType: def.upgradeType,
        name: def.name,
        kind: def.kind,
        effect: def.effect,
        copies: def.copies,
      });
    }
  }
  return list;
})();

export const UPGRADE_BY_ID: Record<number, UpgradeCard> = Object.fromEntries(
  UPGRADE_CARDS.map((c) => [c.id, c])
);

export function isMachineUpgradeType(u: UpgradeType): u is MachineUpgradeType {
  return UPGRADE_DEFS[u].kind === 'machine';
}

export function isFactoryUpgradeType(u: UpgradeType): u is FactoryUpgradeType {
  return UPGRADE_DEFS[u].kind === 'factory';
}

// All 12 event cards (Spec §12.4)
export const EVENT_CARDS: EventCard[] = [
  {
    id: 'mine_strike',
    name: 'Mine strike',
    rounds: 3,
    targetKind: 'raw',
    effect: "Every player's daily output of the target ore is halved, rounded up",
  },
  {
    id: 'rich_vein',
    name: 'Rich vein',
    rounds: 3,
    targetKind: 'raw',
    effect: 'Every player with output of the target ore gets +2 a day',
  },
  {
    id: 'vendor_closed',
    name: 'Vendor closed',
    rounds: 3,
    targetKind: null,
    effect: "The vendor doesn't sell. It still buys",
  },
  {
    id: 'vendor_sale',
    name: 'Vendor sale',
    rounds: 4,
    targetKind: null,
    effect: 'The vendor sells raw materials at $10',
  },
  {
    id: 'power_cut',
    name: 'Power cut',
    rounds: 3,
    targetKind: null,
    effect: 'Every machine runs at most once a day',
  },
  {
    id: 'cheap_power',
    name: 'Cheap power',
    rounds: 4,
    targetKind: null,
    effect: 'Every machine not set to Off runs one extra time',
  },
  {
    id: 'product_boom',
    name: 'Product boom',
    rounds: 5,
    targetKind: 'product',
    effect: 'Orders pay +$20 per unit of the boom product',
  },
  {
    id: 'rush_orders',
    name: 'Rush orders',
    rounds: 3,
    targetKind: null,
    effect: 'Public orders score +1 point',
  },
  {
    id: 'big_projects',
    name: 'Big projects',
    rounds: 5,
    targetKind: null,
    effect: 'Every new public order comes from the big pile',
  },
  {
    id: 'open_contracts',
    name: 'Open contracts',
    rounds: 3,
    targetKind: null,
    effect: 'Supply and swap contracts can be cancelled for free',
  },
  {
    id: 'builders_week',
    name: "Builders' week",
    rounds: 4,
    targetKind: null,
    effect: 'Players may make 2 card picks a night, not the same card twice',
  },
  {
    id: 'surplus_sale',
    name: 'Surplus sale',
    rounds: 4,
    targetKind: null,
    effect: 'The vendor buys everything at full value',
  },
];

export const EVENT_BY_ID: Record<EventType, EventCard> = Object.fromEntries(
  EVENT_CARDS.map((c) => [c.id, c])
) as Record<EventType, EventCard>;
