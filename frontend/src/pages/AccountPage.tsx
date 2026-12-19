import { useEffect, useState } from "react";
import { Link } from "react-router";
import { displayDate, type TimelineItem } from "../api/repository";
import { useAuth } from "../auth/AuthContext";

export default function AccountPage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <section aria-labelledby="account-heading">
      <h1 id="account-heading">Profile</h1>
      <dl className="account-details">
        <div>
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>Account ID</dt>
          <dd>{user.id}</dd>
        </div>
        <div>
          <dt>Created</dt>
          <dd>
            <time dateTime={user.created_at}>
              {new Date(user.created_at).toLocaleDateString(undefined, {
                year: "numeric", month: "long", day: "numeric",
              })}
            </time>
          </dd>
        </div>
      </dl>
      <ReleaseTimeline />
    </section>
  );
}

function ReleaseTimeline() {
  const { api } = useAuth();
  const [items, setItems] = useState<TimelineItem[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api<TimelineItem[]>("/releases", { signal: controller.signal })
      .then(setItems)
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [api]);

  return <section className="repo profile-timeline">
    <h2>Release timeline</h2>
    {failed ? <p role="alert">Unable to load releases.</p> : !items ? <p>Loading releases…</p>
      : !items.length ? <p>Your achievements will appear here when you create a release.</p>
      : items.map(item => <article key={item.id} className="repo-row">
        <div className="repo-meta">
          <time dateTime={item.created_at}>{displayDate(item.created_at)}</time>
          <Link className="repo-link" to={`/pursuits/${item.pursuit_id}/releases`}>{item.pursuit_name}</Link>
          <code>{item.tag}</code>
        </div>
        <h3>{item.title}</h3>
        {item.notes && <p>{item.notes}</p>}
      </article>)}
  </section>;
}
