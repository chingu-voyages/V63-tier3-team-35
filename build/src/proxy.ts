import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { GUEST_SESSION_COOKIE } from "@/lib/session-cookie";

/**
 * Fast path only: redirects visitors with no session cookie to the guest
 * form. The real check is in the (workspace) layout and the API, which
 * validate the session.
 */
export function proxy(request: NextRequest) {
  const hasSession =
    request.cookies.has(GUEST_SESSION_COOKIE) || getSessionCookie(request);
  if (hasSession) return NextResponse.next();

  const home = new URL("/", request.url);
  home.hash = "guest-access";
  return NextResponse.redirect(home);
}

export const config = {
  // Everything under the (workspace) route group
  matcher: ["/events/:path*", "/results/:path*"],
};
