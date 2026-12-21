import { getAdminAuth } from './firestoreStore';
import { isFirebaseAdminConfigured } from './types';

export async function getRequestUserId(request: Request): Promise<string | null> {
  if (isFirebaseAdminConfigured()) {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    try {
      const decoded = await getAdminAuth().verifyIdToken(token);
      return decoded.uid;
    } catch {
      return null;
    }
  }

  // Local dev mode: per-tab player ID from header or query param (for EventSource)
  const fromHeader = request.headers.get('x-player-id')?.trim();
  if (fromHeader && /^[a-zA-Z0-9_-]{4,64}$/.test(fromHeader)) {
    return fromHeader;
  }
  const url = new URL(request.url);
  const fromQuery = url.searchParams.get('uid')?.trim();
  if (fromQuery && /^[a-zA-Z0-9_-]{4,64}$/.test(fromQuery)) {
    return fromQuery;
  }
  return null;
}

export function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}
