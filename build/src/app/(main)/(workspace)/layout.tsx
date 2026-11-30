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

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The (main) layout already provides <main>, as a flex row: stack here
  return (
    <div className="flex w-full flex-1 flex-col">
      <AppHeader workspace={placeholderWorkspace} accountInitials="KA" />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
