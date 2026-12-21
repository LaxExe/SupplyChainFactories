import { NextResponse } from 'next/server';
import { projectClientView } from '@/engine';
import { getRequestUserId } from '@/server/auth';
import { getGameStore } from '@/server/store';

export async function GET(
  request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const uid = await getRequestUserId(request);
  if (!uid) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { roomId } = await context.params;
  const store = getGameStore();
  const state = await store.getRoom(roomId);
  if (!state) {
    return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
  }
  if (!state.players[uid]) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({
    mode: store.mode,
    view: projectClientView(state, uid),
  });
}
