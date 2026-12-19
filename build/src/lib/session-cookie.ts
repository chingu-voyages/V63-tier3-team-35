/**
 * The guest session cookie's name, on its own so proxy.ts can read it without
 * pulling in the database client (see lib/db for how the cookie is checked).
 */
export const GUEST_SESSION_COOKIE = "event_planner_session";
