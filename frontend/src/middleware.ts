import { NextResponse, type NextRequest } from 'next/server';
import { isAuthRoute, isPublicRoute } from '@/shared/config/route-access';

const REFRESH_COOKIE_NAME = 'sv_rt';
const SESSION_FLAG_COOKIE = 'sv_session';

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasRefreshCookie = Boolean(
    request.cookies.get(REFRESH_COOKIE_NAME)?.value ||
    request.cookies.get(SESSION_FLAG_COOKIE)?.value,
  );

  if (!hasRefreshCookie && !isPublicRoute(pathname)) {
    const loginUrl = new URL('/login', request.url);
    const nextPath = `${pathname}${search}`;
    if (nextPath && nextPath !== '/') {
      loginUrl.searchParams.set('next', nextPath);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (hasRefreshCookie && isAuthRoute(pathname) && pathname !== '/oauth/callback') {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
