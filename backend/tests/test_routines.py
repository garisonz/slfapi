from datetime import UTC, datetime, timedelta
from uuid import uuid4

from test_pursuits import URL, account

BOARD = "/api/v1/routines"


def setup(api):
    api.headers.update(account(api, "alice@example.com"))
    return URL + "/" + api.post(URL, json={"name": "Fitness"}).json()["id"]


def test_schedule_and_ownership(client):
    api, _ = client
    assert api.get(BOARD).status_code == 401
    bob = account(api, "bob@example.com")
    path = setup(api)
    root = path + "/routines"
    for fields in [
        {"title": " "}, {"weekly_target": 0}, {"weekly_target": 8}, {"rest_days": list(range(7))},
        {"rest_days": [7]}, {"rest_days": [0, 0]}, {"weekly_target": 6, "rest_days": [0, 5]},
        {"duration": 0}, {"skills": ["Timing"]}, {"pursuit_id": str(uuid4())},
    ]:
        assert api.post(root, json={"title": "Run", **fields}).status_code == 422
    item = api.post(root, json={"title": " Run ", "weekly_target": 4, "rest_days": [6]}).json()
    assert item["title"] == "Run" and item["weekly_target"] == 4
    detail = root + "/" + item["id"]
    day = api.get(BOARD).json()["today"]
    assert api.get(BOARD, headers=bob).json()["routines"] == []
    assert api.get(BOARD, params={"timezone": "Bad/Zone"}).status_code == 422
    assert api.post(root, headers=bob, json={"title": "New"}).status_code == 404
    assert api.put(detail, headers=bob, json={"title": "Edit"}).status_code == 404
    assert api.put(detail + "/status", headers=bob, json={"paused": True}).status_code == 404
    assert api.put(detail + "/checks/" + day, headers=bob).status_code == 404
    assert api.delete(detail, headers=bob).status_code == 404
    other = api.post(URL, json={"name": "Reading"}).json()["id"]
    assert api.get(BOARD, params={"pursuit_id": other}).json()["routines"] == []
    assert api.delete(URL + "/" + other + "/routines/" + item["id"]).status_code == 404
    assert api.put(detail, json={"title": "Stretch"}).json()["weekly_target"] is None
    assert api.delete(detail).status_code == 204
    assert not api.get(BOARD).json()["routines"]


def test_week_rollover_pause_and_rest(client, monkeypatch):
    api, _ = client
    root = setup(api)
    now = datetime(2026, 3, 7, 10, tzinfo=UTC)
    monkeypatch.setattr("routes.routines.local_now", lambda zone: now)
    item = api.post(root + "/routines", json={"title": "Stretch", "rest_days": [6]}).json()
    detail = root + "/routines/" + item["id"]
    checks = detail + "/checks/"
    assert api.put(checks + "2026-03-06").status_code == 409
    assert api.put(checks + "2026-03-07").json()["commit_hash"] is None
    assert api.get(root + "/commits").json() == []
    now += timedelta(days=1)
    assert api.put(checks + "2026-03-08").status_code == 409
    now += timedelta(days=1)
    board = api.get(BOARD).json()
    assert board["week_start"] == "2026-03-09"
    assert board["routines"][0]["checks"][0]["day"] == "2026-03-07"
    assert api.put(detail + "/status", json={"paused": True}).json()["paused"]
    assert api.put(checks + board["today"]).status_code == 409
    assert not api.put(detail + "/status", json={"paused": False}).json()["paused"]
    api.put(root, json={"name": "Fitness", "status": "paused"})
    assert api.put(checks + board["today"]).status_code == 409
    api.put(root, json={"name": "Fitness", "status": "active"})
    assert api.put(checks + board["today"]).is_success
    assert len(api.get(BOARD).json()["routines"][0]["checks"]) == 2


def test_automatic_commits_and_undo(client):
    api, _ = client
    bob = account(api, "bob@example.com")
    root = setup(api)
    api.post(root + "/branches", json={"name": "exp/morning"})
    schedule = {"title": "Run", "duration": 25, "weekly_target": 3, "skills": ["Endurance"]}
    detail = root + "/routines/" + api.post(root + "/routines", json=schedule).json()["id"]
    day = api.get(BOARD, params={"timezone": "Pacific/Kiritimati"}).json()["today"]
    check = detail + "/checks/" + day + "?timezone=Pacific%2FKiritimati"
    first = api.put(check).json()
    assert api.put(check).json() == first
    repo = api.get(root + "/repository").json()
    commit, = repo["commits"]
    assert commit["branch"] == "exp/morning" and commit["skills"] == ["Endurance"]
    assert commit["duration"] == 25 and commit["hash"] == first["commit_hash"]
    assert repo["routine_commit_ids"] == [commit["id"]]
    assert api.get("/api/v1/insights").json()["period"]["current"]["minutes"] == 25
    undo = detail + "/checks/" + first["id"]
    assert api.delete(undo, headers=bob).status_code == 404
    assert api.delete(undo).status_code == 204
    assert api.get(root + "/commits").json() == []
    assert api.put(check).is_success
    assert api.delete(undo).status_code == 404
    commit, = api.get(root + "/commits").json()
    assert api.delete(root + "/commits/" + commit["id"]).status_code == 204
    assert api.get(BOARD, params={"timezone": "Pacific/Kiritimati"}).json()["routines"][0]["checks"] == []
    assert api.put(check).is_success
    assert api.delete(detail).is_success
    assert len(api.get(root + "/commits").json()) == 1
    assert not api.get(root + "/repository").json()["routine_commit_ids"]
