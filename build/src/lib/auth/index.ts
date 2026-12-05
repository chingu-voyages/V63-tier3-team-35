import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { createId } from "@paralleldrive/cuid2";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.V0_RUNTIME_URL),
  emailAndPassword: { enabled: true },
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
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  ...(process.env.NODE_ENV === "development"
    ? {
        advanced: {
          defaultCookieAttributes: { sameSite: "none" as const, secure: true },
        },
      }
    : {}),
});

async function createGuestOrganization(organizationId: string | null) {
  const newOrganization = await prisma.organization.create({
    data: {
      id: organizationId ?? createId(),
      name: "Guest workspace",
      isGuest: true,
      createdAt: new Date(),
      events: undefined,
      userId: null,
      sessions: undefined,
    },
  });
  return newOrganization;
}

export async function validateOrganizationId({
  organizationId = null,
  createIfMissing = false,
}) {
  if (organizationId !== null && organizationId !== undefined) {
    const idTaken = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true },
    });
    if (idTaken) return organizationId;
    else if (!idTaken && createIfMissing) {
      return (await createGuestOrganization(organizationId)).id;
    } else {
      throw new Error("ID not found & Not allowed to create a organization.");
    }
  } else {
    if (createIfMissing) {
      return (await createGuestOrganization(null)).id;
    }
    throw new Error(
      " Not creating new organization for null or undefined organizationId.",
    );
  }
}

export async function getOrganizationId() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  const organization = await prisma.organization.upsert({
    where: { userId: session.user.id },
    update: {},
    create: {
      userId: session.user.id,
      name: session.user.name || session.user.email,
      isGuest: false,
    },
    select: { id: true },
  });
  return organization.id;
}
