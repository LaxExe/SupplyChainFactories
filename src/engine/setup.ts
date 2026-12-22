import { BOT_ROSTER } from './botAI';
import {
  BASIC_MACHINE_IDS,
  COMPANIES,
  COMPANY_IDS,
  EVENT_BY_ID,
  EVENT_CARDS,
  MACHINE_CARDS,
  ORDER_CARDS,
  UPGRADE_CARDS,
} from './cards';
import {
  GAME_CONSTANTS,
  PRODUCT_MATERIALS,
  RAW_MATERIALS,
  emptyMaterialBag,
  emptyRawBag,
} from './constants';
import { defaultTradeOffersFor } from './helpers';
import { pickOne, shuffle } from './rng';
import type {
  ActiveEvent,
  CanonicalGameState,
  CrateChoice,
  EventType,
  MaterialId,
  PlayerState,
} from './types';

function makeEmptyPlayer(uid: string, displayName: string): PlayerState {
  return {
    uid,
    displayName,
    connected: true,
    removed: false,
    theme: 'light',
    company: null,
    crateChoice: null,
    crateRevealed: false,
    cash: GAME_CONSTANTS.STARTING_CASH,
    cashAtNightStart: GAME_CONSTANTS.STARTING_CASH,
    points: 0,
    deedsBought: 0,
    stock: emptyMaterialBag(),
    mines: emptyRawBag(),
    machines: [],
    unattachedUpgrades: [],
    factoryUpgrades: [],
    pendingDeepShaftsChoice: false,
    privateOrderId: null,
    privateOrderCandidates: [],
    lastOrderFilled: null,
    vendorBuysTonight: 0,
    salesOfficeUsedTonight: false,
    tonightOrderPick: null,
    tonightCardPicks: [],
    finalized: false,
    deliveryQueue: [],
    lastDayReport: null,
  };
}

export function rollEventTarget(
  state: CanonicalGameState,
  eventId: EventType
): MaterialId | null {
  const def = EVENT_BY_ID[eventId];
  if (def.targetKind === 'raw') {
    return pickOne(state, RAW_MATERIALS);
  }
  if (def.targetKind === 'product') {
    return pickOne(state, PRODUCT_MATERIALS);
  }
  return null;
}

export function drawEventCard(state: CanonicalGameState): EventType {
  if (state.eventDeck.length === 0) {
    const reserved = new Set<EventType>();
    if (state.currentEvent) reserved.add(state.currentEvent.cardId);
    for (const ev of state.upcomingEvents) reserved.add(ev.cardId);
    const pool = EVENT_CARDS.map((c) => c.id).filter((id) => !reserved.has(id));
    state.eventDeck = shuffle(state, pool);
  }
  return state.eventDeck.shift()!;
}

