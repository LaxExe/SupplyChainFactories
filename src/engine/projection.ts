import { GAME_CONSTANTS } from './constants';
import {
  countOpenTalks,
  getEffectiveMineOutputs,
  getMaxCardPicks,
  getMaxMachineSlots,
  getMaxTalks,
  getProtectedGoodsForDay,
  getReservedCash,
  getReservedGoods,
  getVendorRawLimit,
  getVendorRawPrice,
  isEventActive,
  talksArriveSameNight,
  previewTomorrowStockDelta,
} from './helpers';
import type {
  CanonicalGameState,
  ClientGameView,
  PrivatePlayerView,
  PublicPlayerSummary,
  PublicRoomView,
  TalkView,
  TradeOfferView,
} from './types';

export function projectPublicRoom(state: CanonicalGameState): PublicRoomView {
  const players: Record<string, PublicPlayerSummary> = {};
  for (const uid of state.playerIds) {
    const p = state.players[uid];
    if (!p) continue;
    players[uid] = {
      uid: p.uid,
      displayName: p.displayName,
      isBot: Boolean(p.isBot),
      company: p.company,
      startingCrate: p.crateRevealed ? p.crateChoice : null,
      points: p.points,
      deedsBought: p.deedsBought,
      cashAtNightStart: p.cashAtNightStart,
      machineCount: p.machines.length,
      upgradeCount: p.unattachedUpgrades.length + p.factoryUpgrades.length,
      lastOrderFilled: p.lastOrderFilled ? { ...p.lastOrderFilled } : null,
      finalized: p.finalized,
      connected: p.connected,
      removed: p.removed,
    };
  }

  return {
    roomId: state.roomId,
    roomCode: state.roomCode,
    hostUid: state.hostUid,
    status: state.status,
    round: state.round,
    phase: state.phase,
    playerIds: [...state.playerIds],
    players,
    publicOrders: state.publicOrders.map((s) => ({ ...s })) as PublicRoomView['publicOrders'],
    machineRow: state.machineRow.map((s) => ({ ...s })),
    upgradeRow: state.upgradeRow.map((s) => ({ ...s })),
    pastEvents: (state.pastEvents ?? []).map((e) => ({ ...e })),
    currentEvent: state.currentEvent ? { ...state.currentEvent } : null,
    upcomingEvents: state.upcomingEvents.map((e) => ({ ...e })),
    vendorPrices: {
      rawBuyBase: isEventActive(state, 'vendor_sale')
        ? GAME_CONSTANTS.VENDOR_SALE_RAW_PRICE
        : GAME_CONSTANTS.VENDOR_RAW_PRICE,
      vendorClosed: isEventActive(state, 'vendor_closed'),
      surplusSale: isEventActive(state, 'surplus_sale'),
    },
    lastReveal: state.lastReveal ? structuredClone(state.lastReveal) : null,
    standings: state.standings ? state.standings.map((s) => ({ ...s })) : null,
    updatedAt: state.updatedAt,
  };
}

export function projectTradeOffers(
  state: CanonicalGameState,
  viewerUid: string
): TradeOfferView[] {
  const talks = state.talks ?? [];
  return (state.tradeOffers ?? [])
    .filter((o) => !state.players[o.ownerUid]?.removed)
    .map((o) => ({
      id: o.id,
      side: o.side,
      material: o.material,
      isMine: o.ownerUid === viewerUid,
      talkingNow: talks.some(
        (t) =>
          t.offerId === o.id &&
          t.otherUid === viewerUid &&
          (t.status === 'open' || t.status === 'accepted')
      ),
    }));
}

