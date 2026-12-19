from test_pursuits import URL, account

DASHBOARD = "/api/v1/dashboard"
DAY = DASHBOARD + "/2026-12-19"


def test_daily_plan(client):
    api, _ = client
    assert api.get(DASHBOARD).status_code == 401
    assert api.get(DAY).status_code == 401
    alice = account(api, "alice@example.com")
    bob = account(api, "bob@example.com")
    api.headers.update(alice)
    blank = {"focus": [], "reflection": ""}
    assert api.get(DAY).json() == blank
    assert api.post(DAY + "/focus", json={"title": "   "}).status_code == 422
    items = []
    for i in range(8):
        result = api.post(DAY + "/focus", json={"title": f" Practice {i} "})
        assert result.status_code == 201
        items.append(result.json())
    assert items[0]["title"] == "Practice 0"
    first = DAY + "/focus/" + items[0]["id"]
    for done in (True, False, True):
        items[0]["done"] = done
        assert api.patch(first, json={"done": done}).json() == items[0]
    for text in ("A thought", "Revised"):
        assert api.put(DAY + "/reflection", json={"body": text}).is_success
    assert api.get(DAY, headers=bob).json() == blank
    assert api.get(DASHBOARD + "/2026-12-20").json() == blank
    assert api.delete(first.replace("12-19", "12-20")).status_code == 404
    assert api.patch(first, headers=bob, json={"done": False}).status_code == 404
    assert api.delete(first, headers=bob).status_code == 404
    assert api.get(DAY).json() == {"focus": items, "reflection": "Revised"}
    assert api.delete(first).status_code == 204
    assert api.put(DAY + "/reflection", json={"body": ""}).is_success
    assert api.get(DAY).json() == {"focus": items[1:], "reflection": ""}


def test_overview(client):
    api, _ = client
    alice = account(api, "alice@example.com")
    bob = account(api, "bob@example.com")
    api.headers.update(alice)

    def create(name, status="active"):
        return URL + "/" + api.post(URL, json={"name": name, "status": status}).json()["id"]

    piano = create("Piano")
    create("Reading")
    old = create("Old", "archived")
    api.post(piano + "/branches", json={"name": "exp/morning"})
    for path in (piano, old):
        api.post(path + "/commits", json={"title": "Practice", "duration": 10})
        api.post(path + "/issues", json={"title": "Timing", "severity": "low"})
        api.post(path + "/milestones", json={"title": "Recital", "target_date": "2030-01-01"})
    api.post(piano + "/issues", json={"title": "Urgent", "severity": "critical"})
    api.post(piano + "/issues", json={"title": "Resolved", "closed": True})
    api.post(piano + "/milestones", json={"title": "Undated"})
    api.post(piano + "/milestones", json={"title": "Done", "target_date": "2028-01-01", "completed": True})
    api.post(piano + "/milestones", json={"title": "Rehearsal", "target_date": "2029-01-01"})
    assert api.get(DASHBOARD, headers=bob).json() == {
        "pursuits": [], "activity": [], "issues": [], "milestones": []
    }
    data = api.get(DASHBOARD).json()
    assert [p["name"] for p in data["pursuits"]] == ["Piano", "Reading"]
    assert data["pursuits"][0]["active_branch"] == "exp/morning"
    assert data["pursuits"][0]["last_commit"] == "Practice"
    assert data["pursuits"][1]["last_activity"] is None
    assert [a["duration"] for a in data["activity"]] == [10, 10]
    assert [m["title"] for m in data["milestones"]] == ["Rehearsal", "Recital"]
    assert [i["title"] for i in data["issues"]] == ["Urgent", "Timing"]
