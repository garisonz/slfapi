import re

from test_pursuits import URL, account


def test_repository_workflow(client):
    api, _ = client
    api.headers.update(account(api, "alice@example.com"))
    root = URL + "/" + api.post(URL, json={"name": "Music"}).json()["id"]

    def post(path, **fields):
        result = api.post(root + path, json=fields)
        assert result.is_success, result.text
        return result.json()

    def repo():
        result = api.get(root + "/repository")
        assert result.status_code == 200
        return result.json()

    assert repo()["active_branch"] == "main"
    assert api.put(root + "/readme", json={"readme": "# Purpose", "skills": ["Piano"]}).is_success
    assert repo()["readme"] == "# Purpose"
    assert api.get(root).json()["skills"] == ["Piano"]
    goal = post("/milestones", title="Recital", target_date="2030-04-01", checklist=[{"text": "Perform"}])
    goal_path = root + "/milestones/" + goal["id"]
    assert api.post(goal_path + "/release").status_code == 409
    issue = post("/issues", title="Tempo", severity="high", milestone_id=goal["id"])
    assert api.put(root + "/issues/" + issue["id"], json={
        "title": "Tempo", "severity": "high", "closed": True, "milestone_id": goal["id"]
    }).json()["closed"]
    branch = post("/branches", name="exp/morning")
    assert repo()["active_branch"] == branch["name"]
    fields = dict(title="Practiced", duration=30, branch=branch["name"], milestone_ids=[goal["id"]],
                  skills=["Piano"], notes="Slow scales")
    commit = post("/commits", **fields)
    assert re.fullmatch("[a-f0-9]{7}", commit["hash"])
    item = root + "/commits/" + commit["id"]
    assert api.get(item).json() == commit
    assert api.put(item, json={**fields, "duration": 45}).json()["hash"] == commit["hash"]
    assert repo()["commits"][0]["duration"] == 45
    post("/branches/" + branch["id"] + "/finish", state="merged", verdict="partial")
    assert repo()["active_branch"] == "main"
    assert repo()["commits"][0]["branch"] == branch["name"]
    assert api.post(root + "/commits", json=fields).status_code == 422
    assert api.put(root + "/branch", json={"name": branch["name"]}).status_code == 422
    another = post("/branches", name="exp/night")
    assert api.put(root + "/branch", json={"name": "main"}).is_success
    post("/branches/" + another["id"] + "/finish", state="archived", verdict="abandoned")
    assert api.put(goal_path, json={"title": "Recital", "checklist": [
        {"text": "Perform", "done": True}
    ]}).json()["completed"]
    post("/releases", title="First song", tag="v1.0")
    assert api.post(goal_path + "/release").json()["tag"] == "v2.0"
    assert api.post(goal_path + "/release").status_code == 409
    assert api.post(root + "/releases", json={"title": "Duplicate", "tag": "v1.0"}).status_code == 409
    assert len(api.get("/api/v1/releases").json()) == 2
    note = post("/reflections", body="Practice", kind="idea")
    post("/reflections", parent_id=note["id"], body="Reply")
    data = repo()
    assert len(data["reflections"]) == 2 and data["issues"][0]["closed"]
    assert len(data["releases"]) == 2
    assert api.delete(item).status_code == 204
    assert repo()["commits"] == []
    assert api.delete(root).status_code == 204
    assert api.get("/api/v1/releases").json() == []


def test_repository_boundaries(client):
    api, _ = client
    alice = account(api, "alice@example.com")
    bob = account(api, "bob@example.com")
    api.headers.update(alice)
    first, second = [URL + "/" + api.post(URL, json={"name": n}).json()["id"] for n in ["A", "B"]]
    goal = api.post(first + "/milestones", json={"title": "Goal"}).json()["id"]
    note = api.post(first + "/reflections", json={"body": "Private"}).json()["id"]
    branch = api.post(first + "/branches", json={"name": "exp/one"}).json()["id"]
    assert api.post(first + "/branches", json={"name": "main"}).status_code == 422
    fields = {"title": "Work", "duration": 10}
    commit = api.post(first + "/commits", json=fields).json()["id"]
    path = "/commits/" + commit
    assert api.delete(second + path).status_code == 404
    assert api.post(second + "/commits", json={**fields, "milestone_ids": [goal]}).status_code == 404
    assert api.post(second + "/issues", json={"title": "Issue", "milestone_id": goal}).status_code == 404
    assert api.post(second + "/reflections", json={"body": "Reply", "parent_id": note}).status_code == 404
    assert api.post(second + "/branches/" + branch + "/finish", json={
        "state": "merged", "verdict": "adopted"
    }).status_code == 404
    assert api.post(first + "/releases", json={"title": "Private", "tag": "v1"}).is_success
    api.headers.update(bob)
    assert api.get("/api/v1/releases").json() == []
    for method, suffix, payload in [
        ("GET", "/repository", {}), ("GET", path, {}), ("DELETE", path, {}),
        ("POST", "/commits", fields), ("PUT", path, fields), ("PUT", "/readme", {"readme": "Attack"}),
    ]:
        assert api.request(method, first + suffix, json=payload).status_code == 404
    api.headers.clear()
    assert api.get(first + "/repository").status_code == 401
    assert api.get(first + path, headers=alice).status_code == 200
