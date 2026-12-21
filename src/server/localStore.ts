import { promises as fs } from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import type { CanonicalGameState } from '@/engine';
import type { GameStore, RoomListener } from './types';

const DATA_DIR = path.join(process.cwd(), '.local-data');
const DATA_FILE = path.join(DATA_DIR, 'rooms.json');

interface PersistedShape {
  rooms: Record<string, CanonicalGameState>;
  codes: Record<string, string>;
}

// Keep singleton across Next.js dev hot reloads
const globalForStore = globalThis as unknown as {
  __scfLocalStore?: LocalGameStore;
};

class LocalGameStore implements GameStore {
  readonly mode = 'local' as const;
  private cache: PersistedShape | null = null;
  private emitter = new EventEmitter();
  private writeChain: Promise<void> = Promise.resolve();
  private roomLocks = new Map<string, Promise<unknown>>();

  constructor() {
    this.emitter.setMaxListeners(100);
  }

  private async load(): Promise<PersistedShape> {
    if (this.cache) return this.cache;
    try {
      const raw = await fs.readFile(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PersistedShape;
      this.cache = {
        rooms: parsed.rooms ?? {},
        codes: parsed.codes ?? {},
      };
    } catch {
      this.cache = { rooms: {}, codes: {} };
    }
    return this.cache;
  }

  private async save(data: PersistedShape): Promise<void> {
    this.writeChain = this.writeChain.then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmp = `${DATA_FILE}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(data), 'utf8');
      await fs.rename(tmp, DATA_FILE);
    });
    await this.writeChain;
  }

  private async withLock<T>(roomId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.roomLocks.get(roomId) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    this.roomLocks.set(roomId, next.catch(() => undefined));
    return next;
  }

  async createRoom(state: CanonicalGameState): Promise<void> {
    await this.withLock(state.roomId, async () => {
      const data = await this.load();
      data.rooms[state.roomId] = structuredClone(state);
      data.codes[state.roomCode.toUpperCase()] = state.roomId;
      await this.save(data);
      this.emitter.emit(`room:${state.roomId}`, structuredClone(state));
    });
  }

  async getRoom(roomId: string): Promise<CanonicalGameState | null> {
    const data = await this.load();
    const found = data.rooms[roomId];
    return found ? structuredClone(found) : null;
  }

  async getRoomIdByCode(roomCode: string): Promise<string | null> {
    const data = await this.load();
    return data.codes[roomCode.trim().toUpperCase()] ?? null;
  }

  async mutateRoom<T>(
    roomId: string,
    mutator: (state: CanonicalGameState) => { ok: true; value: T } | { ok: false; error: string }
  ): Promise<{ ok: true; state: CanonicalGameState; value: T } | { ok: false; error: string }> {
    return this.withLock(roomId, async () => {
      const data = await this.load();
      const current = data.rooms[roomId];
      if (!current) return { ok: false, error: 'Room not found.' };
      const draft = structuredClone(current);
      const res = mutator(draft);
      if (!res.ok) return res;
      data.rooms[roomId] = draft;
      data.codes[draft.roomCode.toUpperCase()] = draft.roomId;
      await this.save(data);
      this.emitter.emit(`room:${roomId}`, structuredClone(draft));
      return { ok: true, state: structuredClone(draft), value: res.value };
    });
  }

  subscribeRoom(roomId: string, listener: RoomListener): () => void {
    const key = `room:${roomId}`;
    this.emitter.on(key, listener);
    return () => {
      this.emitter.off(key, listener);
    };
  }
}

export function getLocalStore(): GameStore {
  if (!globalForStore.__scfLocalStore) {
    globalForStore.__scfLocalStore = new LocalGameStore();
  }
  return globalForStore.__scfLocalStore;
}
