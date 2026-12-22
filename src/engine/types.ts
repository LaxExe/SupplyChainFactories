export type RawMaterial = 'iron_ore' | 'coal' | 'bauxite' | 'copper_ore';
export type ProductMaterial = 'steel' | 'aluminum' | 'bronze' | 'motor_parts';
export type AdvancedMaterial = 'cable' | 'alloy';
export type MaterialId = RawMaterial | ProductMaterial | AdvancedMaterial;
export type MaterialTier = 'raw' | 'product' | 'advanced';

export type MaterialBag = Record<MaterialId, number>;
export type RawBag = Record<RawMaterial, number>;
export type PartialMaterials = Partial<Record<MaterialId, number>>;

export type CompanyId =
  | 'steelworks'
  | 'aluminum_works'
  | 'bronze_works'
  | 'motor_works';

export type BasicMachineCardId = 1 | 2 | 3 | 4;

export type CrateType = 'extra_goods' | 'extra_machine' | 'extra_mine';

export interface CrateChoice {
  type: CrateType;
  machineCardId?: BasicMachineCardId;
  rawMaterial?: RawMaterial;
}

export type OrderPile = 'starter' | 'small' | 'big';

export interface OrderCard {
  id: number;
  name: string;
  pile: OrderPile;
  needs: PartialMaterials;
  points: number;
  pays: number;
}

export type MachineCardType =
  | 'basic'
  | 'single_ore'
  | 'big'
  | 'upgrade'
  | 'bulk'
  | 'two_in_one'
  | 'from_scratch'
  | 'mine';

export interface MachineCard {
  id: number;
  name: string;
  type: MachineCardType;
  pass: 1 | 2 | null;
  inputs: PartialMaterials;
  outputs: PartialMaterials;
  mineOutput?: { material: RawMaterial; amount: number };
}

export type MachineUpgradeType =
  | 'overdrive'
  | 'lean_design'
  | 'premium_finish'
  | 'retool_frame';

export type FactoryUpgradeType =
  | 'expansion'
  | 'deep_shafts'
  | 'trade_office'
  | 'broker'
  | 'vendor_account'
  | 'sales_office'
  | 'purchasing_office'
  | 'private_client';

export type UpgradeType = MachineUpgradeType | FactoryUpgradeType;

export interface UpgradeCard {
  id: number;
  upgradeType: UpgradeType;
  name: string;
  kind: 'machine' | 'factory';
  effect: string;
  copies: number;
}

export type EventType =
  | 'mine_strike'
  | 'rich_vein'
  | 'vendor_closed'
  | 'vendor_sale'
  | 'power_cut'
  | 'cheap_power'
  | 'product_boom'
  | 'rush_orders'
  | 'big_projects'
  | 'open_contracts'
  | 'builders_week'
  | 'surplus_sale';

export interface EventCard {
  id: EventType;
  name: string;
  rounds: number;
  targetKind: 'raw' | 'product' | null;
  effect: string;
}

export interface ActiveEvent {
  cardId: EventType;
  target: MaterialId | null;
  startsRound: number;
  endsRound: number;
}

export type RunSetting = 'off' | 'once' | 'twice' | 'three';

export interface OwnedMachine {
  instanceId: string;
  cardId: number;
  isStarter: boolean;
  slot: number;
  runSetting: RunSetting;
  attachedUpgrade: MachineUpgradeType | null;
  leanInput: MaterialId | null;
  retoolRecipe: BasicMachineCardId | null;
}

export interface CompanyDef {
  id: CompanyId;
  name: string;
  mines: [RawMaterial, RawMaterial];
  startingMachineCardId: BasicMachineCardId;
  startingProduct: ProductMaterial;
  starterOrderId: number;
}

export type ContractType = 'supply' | 'swap' | 'loan' | 'iou';

export type SupplyTerms = {
  kind: 'supply';
  material: MaterialId;
  qtyPerDay: number;
  pricePerDay: number;
  days: number;
  feePerDayLeft: number;
};

export type SwapTerms = {
  kind: 'swap';
  posterMaterial: MaterialId;
  posterQtyPerDay: number;
  otherMaterial: MaterialId;
  otherQtyPerDay: number;
  days: number;
  feePerDayLeft: number;
};

