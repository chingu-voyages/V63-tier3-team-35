import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { memoryAdapter, type MemoryDB } from "better-auth/adapters/memory";
import { cache } from "react";
import { headers } from "next/headers";
import { after } from "next/server";
import { prisma, usingJsonStore } from "@/lib/db";
import { sendEmail } from "@/lib/email";

// Accounts for the DB-less dev mode (see usingJsonStore): kept in memory next
// to the JSON dataset and, like it, gone when the server restarts
const globalForAuth = globalThis as unknown as { authMemoryDb?: MemoryDB };
const authMemoryDb = (globalForAuth.authMemoryDb ??= {
  authUser: [],
  authSession: [],
  authAccount: [],
  authVerification: [],
});

export const auth = betterAuth({
  database: usingJsonStore
    ? memoryAdapter(authMemoryDb)
    : prismaAdapter(prisma, { provider: "postgresql" }),
  // The Auth* models in schema.prisma. `User` there is an event attendee.
  user: {
    modelName: "authUser",
    additionalFields: {
      referralSource: { type: "string", required: false },
    },
  },
  account: { modelName: "authAccount" },
  verification: { modelName: "authVerification" },
  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.V0_RUNTIME_URL),
  emailAndPassword: {
    enabled: true,
    // A reset is often because someone else got in: sign every device out
    revokeSessionsOnPasswordReset: true,
    // `url` is good for an hour (better-auth's default) and lands on
    // /reset-password with the token, see ForgotPasswordPage
    sendResetPassword: async ({ user, url }) => {
      const send = () =>
        sendEmail({
          to: user.email,
          subject: "Reset your Eventrix password",
          text: [
            `Hi ${user.name || "there"},`,
            "Someone asked to reset the password for your Eventrix account. To choose a new one, open this link within the next hour:",
            url,
            "If that wasn't you, ignore this email and your password stays as it is.",
          ].join("\n\n"),
        });
      // Sent after the response, so how long the request takes says nothing
      // about whether the address has an account
      try {
        after(send);
      } catch {
        void send();
      }
    },
  },
  trustedOrigins: [
    ...(process.env.NODE_ENV === "development"
      ? [
          "http://localhost:3000",
          ...(process.env.V0_RUNTIME_URL ? [process.env.V0_RUNTIME_URL] : []),
          ...(process.env.V0_DEV_APP_URL ? [process.env.V0_DEV_APP_URL] : []),
          ...(process.env.V0_BUILD_URL ? [process.env.V0_BUILD_URL] : []),
          ...(process.env.V0_SANDBOX_URL ? [process.env.V0_SANDBOX_URL] : []),
        ]
      : []),
    ...(process.env.NODE_ENV === "production"
      ? [
          ...(process.env.VERCEL_URL
            ? [`https://${process.env.VERCEL_URL}`]
            : []),
          ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
            ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
            : []),
        ]
      : []),
  ],
  session: {
    modelName: "authSession",
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  ...(process.env.NODE_ENV === "development"
    ? {
        advanced: {
          defaultCookieAttributes: { sameSite: "none" as const, secure: true },
        },
      }
    : {}),
});

/**
 * The signed-in account behind this request, or null. Wrapped in `cache` so
 * that a page asking twice while it renders (once for the workspace, once for
 * the name in the header) reads the session only once.
 */
export const getSignedInUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

export async function getOrganizationId() {
  const user = await getSignedInUser();
  if (!user) return null;

  const organization = await prisma.organization.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      name: user.name || user.email,
      isGuest: false,
    },
    select: { id: true },
  });
  return organization.id;
}
