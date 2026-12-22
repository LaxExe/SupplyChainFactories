import { GAME_CONSTANTS } from './constants';
import {
  countOpenOffers,
  countOpenPosts,
  getCancelFee,
  getContractParties,
  getEffectiveMineOutputs,
  getMaxCardPicks,
  getMaxMachineSlots,
  getMaxSignedContracts,
  getProtectedGoodsForDay,
  getReservedCash,
  getReservedGoods,
  getVendorRawLimit,
  getVendorRawPrice,
  hasFactoryUpgrade,
  isEventActive,
  previewTomorrowStockDelta,
} from './helpers';
import type {
  AnonymizedContractView,
  AnonymizedReceivedOfferView,
  AnonymizedSentOfferView,
  AnonymousPostView,
  CanonicalGameState,
  ClientGameView,
  PrivatePlayerView,
  PublicPlayerSummary,
  PublicRoomView,
} from './types';

function getMyContractRole(contract: CanonicalGameState['contracts'][number], uid: string): string {
  const p = getContractParties(contract);
  if (contract.type === 'supply') return p.sellerUid === uid ? 'Seller' : 'Buyer';
  if (contract.type === 'swap') return p.sideAUid === uid ? 'Side A' : 'Side B';
  if (contract.type === 'loan') return p.lenderUid === uid ? 'Lender' : 'Borrower';
  return p.giverUid === uid ? 'Giver' : 'Debtor';
}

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

export function projectAnonymousPosts(
  state: CanonicalGameState,
  viewerUid: string
): AnonymousPostView[] {
  return state.posts
    .filter((p) => p.status === 'open')
    .map((p) => ({
      id: p.id,
      posterSide: p.posterSide,
      terms: { ...p.terms },
      roundPosted: p.roundPosted,
      expiresRound: p.expiresRound,
      status: p.status,
      isMine: p.posterUid === viewerUid,
      declinedByMe: p.declinedBy.includes(viewerUid),
    }));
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
  const hasBroker = hasFactoryUpgrade(player, 'broker');

  // Anonymized signed contracts (NO counterparty UID or name!)
  const myContracts: AnonymizedContractView[] = state.contracts
    .filter((c) => c.posterUid === uid || c.offererUid === uid)
    .sort((a, b) => a.signOrder - b.signOrder)
    .map((c) => {
      const canCancel = c.status === 'active' && (c.type === 'supply' || c.type === 'swap');
      const rc = c.pendingRateChange;
      return {
        id: c.id,
        type: c.type,
        myRole: getMyContractRole(c, uid),
        terms: { ...c.terms },
        signedRound: c.signedRound,
        daysLeft: c.daysLeft,
        dueDay: c.dueDay,
        status: c.status,
        endReason: c.endReason,
        cancelFee: canCancel ? getCancelFee(state, player, c) : null,
        pendingRateChange: rc
          ? {
              proposedByMe: rc.proposedByUid === uid,
              visibleNow: rc.proposedByUid === uid || rc.visibleAtRound <= state.round,
              pricePerDay: rc.pricePerDay,
              days: rc.days,
              feePerDayLeft: rc.feePerDayLeft,
            }
          : null,
      };
    });

  // Offers sent by this player (NO poster UID or name!)
  const sentOffers: AnonymizedSentOfferView[] = state.offers
    .filter((o) => o.offererUid === uid)
    .map((o) => ({
      id: o.id,
      postId: o.postId,
      terms: { ...o.terms },
      roundSent: o.roundSent,
      status: o.status,
      canWithdraw: o.status === 'pending' && o.roundSent === state.round,
    }));

  // Offers received on this player's posts (visible night n+1, or night n with Broker)
  const myPostIds = new Set(state.posts.filter((p) => p.posterUid === uid).map((p) => p.id));
  const receivedOffers: AnonymizedReceivedOfferView[] = state.offers
    .filter(
      (o) =>
        myPostIds.has(o.postId) &&
        o.status !== 'withdrawn' &&
        (o.visibleAtRound <= state.round || hasBroker)
    )
    .map((o) => ({
      id: o.id,
      postId: o.postId,
      terms: { ...o.terms },
      roundReceived: o.roundSent,
      status:
        o.status === 'pending' ||
        o.status === 'accepted' ||
        o.status === 'expired' ||
        o.status === 'void'
          ? o.status
          : 'expired',
    }));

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
    maxSignedContracts: getMaxSignedContracts(player),
    finalized: player.finalized,
    lastDayReport: player.lastDayReport ? structuredClone(player.lastDayReport) : null,
    openPostsCount: countOpenPosts(state, uid),
    openOffersCount: countOpenOffers(state, uid),
    myContracts,
    sentOffers,
    receivedOffers,
  };
}

export function projectClientView(
  state: CanonicalGameState,
  uid: string
): ClientGameView {
  return {
    room: projectPublicRoom(state),
    posts: projectAnonymousPosts(state, uid),
    me: projectPrivatePlayer(state, uid),
  };
}