export type LoanTerms = {
  kind: 'loan';
  principal: number;
  repayment: number;
  dueDays: number;
  lateFeePerDay: number;
};

export type IouTerms = {
  kind: 'iou';
  upfrontKind: 'cash' | 'goods';
  upfrontCash: number;
  upfrontMaterial: MaterialId | null;
  upfrontQty: number;
  owedMaterial: MaterialId;
  owedQty: number;
  dueDays: number;
  lateFeePerDay: number;
};

export type ContractTerms = SupplyTerms | SwapTerms | LoanTerms | IouTerms;

/**
 * Side from the poster's perspective:
 * - supply: 'seller' | 'buyer'
 * - swap: 'sideA' | 'sideB' (poster is always sideA, giving posterMaterial)
 * - loan: 'lender' | 'borrower'
 * - iou: 'giver' (pays upfront, receives owed goods) | 'debtor' (receives upfront, owes goods)
 */
export type PosterSide =
  | 'seller'
  | 'buyer'
  | 'sideA'
  | 'lender'
  | 'borrower'
  | 'giver'
  | 'debtor';

export interface ContractPost {
  id: string;
  posterUid: string;
  posterSide: PosterSide;
  terms: ContractTerms;
  roundPosted: number;
  expiresRound: number;
  status: 'open' | 'closed' | 'expired';
  declinedBy: string[];
  acceptedOfferId: string | null;
}

export interface ContractOffer {
  id: string;
  postId: string;
  offererUid: string;
  terms: ContractTerms;
  roundSent: number;
  visibleAtRound: number;
  status: 'pending' | 'withdrawn' | 'accepted' | 'rejected' | 'expired' | 'void';
}

export interface PendingRateChange {
  proposedByUid: string;
  roundProposed: number;
  visibleAtRound: number;
  pricePerDay?: number;
  days?: number;
  feePerDayLeft?: number;
}

export interface SignedContract {
  id: string;
  signOrder: number;
  type: ContractType;
  posterUid: string;
  offererUid: string;
  posterSide: PosterSide;
  terms: ContractTerms;
  signedRound: number;
  daysLeft: number; // supply/swap deliveries still to come
  dueDay: number | null; // loan/iou due day (m + d - 1)
  status: 'active' | 'settled' | 'cancelled' | 'ended';
  endReason: string | null;
  pendingRateChange: PendingRateChange | null;
}

export type OrderPick =
  | { kind: 'public'; slotIndex: 0 | 1 | 2 }
  | { kind: 'private' };

export type CardPick =
  | { kind: 'machine'; position: number }
  | { kind: 'upgrade'; position: number }
  | { kind: 'deed' };

export interface PublicOrderSlot {
  slot: 'A' | 'B' | 'C';
  cardId: number | null;
  appearedRound: number;
}

export interface CardRowSlot {
  cardId: number;
  price: number;
}

export interface DeliveryItem {
  kind: 'machine' | 'upgrade';
  cardId: number;
}

export interface DayReport {
  round: number;
  minesAdded: PartialMaterials;
  machineRuns: Array<{
    instanceId: string;
    name: string;
    runs: number;
    inputsUsed: PartialMaterials;
    outputsAdded: PartialMaterials;
  }>;
  contractEvents: string[];
  deliveredItems: string[];
  stipendAdded?: number;
}

export interface RevealContender {
  uid: string;
  displayName: string;
  pointsAtStart: number;
  won: boolean;
  note: string;
}

export interface RevealEventItem {
  id: string;
  kind: 'contract' | 'public_order' | 'private_order' | 'machine' | 'upgrade' | 'deed';
  title: string;
  cardId?: number;
  summary: string;
  contenders: RevealContender[];
  coinFlipUsed: boolean;
}

export interface RoundRevealSummary {
  round: number;
  items: RevealEventItem[];
  newPublicOrders: PublicOrderSlot[];
  newMachineRow: CardRowSlot[];
  newUpgradeRow: CardRowSlot[];
}

export interface PlayerStanding {
  uid: string;
  displayName: string;
  company: CompanyId | null;
  points: number;
  cash: number;
  debtSettled: number;
  rank: number;
}

export interface PlayerState {
  uid: string;
  displayName: string;
  isBot?: boolean;
  connected: boolean;
  removed: boolean;
  theme: 'light' | 'dark';

