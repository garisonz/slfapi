import { useOutletContext } from "react-router";
import type { Pursuit } from "../api/pursuits";
import type { PursuitAction } from "./PursuitDialog";

export type WorkspaceContext = {
  pursuits: Pursuit[] | null;
  loadFailed: boolean;
  retry: () => void;
  openDialog: (action: PursuitAction) => void;
};

export function useWorkspace() {
  return useOutletContext<WorkspaceContext>();
}
