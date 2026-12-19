from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from sqlalchemy import select, update

from models import Commit, Milestone, Reflection
from test_pursuits import URL, account

INSIGHTS = "/api/v1/insights"


def test_report_scoping_and_milestone_dates(client):
    api, db = client
    assert api.get(INSIGHTS).status_code == 401
    alice = account(api, "alice@example.com")
    bob = account(api, "bob@example.com")
    api.headers.update(alice)
    assert api.get(INSIGHTS, params={"days": 10}).status_code == 422
    assert api.get(INSIGHTS, params={"timezone": "Invalid/Place"}).status_code == 422
    pid = api.post(URL, json={"name": "Reading"}).json()["id"]
    path = URL + "/" + pid
    api.post(path + "/reflections", json={"body": "Book notes"})
    api.post(path + "/commits", json={"title": "Chapter 1", "duration": 30})
    today = datetime.now(UTC).date()
    api.put(f"/api/v1/dashboard/{today}/reflection", json={"body": "Daily note"})
    goal = {"title": "Finish book", "checklist": [{"text": "Read", "done": True}]}
    mid = api.post(path + "/milestones", json=goal).json()["id"]
    goal_path = path + "/milestones/" + mid

    def stamp():
        return db.scalar(select(Milestone.completed_at).where(Milestone.id == UUID(mid)))

    original = stamp()
    assert original is not None
    assert api.put(goal_path, json={**goal, "title": "Revised title"}).is_success
    assert stamp() == original
    data = api.get(INSIGHTS).json()
    assert data["milestones"]["finished"][0]["title"] == "Revised title"
    assert {e["body"] for e in data["reflections"]} == {"Book notes", "Daily note"}
    scoped = api.get(INSIGHTS, params={"pursuit_id": pid}).json()
    assert [r["body"] for r in scoped["reflections"]] == ["Book notes"]
    assert api.get(INSIGHTS, params={"pursuit_id": pid}, headers=bob).status_code == 404
    other = api.get(INSIGHTS, headers=bob).json()
    assert not other["reflections"] and not other["pursuits"] and not other["milestones"]["finished"]
    assert other["period"]["current"]["commits"] == 0

    assert api.put(goal_path, json={"title": "Reopened"}).is_success
    assert stamp() is None
    assert api.get(INSIGHTS).json()["milestones"]["open_count"] == 1
    assert api.put(goal_path, json=goal).is_success
    assert stamp() is not None
    db.execute(update(Milestone).where(Milestone.id == UUID(mid)).values(completed_at=None))
    assert api.put(goal_path, json=goal).is_success
    stats = api.get(INSIGHTS).json()["milestones"]
    assert stats["undated_count"] == 1 and not stats["finished"]


def test_activity_windows_and_branch_attribution(client, monkeypatch):
    api, db = client
    api.headers.update(account(api, "alice@example.com"))
    monkeypatch.setattr("routes.insights.local_today", lambda zone: date(2026, 3, 10))
    pid = api.post(URL, json={"name": "Piano"}).json()["id"]
    path = URL + "/" + pid
    branch = api.post(path + "/branches", json={"name": "exp/morning"}).json()

    def log(utc, minutes, name="main", skills=None):
        result = api.post(path + "/commits", json={
            "title": "Practice", "duration": minutes, "branch": name, "skills": skills or [],
        }).json()
        db.execute(update(Commit).where(Commit.id == UUID(result["id"])).values(
            created_at=datetime.fromisoformat(utc).replace(tzinfo=UTC)
        ))

    # New York changes offset on March 8. The two seven-day windows meet at 05:00 UTC on March 4.
    log("2026-03-04T04:59", 15)
    log("2026-03-04T05:00", 20, skills=["Reading", "Timing"])
    log("2026-03-08T06:30", 10, branch["name"], ["timing"])
    log("2026-03-08T07:30", 30, branch["name"])
    log("2026-03-09T04:00", 40)
    log("2026-03-11T03:59", 5)
    log("2026-03-11T04:00", 999)
    api.post(path + "/branches/" + branch["id"] + "/finish", json={"state": "merged", "verdict": "adopted"})
    previous_day = datetime(2026, 3, 3, 12, tzinfo=UTC)
    api.post(path + "/milestones", json={"title": "Learn", "completed": True})
    db.execute(update(Milestone).where(Milestone.pursuit_id == UUID(pid)).values(
        created_at=previous_day - timedelta(days=1), completed_at=previous_day
    ))
    api.post(path + "/reflections", json={"body": "Older note"})
    db.execute(update(Reflection).where(Reflection.pursuit_id == UUID(pid)).values(created_at=previous_day))
    params = {"days": 7, "timezone": "America/New_York"}
    data = api.get(INSIGHTS, params=params).json()
    assert data["period"] == data["week"]
    assert data["period"]["current"] == {"minutes": 105, "commits": 5, "active_days": 4, "longest_streak": 3}
    assert data["period"]["previous"]["minutes"] == 15
    assert [row["current"]["minutes"] for row in data["trend"]] == [20, 0, 0, 0, 40, 40, 5]
    assert data["skills"][0] == {"name": "timing", "minutes": 30, "commits": 2}
    assert data["pattern"][6][0] == 2
    assert data["pattern"][1][3] == 1
    assert data["experiments"][0]["main"]["minutes"] == 65
    assert data["experiments"][0]["activity"]["minutes"] == 40
    assert data["experiments"][0]["verdict"] == "adopted"
    assert data["milestones"]["previous_count"] == 1
    assert not data["reflections"]
    for days, buckets in [(28, 4), (84, 12), (364, 13)]:
        longer = api.get(INSIGHTS, params={**params, "days": days}).json()
        assert len(longer["trend"]) == buckets
        assert longer["period"]["current"]["minutes"] == 120
        assert longer["week"] == data["week"]
        assert longer["reflections"][0]["body"] == "Older note"
        assert longer["milestones"]["finished"][0]["elapsed_days"] == 1
