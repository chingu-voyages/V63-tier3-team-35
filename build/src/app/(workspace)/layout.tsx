import { AppHeader } from "@/components/workspace/AppHeader";
import type { WorkspaceSummary } from "@/lib/types";

// TODO: replace with the signed-in account's workspace once auth is wired up
const placeholderWorkspace: WorkspaceSummary = {
  id: "placeholder",
  name: "Lagos Founders Hub",
  isGuest: true,
  hasSampleData: false,
  eventsWithAttendance: 0,
};

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader workspace={placeholderWorkspace} accountInitials="KA" />
      <main className="flex flex-1 flex-col">
        {children}
      </main>
    </>
  );
}
