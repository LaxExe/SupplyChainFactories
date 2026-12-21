import type { CanonicalGameState } from '@/engine';

export type StoreMode = 'firebase' | 'local';

export type RoomListener = (state: CanonicalGameState) => void;

export interface GameStore {
  mode: StoreMode;
  createRoom(state: CanonicalGameState): Promise<void>;
  getRoom(roomId: string): Promise<CanonicalGameState | null>;
  getRoomIdByCode(roomCode: string): Promise<string | null>;
  mutateRoom<T>(
    roomId: string,
    mutator: (state: CanonicalGameState) => { ok: true; value: T } | { ok: false; error: string }
  ): Promise<{ ok: true; state: CanonicalGameState; value: T } | { ok: false; error: string }>;
  subscribeRoom(roomId: string, listener: RoomListener): () => void;
}

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()
  );
}