  company: CompanyId | null;
  crateChoice: CrateChoice | null;
  crateRevealed: boolean;

  cash: number;
  cashAtNightStart: number;
  points: number;
  deedsBought: number;

  stock: MaterialBag;
  mines: RawBag;
  machines: OwnedMachine[];
  unattachedUpgrades: MachineUpgradeType[];
  factoryUpgrades: FactoryUpgradeType[];
  pendingDeepShaftsChoice: boolean;

  privateOrderId: number | null;
  privateOrderCandidates: number[];
  lastOrderFilled: { cardId: number; name: string; round: number; isPrivate: boolean } | null;

  vendorBuysTonight: number;
  salesOfficeUsedTonight: boolean;

  tonightOrderPick: OrderPick | null;
  tonightCardPicks: CardPick[];
  finalized: boolean;

  deliveryQueue: DeliveryItem[];
  lastDayReport: DayReport | null;
}

export type GameStatus = 'lobby' | 'crate' | 'playing' | 'finished';
export type GamePhase = 'lobby' | 'crate' | 'night' | 'reveal' | 'day' | 'finished';

export interface CanonicalGameState {
  roomId: string;
  roomCode: string;
  hostUid: string;
  seed: number;
  rngState: number;
  nextId: number;
  nextSignOrder: number;

  status: GameStatus;
  round: number;
  phase: GamePhase;

  playerIds: string[];
  players: Record<string, PlayerState>;

  smallOrderDeck: number[];
  bigOrderDeck: number[];
  smallOrderDiscard: number[];
  bigOrderDiscard: number[];
  publicOrders: [PublicOrderSlot, PublicOrderSlot, PublicOrderSlot];

  machineDeck: number[];
  machineDiscard: number[];
  machineRow: CardRowSlot[];

  upgradeDeck: number[];
  upgradeDiscard: number[];
  upgradeRow: CardRowSlot[];

  eventDeck: EventType[];
  pastEvents?: ActiveEvent[];
  currentEvent: ActiveEvent | null;
  upcomingEvents: ActiveEvent[];

  posts: ContractPost[];
  offers: ContractOffer[];
  contracts: SignedContract[];

  lastReveal: RoundRevealSummary | null;
  standings: PlayerStanding[] | null;

  actionLog: Array<{ round: number; phase: GamePhase; uid: string; action: GameAction }>;
  createdAt: number;
  updatedAt: number;
}

export type GameAction =
  | { type: 'addBot' }
  | { type: 'removeBot'; targetUid: string }
  | { type: 'startGame' }
  | { type: 'removePlayer'; targetUid: string }
  | { type: 'chooseCrate'; choice: CrateChoice }
  | { type: 'vendorBuy'; items: Partial<Record<RawMaterial, number>> }
  | { type: 'vendorSell'; material: MaterialId; qty: number; useSalesOffice?: boolean }
  | { type: 'setMachine'; instanceId: string; runSetting: RunSetting }
  | { type: 'setRetoolRecipe'; instanceId: string; recipeCardId: BasicMachineCardId }
  | { type: 'throwAwayMachine'; instanceId: string }
  | { type: 'attachUpgrade'; upgradeType: MachineUpgradeType; instanceId: string; leanInput?: MaterialId }
  | { type: 'chooseDeepShaftsMine'; material: RawMaterial }
  | { type: 'choosePrivateOrder'; cardId: number }
  | { type: 'pickOrder'; pick: OrderPick | null }
  | { type: 'pickCard'; pick: CardPick }
  | { type: 'unpickCard'; index: number }
  | { type: 'clearCardPicks' }
  | { type: 'postContract'; posterSide: PosterSide; terms: ContractTerms }
  | { type: 'sendOffer'; postId: string; terms: ContractTerms }
  | { type: 'withdrawOffer'; offerId: string }
  | { type: 'declinePost'; postId: string }
  | { type: 'acceptOffer'; offerId: string }
  | { type: 'cancelContract'; contractId: string }
  | { type: 'proposeRateChange'; contractId: string; pricePerDay?: number; days?: number; feePerDayLeft?: number }
  | { type: 'answerRateChange'; contractId: string; accept: boolean }
  | { type: 'setTheme'; theme: 'light' | 'dark' }
  | { type: 'leaveGame' }
  | { type: 'finalize' }
  | { type: 'unfinalize' };

