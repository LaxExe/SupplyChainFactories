import { NextResponse } from 'next/server';
import { applyGameAction, projectClientView, type GameAction } from '@/engine';
import { getRequestUserId } from '@/server/auth';
import { getGameStore } from '@/server/store';

export async function POST(
  request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const uid = await getRequestUserId(request);
  if (!uid) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { action?: GameAction } = {};
  try {
    body = (await request.json()) as { action?: GameAction };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body.action || typeof body.action.type !== 'string') {
    return NextResponse.json({ error: 'Missing action.' }, { status: 400 });
  }

  const { roomId } = await context.params;
  const store = getGameStore();

  const result = await store.mutateRoom(roomId, (state) => {
    const res = applyGameAction(state, uid, body.action!);
    if (!res.ok) return res;
    return { ok: true, value: res.triggeredReveal };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    mode: store.mode,
    triggeredReveal: result.value,
    view: projectClientView(result.state, uid),
  });
}
