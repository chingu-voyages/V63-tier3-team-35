"use client";

import { createContext, useContext } from "react";
import type { CurrentWorkspace } from "@/lib/workspace";

const WorkspaceContext = createContext<CurrentWorkspace | null>(null);

/**
 * Hands the workspace the server resolved from the session to client
 * components. Display only: the API works out the workspace from the session
 * itself.
 */
export function WorkspaceProvider({
  workspace,
  children,
}: {
  workspace: CurrentWorkspace;
  children: React.ReactNode;
}) {
  return <WorkspaceContext value={workspace}>{children}</WorkspaceContext>;
}

export function useWorkspace() {
  const workspace = useContext(WorkspaceContext);
  if (!workspace)
    throw new Error("useWorkspace must be used inside the (workspace) layout");
  return workspace;
}