// Projected views (Spec §10.2)

export interface PublicPlayerSummary {
  uid: string;
  displayName: string;
  isBot?: boolean;
  company: CompanyId | null;
  startingCrate: CrateChoice | null;
  points: number;
  deedsBought: number;
  cashAtNightStart: number;
  machineCount: number;
  upgradeCount: number;
  lastOrderFilled: { cardId: number; name: string; round: number; isPrivate: boolean } | null;
  finalized: boolean;
  connected: boolean;
  removed: boolean;
}

export interface AnonymousPostView {
  id: string;
  posterSide: PosterSide;
  terms: ContractTerms;
  roundPosted: number;
  expiresRound: number;
  status: 'open' | 'closed' | 'expired';
  isMine: boolean;
  declinedByMe: boolean;
}

export interface AnonymizedContractView {
  id: string;
  type: ContractType;
  myRole: string;
  terms: ContractTerms;
  signedRound: number;
  daysLeft: number;
  dueDay: number | null;
  status: 'active' | 'settled' | 'cancelled' | 'ended';
  endReason: string | null;
  cancelFee: number | null;
  pendingRateChange: {
    proposedByMe: boolean;
    visibleNow: boolean;
    pricePerDay?: number;
    days?: number;
    feePerDayLeft?: number;
  } | null;
}

export interface AnonymizedSentOfferView {
  id: string;
  postId: string;
  terms: ContractTerms;
  roundSent: number;
  status: 'pending' | 'withdrawn' | 'accepted' | 'rejected' | 'expired' | 'void';
  canWithdraw: boolean;
}

export interface AnonymizedReceivedOfferView {
  id: string;
  postId: string;
  terms: ContractTerms;
  roundReceived: number;
  status: 'pending' | 'accepted' | 'expired' | 'void';
}

export interface PublicRoomView {
  roomId: string;
  roomCode: string;
  hostUid: string;
  status: GameStatus;
  round: number;
  phase: GamePhase;
  playerIds: string[];
  players: Record<string, PublicPlayerSummary>;
  publicOrders: [PublicOrderSlot, PublicOrderSlot, PublicOrderSlot];
  machineRow: CardRowSlot[];
  upgradeRow: CardRowSlot[];
  pastEvents: ActiveEvent[];
  currentEvent: ActiveEvent | null;
  upcomingEvents: ActiveEvent[];
  vendorPrices: {
    rawBuyBase: number;
    vendorClosed: boolean;
    surplusSale: boolean;
  };
  lastReveal: RoundRevealSummary | null;
  standings: PlayerStanding[] | null;
  updatedAt: number;
}

export interface PrivatePlayerView {
  uid: string;
  displayName: string;
  theme: 'light' | 'dark';
  company: CompanyId | null;
  crateChoice: CrateChoice | null;
  crateRevealed: boolean;
  cash: number;
  reservedCash: number;
  availableCash: number;
  points: number;
  deedsBought: number;
  stock: MaterialBag;
  reservedGoods: MaterialBag;
  protectedGoods: MaterialBag;
  tomorrowStockDelta: MaterialBag;
  mines: RawBag;
  effectiveMines: RawBag;
  machines: OwnedMachine[];
  maxSlots: number;
  unattachedUpgrades: MachineUpgradeType[];
  factoryUpgrades: FactoryUpgradeType[];
  pendingDeepShaftsChoice: boolean;
  privateOrderId: number | null;
  privateOrderCandidates: number[];
  vendorBuysTonight: number;
  vendorBuyLimit: number;
  vendorRawPrice: number;
  salesOfficeUsedTonight: boolean;
  tonightOrderPick: OrderPick | null;
  tonightCardPicks: CardPick[];
  maxCardPicks: number;
  maxSignedContracts: number;
  finalized: boolean;
  lastDayReport: DayReport | null;
  openPostsCount: number;
  openOffersCount: number;
  myContracts: AnonymizedContractView[];
  sentOffers: AnonymizedSentOfferView[];
  receivedOffers: AnonymizedReceivedOfferView[];
}

export interface ClientGameView {
  room: PublicRoomView;
  posts: AnonymousPostView[];
  me: PrivatePlayerView;
}
