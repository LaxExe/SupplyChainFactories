import { getFirestoreStore } from './firestoreStore';
import { getLocalStore } from './localStore';
import { isFirebaseAdminConfigured, type GameStore } from './types';

export function getGameStore(): GameStore {
  return isFirebaseAdminConfigured() ? getFirestoreStore() : getLocalStore();
}