export function createRoomState(
  roomId: string,
  roomCode: string,
  hostUid: string,
  hostName: string,
  seed = Date.now() | 0
): CanonicalGameState {
  const now = Date.now();
  return {
    roomId,
    roomCode: roomCode.toUpperCase(),
    hostUid,
    seed,
    rngState: seed | 0,
    nextId: 1,
    nextSignOrder: 1,
    status: 'lobby',
    round: 1,
    phase: 'lobby',
    playerIds: [hostUid],
    players: {
      [hostUid]: makeEmptyPlayer(hostUid, hostName.trim() || 'Player 1'),
    },
    smallOrderDeck: [],
    bigOrderDeck: [],
    smallOrderDiscard: [],
    bigOrderDiscard: [],
    publicOrders: [
      { slot: 'A', cardId: null, appearedRound: 0 },
      { slot: 'B', cardId: null, appearedRound: 0 },
      { slot: 'C', cardId: null, appearedRound: 0 },
    ],
    machineDeck: [],
    machineDiscard: [],
    machineRow: [],
    upgradeDeck: [],
    upgradeDiscard: [],
    upgradeRow: [],
    eventDeck: [],
    pastEvents: [],
    currentEvent: null,
    upcomingEvents: [],
    tradeOffers: [],
    talks: [],
    lastReveal: null,
    standings: null,
    actionLog: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function joinRoom(
  state: CanonicalGameState,
  uid: string,
  displayName: string
): { ok: true } | { ok: false; error: string } {
  if (state.players[uid]?.removed) {
    return { ok: false, error: 'You already left this game.' };
  }
  if (state.players[uid]) {
    state.players[uid].connected = true;
    if (displayName.trim()) {
      state.players[uid].displayName = displayName.trim().slice(0, 24);
    }
    state.updatedAt = Date.now();
    return { ok: true };
  }
  if (state.status !== 'lobby') {
    return { ok: false, error: 'This game has already started.' };
  }
  if (state.playerIds.length >= GAME_CONSTANTS.MAX_PLAYERS) {
    return { ok: false, error: 'This room is full (4 players max).' };
  }
  state.playerIds.push(uid);
  state.players[uid] = makeEmptyPlayer(uid, displayName.trim().slice(0, 24) || `Player ${state.playerIds.length}`);
  state.updatedAt = Date.now();
  return { ok: true };
}

export function addBotToRoom(
  state: CanonicalGameState,
  actorUid: string
): { ok: true; botUid: string } | { ok: false; error: string } {
  if (actorUid !== state.hostUid) {
    return { ok: false, error: 'Only the host can add bots.' };
  }
  if (state.status !== 'lobby') {
    return { ok: false, error: 'Bots can only be added in the lobby.' };
  }
  if (state.playerIds.length >= GAME_CONSTANTS.MAX_PLAYERS) {
    return { ok: false, error: 'This room is full (4 players max).' };
  }

  const existingNames = new Set(
    state.playerIds.map((id) => state.players[id]?.displayName)
  );
  const chosen =
    BOT_ROSTER.find((b) => !existingNames.has(b.name)) ??
    { name: `Bot ${state.nextId}`, style: 'balanced' as const };
  const botUid = `bot_${state.nextId++}`;
  const botPlayer = makeEmptyPlayer(botUid, chosen.name);
  botPlayer.isBot = true;
  state.playerIds.push(botUid);
  state.players[botUid] = botPlayer;
  state.updatedAt = Date.now();
  return { ok: true, botUid };
}

export function removeBotFromRoom(
  state: CanonicalGameState,
  actorUid: string,
  targetUid: string
): { ok: true } | { ok: false; error: string } {
  if (actorUid !== state.hostUid) {
    return { ok: false, error: 'Only the host can remove bots.' };
  }
  if (state.status !== 'lobby') {
    return { ok: false, error: 'Bots can only be removed in the lobby.' };
  }
  const target = state.players[targetUid];
  if (!target || !target.isBot) {
    return { ok: false, error: 'Bot not found.' };
  }
  state.playerIds = state.playerIds.filter((id) => id !== targetUid);
  delete state.players[targetUid];
  state.updatedAt = Date.now();
  return { ok: true };
}

export function startGame(
  state: CanonicalGameState,
  actorUid: string
): { ok: true } | { ok: false; error: string } {
  if (actorUid !== state.hostUid) {
    return { ok: false, error: 'Only the host can start the game.' };
  }
  if (state.status !== 'lobby') {
    return { ok: false, error: 'The game has already started.' };
  }
  if (
    state.playerIds.length < GAME_CONSTANTS.MIN_PLAYERS ||
    state.playerIds.length > GAME_CONSTANTS.MAX_PLAYERS
  ) {
    return { ok: false, error: 'Need 3 or 4 players to start.' };
  }

  // 3.2 Shuffle companies and deal one to each player
  const shuffledCompanies = shuffle(state, COMPANY_IDS);
  const usedStarterOrderIds = new Set<number>();

  state.playerIds.forEach((uid, idx) => {
    const player = state.players[uid];
    const companyId = shuffledCompanies[idx];
    const company = COMPANIES[companyId];

    player.company = companyId;
    player.cash = GAME_CONSTANTS.STARTING_CASH;
    player.cashAtNightStart = GAME_CONSTANTS.STARTING_CASH;
    player.points = 0;
    player.deedsBought = 0;
    player.stock = emptyMaterialBag();
    player.stock[company.startingProduct] = GAME_CONSTANTS.STARTING_PRODUCT_QTY;
    player.mines = emptyRawBag();
    player.mines[company.mines[0]] = GAME_CONSTANTS.STARTING_MINE_OUTPUT;
    player.mines[company.mines[1]] = GAME_CONSTANTS.STARTING_MINE_OUTPUT;
    player.machines = [
      {
        instanceId: `m_${state.nextId++}`,
        cardId: company.startingMachineCardId,
        isStarter: true,
        slot: 1,
        runSetting: 'off',
        attachedUpgrade: null,
        leanInput: null,
        retoolRecipe: null,
      },
    ];
    player.privateOrderId = company.starterOrderId;
    usedStarterOrderIds.add(company.starterOrderId);
    player.finalized = false;
  });

  // Trading: each company starts selling the 2 raw materials it mines and buying the other 2.
  state.tradeOffers = [];
  state.talks = [];
  for (const uid of state.playerIds) {
    const company = COMPANIES[state.players[uid].company!];
    for (const o of defaultTradeOffersFor(company.mines)) {
      state.tradeOffers.push({
        id: `t_${state.nextId++}`,
        ownerUid: uid,
        side: o.side,
        material: o.material,
        createdRound: 1,
      });
    }
  }

  // 3.4 Decks
  // 1. Orders: unused starters go into small pile; small = 5-32 + unused starters; big = 33-64
  const smallPool = ORDER_CARDS.filter(
    (o) =>
      o.pile === 'small' ||
      (o.pile === 'starter' && !usedStarterOrderIds.has(o.id))
  ).map((o) => o.id);
  const bigPool = ORDER_CARDS.filter((o) => o.pile === 'big').map((o) => o.id);
  state.smallOrderDeck = shuffle(state, smallPool);
  state.bigOrderDeck = shuffle(state, bigPool);
  state.smallOrderDiscard = [];
  state.bigOrderDiscard = [];
  state.publicOrders = [
    { slot: 'A', cardId: state.smallOrderDeck.shift() ?? null, appearedRound: 1 },
    { slot: 'B', cardId: state.smallOrderDeck.shift() ?? null, appearedRound: 1 },
    { slot: 'C', cardId: state.bigOrderDeck.shift() ?? null, appearedRound: 1 },
  ];

  // 2. Machine deck: all 40 cards, deal 5
  state.machineDeck = shuffle(
    state,
    MACHINE_CARDS.map((m) => m.id)
  );
  state.machineDiscard = [];
  state.machineRow = GAME_CONSTANTS.MACHINE_ROW_PRICES.map((price) => ({
    cardId: state.machineDeck.shift()!,
    price,
  }));

  // 3. Upgrade deck: all 24 cards, deal 3
  state.upgradeDeck = shuffle(
    state,
    UPGRADE_CARDS.map((u) => u.id)
  );
  state.upgradeDiscard = [];
  state.upgradeRow = GAME_CONSTANTS.UPGRADE_ROW_PRICES.map((price) => ({
    cardId: state.upgradeDeck.shift()!,
    price,
  }));

  // 4. Events: shuffle all 12, reveal first 2 as "coming next"; first starts on round 3
  state.eventDeck = shuffle(
    state,
    EVENT_CARDS.map((e) => e.id)
  );
  state.currentEvent = null;
  const firstId = drawEventCard(state);
  const firstRounds = EVENT_BY_ID[firstId].rounds;
  const firstEvent: ActiveEvent = {
    cardId: firstId,
    target: rollEventTarget(state, firstId),
    startsRound: GAME_CONSTANTS.FIRST_EVENT_ROUND,
    endsRound: GAME_CONSTANTS.FIRST_EVENT_ROUND + firstRounds - 1,
  };
  const secondId = drawEventCard(state);
  const secondRounds = EVENT_BY_ID[secondId].rounds;
  const secondEvent: ActiveEvent = {
    cardId: secondId,
    target: rollEventTarget(state, secondId),
    startsRound: firstEvent.endsRound + 1,
    endsRound: firstEvent.endsRound + secondRounds,
  };
  state.upcomingEvents = [firstEvent, secondEvent];

  state.status = 'crate';
  state.phase = 'crate';
  state.round = 1;
  state.updatedAt = Date.now();
  return { ok: true };
}

export function applyCrateChoice(
  state: CanonicalGameState,
  uid: string,
  choice: CrateChoice
): { ok: true } | { ok: false; error: string } {
  if (state.phase !== 'crate') {
    return { ok: false, error: 'Starting crates can only be chosen during setup.' };
  }
  const player = state.players[uid];
  if (!player || player.removed || !player.company) {
    return { ok: false, error: 'Player not found.' };
  }
  const company = COMPANIES[player.company];

  if (choice.type === 'extra_machine') {
    if (!choice.machineCardId || !BASIC_MACHINE_IDS.includes(choice.machineCardId)) {
      return { ok: false, error: 'Choose a valid basic machine.' };
    }
    if (choice.machineCardId === company.startingMachineCardId) {
      return { ok: false, error: "Choose another company's basic machine." };
    }
  } else if (choice.type === 'extra_mine') {
    if (!choice.rawMaterial || !RAW_MATERIALS.includes(choice.rawMaterial)) {
      return { ok: false, error: 'Choose a valid raw material.' };
    }
    if (company.mines.includes(choice.rawMaterial)) {
      return { ok: false, error: "Choose a raw material your company doesn't already mine." };
    }
  } else if (choice.type !== 'extra_goods') {
    return { ok: false, error: 'Invalid crate type.' };
  }

  player.crateChoice = choice;
  player.finalized = true;

  maybeFinishCratePhase(state);

  state.updatedAt = Date.now();
  return { ok: true };
}

/**
 * Reveal all starting crates together once every active player has chosen,
 * then begin Night 1. Returns true when the transition happened.
 */
export function maybeFinishCratePhase(state: CanonicalGameState): boolean {
  if (state.phase !== 'crate') return false;
  const activePlayers = state.playerIds
    .map((id) => state.players[id])
    .filter((p) => !p.removed);
  if (activePlayers.length === 0 || !activePlayers.every((p) => p.crateChoice !== null)) {
    return false;
  }
  for (const p of activePlayers) {
    const c = COMPANIES[p.company!];
    const crate = p.crateChoice!;
    if (crate.type === 'extra_goods') {
      for (const prod of PRODUCT_MATERIALS) {
        if (prod !== c.startingProduct) {
          p.stock[prod] += 1;
        }
      }
    } else if (crate.type === 'extra_machine') {
      p.machines.push({
        instanceId: `m_${state.nextId++}`,
        cardId: crate.machineCardId!,
        isStarter: true,
        slot: 2,
        runSetting: 'off',
        attachedUpgrade: null,
        leanInput: null,
        retoolRecipe: null,
      });
      p.cash += GAME_CONSTANTS.CRATE_EXTRA_MACHINE_CASH;
    } else if (crate.type === 'extra_mine') {
      p.mines[crate.rawMaterial!] += GAME_CONSTANTS.CRATE_EXTRA_MINE_OUTPUT;
    }
    p.crateRevealed = true;
    p.cashAtNightStart = p.cash;
    p.finalized = false;
  }
  state.status = 'playing';
  state.phase = 'night';
  state.round = 1;
  return true;
}
