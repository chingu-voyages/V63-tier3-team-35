import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

/** The browser's handle on better-auth: signIn, signUp, signOut, useSession */
export const authClient = createAuthClient({
  plugins: [
    // Mirrors user.additionalFields in lib/auth/index.ts
    inferAdditionalFields({
      user: { referralSource: { type: "string", required: false } },
    }),
  ],
});
