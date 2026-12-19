import { useEffect, useState } from "react";
import { Outlet, useMatch, useNavigate } from "react-router";
import type { Pursuit } from "../api/pursuits";
import { useAuth } from "../auth/AuthContext";
import Breadcrumbs from "./Breadcrumbs";
import PursuitDialog, { type PursuitAction } from "./PursuitDialog";
import Sidebar from "./Sidebar";
import type { WorkspaceContext } from "./useWorkspace";

export default function Workspace() {
  const { user, api } = useAuth();
  const navigate = useNavigate();
  const match = useMatch("/pursuits/:pursuitId/:tab?");
  const onList = !!useMatch("/pursuits");
  const [pursuits, setPursuits] = useState<Pursuit[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [action, setAction] = useState<PursuitAction | null>(null);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(n => n + 1);

  useEffect(() => {
    const controller = new AbortController();
    api<Pursuit[]>("/pursuits", { signal: controller.signal })
      .then(rows => {
        if (!controller.signal.aborted) {
          setPursuits(rows);
          setLoadFailed(false);
        }
      })
      .catch(() => { if (!controller.signal.aborted) setLoadFailed(true); });
    return () => controller.abort();
  }, [api, revision, onList]);

  function finish(saved?: Pursuit) {
    if (action?.mode === "delete") {
      setPursuits(rows => rows && rows.filter(p => p.id !== action.pursuit.id));
      if (match) void navigate("/pursuits", { replace: true });
    } else if (saved) {
      setPursuits(rows => rows && (action?.mode === "create"
        ? [saved, ...rows]
        : rows.map(p => p.id === saved.id ? saved : p)));
      if (action?.mode === "create" && !onList) {
        void navigate("/pursuits/" + saved.id);
      }
    }
    setAction(null);
  }

  if (!user) return null;
  const create = () => setAction({ mode: "create" });
  return (
    <div className="workspace">
      <Sidebar user={user} pursuits={pursuits ?? []} create={create} />
      <main>
        <Breadcrumbs pursuits={pursuits ?? []} create={create} />
        <div className="page-content">
          <Outlet context={{ pursuits, loadFailed, retry: refresh, openDialog: setAction } satisfies WorkspaceContext} />
        </div>
      </main>
      {action && <PursuitDialog action={action} onCancel={() => setAction(null)} onSuccess={finish} />}
    </div>
  );
}
