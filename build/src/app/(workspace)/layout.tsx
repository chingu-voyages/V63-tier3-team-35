import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/workspace/AppHeader";
import { WorkspaceProvider } from "@/components/workspace/WorkspaceProvider";
import { SignupPromptProvider } from "@/components/workspace/SignupPrompt";
import { Footer } from "@/components/layout/Footer";
import { LogoLoader } from "@/components/layout/LogoLoader";
import { getCurrentWorkspace } from "@/lib/workspace";

// Every page in here depends on the visitor's session, so there is nothing
// to prerender: block on the server and keep real redirects
export const instant = false;

/**
 * Guards every page under (workspace): no account or guest session means a
 * redirect to the guest form. The data is protected separately: the API
 * checks the session on every request (authorizeWorkspace).
 */
async function WorkspaceGate({ children }: { children: React.ReactNode }) {
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect("/#guest-access");

  return (
    <WorkspaceProvider workspace={workspace}>
      {/* Guests are a trial: this is how the pages ask them to sign up */}
      <SignupPromptProvider>
        <AppHeader />
        <main className="flex w-full flex-1 flex-col">{children}</main>
        <Footer />
      </SignupPromptProvider>
    </WorkspaceProvider>
  );
}

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense
        fallback={<LogoLoader size="lg" label="Loading your workspace" />}
      >
        <WorkspaceGate>{children}</WorkspaceGate>
      </Suspense>
    </div>
  );
}
