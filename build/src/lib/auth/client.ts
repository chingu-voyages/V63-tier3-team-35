import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

/**
 * The browser's handle on better-auth: signIn, signUp, signOut, useSession.
 * It talks to /api/auth on this origin (app/api/auth/[...all]/route.ts), and
 * the session cookie that sets is what lib/workspace.ts reads on the server.
 */
export const authClient = createAuthClient({
  plugins: [
    // Mirrors user.additionalFields in lib/auth/index.ts
    inferAdditionalFields({
      user: { referralSource: { type: "string", required: false } },
    }),
  ],
});
