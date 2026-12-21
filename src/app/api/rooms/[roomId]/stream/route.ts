import { projectClientView } from '@/engine';
import { getRequestUserId } from '@/server/auth';
import { getGameStore } from '@/server/store';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const uid = await getRequestUserId(request);
  if (!uid) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { roomId } = await context.params;
  const store = getGameStore();
  const initialState = await store.getRoom(roomId);
  if (!initialState || !initialState.players[uid]) {
    return new Response('Not Found', { status: 404 });
  }

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const push = (data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          // stream closed
        }
      };

      push({ view: projectClientView(initialState, uid), mode: store.mode });

      unsubscribe = store.subscribeRoom(roomId, (nextState) => {
        if (nextState.players[uid]) {
          push({ view: projectClientView(nextState, uid), mode: store.mode });
        }
      });

      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': ping\n\n'));
        } catch {
          if (heartbeat) clearInterval(heartbeat);
        }
      }, 20000);
    },
    cancel() {
      if (unsubscribe) unsubscribe();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
