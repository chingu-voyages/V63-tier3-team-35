/**
 * What a guest (trial) workspace may do before it has to become an account.
 * Enforced on the server in lib/guest-usage.ts; the UI reads the same numbers
 * so its wording and the "sign up" prompts stay in step.
 */

/** Events a guest workspace can hold. Creating another asks them to sign up. */
export const GUEST_EVENT_LIMIT = 1;

/** Different events a guest can run the AI analysis on. */
export const GUEST_ANALYSIS_LIMIT = 2;

/** Promotional copy drafts a guest can generate, revisions included. */
export const GUEST_PROMO_LIMIT = 5;

/** `code` on the API's 403 when a guest limit is what stopped the request */
export const GUEST_LIMIT_CODE = "GUEST_LIMIT";
