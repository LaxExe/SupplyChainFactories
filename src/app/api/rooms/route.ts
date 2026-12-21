import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createRoomState, projectClientView } from '@/engine';
import { generateRoomCode, getRequestUserId } from '@/server/auth';
import { getGameStore } from '@/server/store';

export async function POST(request: Request) {
  const uid = await getRequestUserId(request);
  if (!uid) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { displayName?: string; seed?: number } = {};
  try {
    body = (await request.json()) as { displayName?: string; seed?: number };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const displayName = (body.displayName ?? '').trim().slice(0, 24);
  if (!displayName) {
    return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
  }

  const store = getGameStore();
  let roomCode = generateRoomCode();
  for (let i = 0; i < 5; i++) {
    const existing = await store.getRoomIdByCode(roomCode);
    if (!existing) break;
    roomCode = generateRoomCode();
  }

  const roomId = crypto.randomUUID();
  const seed =
    typeof body.seed === 'number' && Number.isFinite(body.seed)
      ? body.seed | 0
      : crypto.randomBytes(4).readInt32LE(0);

  const state = createRoomState(roomId, roomCode, uid, displayName, seed);
  await store.createRoom(state);

  return NextResponse.json({
    roomId,
    roomCode,
    mode: store.mode,
    view: projectClientView(state, uid),
  });
}
