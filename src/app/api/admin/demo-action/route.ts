import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE_NAME, isAdminAuthed } from '@/lib/admin';
import { getCookieSecret } from '@/server/adminSession';
import { getContainer } from '@/server/container';
import { isDemoModeEnabled } from '@/server/demo';

function sameOrigin(origin: string | null, reqUrl: string): boolean {
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(reqUrl).origin;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!isDemoModeEnabled()) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  const authed = isAdminAuthed(request.cookies.get(ADMIN_COOKIE_NAME)?.value, getCookieSecret());
  if (!authed) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  if (!sameOrigin(request.headers.get('origin'), request.url)) {
    return NextResponse.json({ error: 'forbidden_origin' }, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const id = String(form?.get('id') ?? '').trim();
  const action = String(form?.get('action') ?? '').trim();
  if (!id || (action !== 'accept' && action !== 'done')) {
    return NextResponse.redirect(new URL('/admin', request.url), 303);
  }

  const { deps } = getContainer();
  const nowIso = deps.now().toISOString();
  if (action === 'accept') {
    await deps.repo.transition(id, 'sent', 'accepted', 'Staf Demo (Telegram)', nowIso);
  } else {
    await deps.repo.transition(id, 'accepted', 'done', 'Staf Demo (Telegram)', nowIso);
  }

  return NextResponse.redirect(new URL('/admin', request.url), 303);
}
