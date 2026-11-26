"""Regression tests for the onboarding step-3 bug ("You already belong to a garage").

Root cause (mobile): after POST /garages succeeded, the session's `me` observer never saw the
new garage, so the app stayed on step 3 and a second tap re-sent POST /garages -> 409.
These tests pin the server contract the fixed client relies on.
"""

from uuid import UUID

from sqlalchemy import func, select

from app.core import db as dbmod
from app.models import Garage, Part
from tests.conftest import Api, make_owner, new_phone, register


def _count(model, **where):
    with dbmod._SessionLocal() as s:  # type: ignore[misc]
        stmt = select(func.count()).select_from(model)
        for k, v in where.items():
            stmt = stmt.where(getattr(model, k) == v)
        return s.scalar(stmt)


def _new_owner_without_garage(client) -> Api:
    tokens, _ = register(client)
    return Api(client, tokens["access_token"])


def _create_garage(api: Api, **extra) -> dict:
    r = api.post("/garages", {"name": "Sri Sai Bike Works", "city": "Gajuwaka", **extra})
    assert r.status_code == 201, r.text
    api.token = r.json()["access_token"]
    return r.json()


def test_new_user_creates_garage_and_onboarding_is_pending(client):
    api = _new_owner_without_garage(client)
    assert api.get("/me").json()["garage"] is None
    _create_garage(api)
    me = api.get("/me").json()
    assert me["user"]["role"] == "owner"
    assert me["garage"]["name"] == "Sri Sai Bike Works"
    assert me["garage"]["onboarding"] == {"completed": False, "parts_template_applied": False}


def test_exact_bug_flow_retry_does_not_duplicate_and_step3_completes(client):
    """Step 2 created the garage; the app (stale session) re-sends POST /garages on step 3."""
    api = _new_owner_without_garage(client)
    first = _create_garage(api)
    gid = first["garage"]["id"]
    retry = api.post("/garages", {"name": "Sri Sai Bike Works", "city": "Gajuwaka", "seed_parts_template": "2w_basic"})
    assert retry.status_code == 409 and retry.json()["code"] == "garage.already_set_up"
    assert _count(Garage) == 1  # no duplicate garage
    # Fixed client: refresh session, see the existing garage, run only the pending step.
    me = api.get("/me").json()
    assert me["garage"]["id"] == gid and me["garage"]["onboarding"]["completed"] is False
    r = api.post("/garage/parts-template", {"template": "2w_basic"})
    assert r.status_code == 200, r.text
    assert r.json()["added"] == 20 and r.json()["skipped"] == 0
    assert r.json()["garage"]["onboarding"] == {"completed": True, "parts_template_applied": True}
    assert _count(Part, garage_id=UUID(gid)) == 20


def test_refresh_token_recovers_session_when_create_response_was_lost(client):
    """If the 201 never reached the phone, the old access token is revoked (token_version bump);
    refreshing yields a token that carries the existing garage instead of creating another."""
    tokens, _ = register(client)
    api = Api(client, tokens["access_token"])
    api.post("/garages", {"name": "Lost Response Motors", "city": "Guntur"})  # response 'lost'
    assert api.get("/me").status_code == 401
    r = client.post("/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert r.status_code == 200 and r.json()["garage"]["name"] == "Lost Response Motors"
    api.token = r.json()["access_token"]
    assert api.get("/me").json()["garage"]["onboarding"]["completed"] is False
    assert _count(Garage) == 1


def test_repeated_seeding_is_idempotent_and_keeps_owner_edits(owner: Api):
    own = owner.post("/parts", {"name": "engine OIL", "sale_price_paise": 45000, "opening_stock": "3"}).json()
    r1 = owner.post("/garage/parts-template", {}).json()
    assert r1["added"] == 19 and r1["skipped"] == 1  # case-insensitive match on existing part
    r2 = owner.post("/garage/parts-template", {}).json()
    assert r2["added"] == 0 and r2["skipped"] == 20
    parts = owner.get("/parts").json()["items"]
    assert len(parts) == 20
    names = [p["name"].lower() for p in parts]
    assert len(names) == len(set(names))
    mine = next(p for p in parts if p["id"] == own["id"])
    assert mine["sale_price_paise"] == 45000 and float(mine["stock_qty"]) == 3  # untouched


def test_seed_during_creation_then_repeat_adds_nothing(client):
    api = _new_owner_without_garage(client)
    _create_garage(api, seed_parts_template="2w_basic")
    assert api.get("/me").json()["garage"]["onboarding"] == {"completed": True, "parts_template_applied": True}
    assert api.post("/garage/parts-template", {}).json()["added"] == 0
    assert len(api.get("/parts").json()["items"]) == 20


def test_skip_parts_completes_onboarding_without_parts(client):
    api = _new_owner_without_garage(client)
    _create_garage(api)
    r = api.patch("/garage", {"onboarding_complete": True})
    assert r.status_code == 200, r.text
    assert r.json()["onboarding"] == {"completed": True, "parts_template_applied": False}
    assert api.get("/parts").json()["items"] == []
    # later the owner can still add the starter parts
    assert api.post("/garage/parts-template", {}).json()["added"] == 20


def test_completed_onboarding_is_reported_for_returning_owner(client):
    api = _new_owner_without_garage(client)
    _create_garage(api)
    api.patch("/garage", {"onboarding_complete": True})
    # a fresh login (app reopened) sees a completed garage -> client goes to the dashboard
    me = api.get("/me").json()
    assert me["garage"]["onboarding"]["completed"] is True


def test_legacy_garage_with_parts_counts_as_onboarded(owner: Api):
    owner.post("/parts", {"name": "Clutch plate", "sale_price_paise": 90000})
    assert owner.get("/me").json()["garage"]["onboarding"]["completed"] is True


def test_mechanic_reopening_onboarding(client, owner: Api):
    phone = new_phone()
    assert owner.post("/staff", {"phone": phone, "name": "Suresh", "role": "mechanic", "password": "mechanic-pass"}).status_code == 201
    mech = Api(client, client.post("/v1/auth/login", json={"phone": phone, "password": "mechanic-pass"}).json()["access_token"])
    me = mech.get("/me").json()
    assert me["garage"] is not None and me["user"]["role"] == "mechanic"
    r = mech.post("/garages", {"name": "Mechanic Garage", "city": "Guntur"})
    assert r.status_code == 409 and r.json()["code"] == "garage.already_set_up"
    assert mech.post("/garage/parts-template", {}).status_code == 403
    assert mech.patch("/garage", {"onboarding_complete": True}).status_code == 403
    assert _count(Garage) == 1


def test_seeding_is_garage_isolated(client):
    a = make_owner(client, "Garage A")
    b = make_owner(client, "Garage B")
    a.post("/garage/parts-template", {})
    assert len(a.get("/parts").json()["items"]) == 20
    assert b.get("/parts").json()["items"] == []
    assert b.get("/me").json()["garage"]["onboarding"]["completed"] is False
    b.post("/garage/parts-template", {})
    a_ids = {p["id"] for p in a.get("/parts").json()["items"]}
    b_ids = {p["id"] for p in b.get("/parts").json()["items"]}
    assert len(b_ids) == 20 and not (a_ids & b_ids)
    # A's token can never read B's parts
    some_b = next(iter(b_ids))
    assert a.get(f"/parts/{some_b}").status_code == 404
    assert _count(Garage) == 2
