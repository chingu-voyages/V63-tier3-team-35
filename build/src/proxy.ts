import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { GUEST_SESSION_COOKIE } from "@/lib/session-cookie";

/**
 * First line of the workspace guard: a visitor with no session cookie at all
 * is redirected to the guest form before anything is rendered.
 *
 * This only looks at whether a cookie is present, so it is a fast path and
 * not the check itself. The (workspace) layout validates the session against
 * the database, and the API does the same on every request.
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
