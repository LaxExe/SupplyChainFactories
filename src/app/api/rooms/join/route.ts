import { NextResponse } from 'next/server';
import { joinRoom, projectClientView } from '@/engine';
import { getRequestUserId } from '@/server/auth';
import { getGameStore } from '@/server/store';

export async function POST(request: Request) {
  const uid = await getRequestUserId(request);
  if (!uid) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { roomCode?: string; displayName?: string } = {};
  try {
    body = (await request.json()) as { roomCode?: string; displayName?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const roomCode = (body.roomCode ?? '').trim().toUpperCase();
  const displayName = (body.displayName ?? '').trim().slice(0, 24);
  if (!roomCode) {
    return NextResponse.json({ error: 'Enter a room code.' }, { status: 400 });
  }
  if (!displayName) {
    return NextResponse.json({ error: 'Enter your name.' }, { status: 400 });
  }

  const store = getGameStore();
  const roomId = await store.getRoomIdByCode(roomCode);
  if (!roomId) {
    return NextResponse.json({ error: 'Room code not found.' }, { status: 404 });
  }

  const result = await store.mutateRoom(roomId, (state) => {
    const res = joinRoom(state, uid, displayName);
    if (!res.ok) return res;
    return { ok: true, value: true };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    roomId,
    roomCode: result.state.roomCode,
    mode: store.mode,
    view: projectClientView(result.state, uid),
  });
}
