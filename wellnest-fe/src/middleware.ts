import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/patient', '/clinician', '/governance', '/admin', '/platform'];

export function middleware(request: NextRequest) {
  const response = NextResponse.next();

  if (PROTECTED_PREFIXES.some((prefix) => request.nextUrl.pathname.startsWith(prefix))) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    response.headers.set('Pragma', 'no-cache');
  }

  return response;
}

export const config = {
  matcher: ['/patient/:path*', '/clinician/:path*', '/governance/:path*', '/admin/:path*', '/platform/:path*'],
};