/** Each talk as `uid` sees it. Never includes the other player's uid or name. */
export function projectTalks(state: CanonicalGameState, uid: string): TalkView[] {
  const sameNight = talksArriveSameNight(state, uid);
  return (state.talks ?? [])
    .filter((t) => t.ownerUid === uid || t.otherUid === uid)
    .filter((t) => t.status === 'open' || t.status === 'accepted' || t.openedRound >= state.round - 1)
    .map((t) => {
      const visible = t.proposals.filter(
        (p) => p.byUid === uid || p.visibleAtRound <= state.round || (sameNight && p.round === state.round)
      );
      const last = t.proposals[t.proposals.length - 1];
      const lastVisible = visible[visible.length - 1];
      const theirsArrived =
        last && last.byUid !== uid && (last.visibleAtRound <= state.round || sameNight);
      return {
        id: t.id,
        offerId: t.offerId,
        material: t.material,
        myRole: t.buyerUid === uid ? 'buyer' : 'seller',
        onMyOffer: t.ownerUid === uid,
        status: t.status,
        endReason: t.endReason,
        latest: lastVisible
          ? { qty: lastVisible.qty, price: lastVisible.price, byMe: lastVisible.byUid === uid, round: lastVisible.round }
          : null,
        waitingForReply: t.status === 'open' && Boolean(last && last.byUid !== uid && !theirsArrived),
        canAnswer: t.status === 'open' && Boolean(theirsArrived),
        history: visible.map((p) => ({ qty: p.qty, price: p.price, byMe: p.byUid === uid, round: p.round })),
      } satisfies TalkView;
    })
    .sort((a, b) => Number(b.canAnswer) - Number(a.canAnswer));
}

export function projectPrivatePlayer(
  state: CanonicalGameState,
  uid: string
): PrivatePlayerView {
  const player = state.players[uid];
  if (!player) {
    throw new Error(`Player ${uid} not found in room ${state.roomId}`);
  }
  const reservedCash = getReservedCash(state, player);
  const reservedGoods = getReservedGoods(state, player);
  const protectedGoods = getProtectedGoodsForDay(state, uid, state.round);
  const tomorrowStockDelta = previewTomorrowStockDelta(state, uid);
  const effectiveMines = getEffectiveMineOutputs(state, player);
  return {
    uid: player.uid,
    displayName: player.displayName,
    theme: player.theme,
    company: player.company,
    crateChoice: player.crateChoice ? { ...player.crateChoice } : null,
    crateRevealed: player.crateRevealed,
    cash: player.cash,
    reservedCash,
    availableCash: player.cash - reservedCash,
    points: player.points,
    deedsBought: player.deedsBought,
    stock: { ...player.stock },
    reservedGoods,
    protectedGoods,
    tomorrowStockDelta,
    mines: { ...player.mines },
    effectiveMines,
    machines: player.machines.map((m) => ({ ...m })),
    maxSlots: getMaxMachineSlots(player),
    unattachedUpgrades: [...player.unattachedUpgrades],
    factoryUpgrades: [...player.factoryUpgrades],
    pendingDeepShaftsChoice: player.pendingDeepShaftsChoice,
    privateOrderId: player.privateOrderId,
    privateOrderCandidates: [...player.privateOrderCandidates],
    vendorBuysTonight: player.vendorBuysTonight,
    vendorBuyLimit: getVendorRawLimit(player),
    vendorRawPrice: getVendorRawPrice(state, player),
    salesOfficeUsedTonight: player.salesOfficeUsedTonight,
    tonightOrderPick: player.tonightOrderPick ? { ...player.tonightOrderPick } : null,
    tonightCardPicks: player.tonightCardPicks.map((p) => ({ ...p })),
    maxCardPicks: getMaxCardPicks(state),
    maxTalks: getMaxTalks(player),
    finalized: player.finalized,
    lastDayReport: player.lastDayReport ? structuredClone(player.lastDayReport) : null,
    openTalksCount: countOpenTalks(state, uid),
    talks: projectTalks(state, uid),
  };
}

export function projectClientView(
  state: CanonicalGameState,
  uid: string
): ClientGameView {
  return {
    room: projectPublicRoom(state),
    tradeOffers: projectTradeOffers(state, uid),
    me: projectPrivatePlayer(state, uid),
  };
}
