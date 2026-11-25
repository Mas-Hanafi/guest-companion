import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE_NAME, adminRouteAction, isAdminAuthed } from './lib/admin';
import { getCookieSecret } from './server/adminSession';

/**
 * Lapisan pertama penjagaan /admin (Next 16: proxy menggantikan middleware).
 * Bukan satu-satunya penjaga: setiap halaman admin memeriksa sesi lagi lewat requireAdmin().
 */
export function proxy(request: NextRequest) {
  const authed = isAdminAuthed(request.cookies.get(ADMIN_COOKIE_NAME)?.value, getCookieSecret());
  if (adminRouteAction(request.nextUrl.pathname, authed) === 'login') {
    if (request.nextUrl.pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};
