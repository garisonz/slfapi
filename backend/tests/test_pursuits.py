from uuid import uuid4

URL = "/api/v1/pursuits"


def account(api, email):
    credentials = {"email": email, "password": "local-test-password"}
    assert api.post("/api/v1/auth/signup", json=credentials).status_code == 201
    token = api.post("/api/v1/auth/login", json=credentials).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_pursuits_crud(client):
    api, _ = client
    headers = account(api, "alice@example.com")
    created = api.post(URL, headers=headers, json={"name": "  Piano  "})
    assert created.status_code == 201
    pursuit = created.json()
    assert pursuit["name"] == "Piano"
    assert pursuit["status"] == "active"
    assert pursuit["objective"] == "" and pursuit["skills"] == []
    assert "user_id" not in pursuit
    item = f"{URL}/{pursuit['id']}"
    assert api.get(item, headers=headers).json() == pursuit
    assert api.get(URL, headers=headers).json() == [pursuit]
    for state in ("paused", "completed", "archived"):
        payload = {
            "name": "Jazz piano", "objective": "Learn ten songs",
            "status": state, "skills": [" Rhythm ", "Chords", "rhythm"],
        }
        updated = api.put(item, headers=headers, json=payload)
        assert updated.json() == {**pursuit, **payload, "skills": ["Rhythm", "Chords"]}
        assert api.get(item, headers=headers).json() == updated.json()
    assert api.delete(item, headers=headers).status_code == 204
    assert api.get(item, headers=headers).status_code == 404
    assert api.get(URL, headers=headers).json() == []


def test_pursuits_are_private(client):
    api, _ = client
    alice = account(api, "alice@example.com")
    bob = account(api, "bob@example.com")
    pursuit = api.post(URL, headers=alice, json={"name": "Writing"}).json()
    item = f"{URL}/{pursuit['id']}"
    assert api.get(URL, headers=bob).json() == []
    for method in ("GET", "PUT", "DELETE"):
        assert api.request(method, item, headers=bob, json={"name": "Other"}).status_code == 404
    assert api.get(item, headers=alice).json() == pursuit
    assert api.post("/api/v1/auth/logout", headers=alice).status_code == 204
    for method, path in (("GET", URL), ("POST", URL), ("GET", item), ("PUT", item), ("DELETE", item)):
        assert api.request(method, path, headers=alice, json={"name": "Other"}).status_code == 401
        assert api.request(method, path, json={"name": "Other"}).status_code == 401


def test_invalid_pursuits(client):
    api, _ = client
    headers = account(api, "alice@example.com")
    for invalid in (
        {"name": "  "}, {"name": "a" * 121}, {"objective": "x" * 2001}, {"status": "unknown"},
        {"skills": [" "]}, {"skills": ["a,b"]}, {"skills": ["s" * 61]}, {"skills": ["a"] * 31},
        {"user_id": str(uuid4())},
    ):
        payload = {"name": "Reading", **invalid}
        assert api.post(URL, headers=headers, json=payload).status_code == 422
    assert api.get(URL, headers=headers).json() == []
