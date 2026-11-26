"""Replays the mobile onboarding call sequence against a running API (live HTTP, dev database).

Covers the exact sequence from the Android bug report and the fixed client's behaviour:
  1. register -> /me has no garage                       (route: create-garage)
  2. step 2 "Create garage" -> POST /garages (no seed)    -> signIn(new tokens) -> /me
     -> garage present, onboarding.completed=false        (route: parts-setup = step 3)
  3. stale-client replay: POST /garages again             -> 409 garage.already_set_up
     -> fixed client calls refreshSession() (/me) instead of showing the error
  4. step 3 "Add these parts" -> POST /garage/parts-template -> 20 added, completed=true (route: app)
  5. repeat tap -> 0 added, still 20 parts
  6. second owner uses "Skip" -> PATCH /garage {onboarding_complete} -> completed, 0 parts
Usage: python scripts/verify_onboarding_flow.py [base_url]
"""

import random
import sys
import time

import httpx

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")


def wait_ready():
    for _ in range(60):
        try:
            if httpx.get(BASE + "/readyz", timeout=2).status_code == 200:
                return
        except httpx.HTTPError:
            pass
        time.sleep(0.5)
    raise SystemExit("API not ready")


def route(me: dict) -> str:  # mirrors mobile/src/lib/onboarding.ts sessionRoute()
    if not me["garage"]:
        return "create-garage"
    ob = me["garage"].get("onboarding")
    if me["user"]["role"] == "owner" and ob and not ob["completed"]:
        return "parts-setup"
    return "app"


def check(cond, msg):
    if not cond:
        raise SystemExit(f"FAIL: {msg}")
    print(f"  ✓ {msg}")


def new_owner(c: httpx.Client) -> str:
    phone = f"9{random.randint(100000000, 999999999)}"
    t = c.post("/auth/register", json={"phone": phone, "name": "Onboarding Check", "password": "onboarding-pass"}).json()
    c.headers["Authorization"] = f"Bearer {t['access_token']}"
    return phone


wait_ready()
c = httpx.Client(base_url=BASE + "/v1", timeout=20)
new_owner(c)
check(route(c.get("/me").json()) == "create-garage", "new user -> onboarding steps 1-2")

r = c.post("/garages", json={"name": "Flow Check Motors", "city": "Gajuwaka", "ui_language": "en"})
check(r.status_code == 201, "step 2 'Create garage' creates the garage once")
c.headers["Authorization"] = f"Bearer {r.json()['access_token']}"   # signIn(new tokens)
me = c.get("/me").json()                                               # refreshSession()
check(route(me) == "parts-setup", "session shows the existing garage -> step 3 only")
gid = me["garage"]["id"]

replay = c.post("/garages", json={"name": "Flow Check Motors", "city": "Gajuwaka", "seed_parts_template": "2w_basic"})
check(replay.status_code == 409 and replay.json()["code"] == "garage.already_set_up", "stale replay is rejected (no duplicate garage)")
me = c.get("/me").json()
check(me["garage"]["id"] == gid and route(me) == "parts-setup", "client recovers via refreshSession, same garage, still step 3")

add = c.post("/garage/parts-template", json={"template": "2w_basic"}).json()
check(add["added"] == 20 and add["garage"]["onboarding"]["completed"], "'Add these parts' adds 20 parts and completes onboarding")
check(route(c.get("/me").json()) == "app", "completed onboarding -> dashboard")
again = c.post("/garage/parts-template", json={"template": "2w_basic"}).json()
check(again["added"] == 0 and len(c.get("/parts").json()["items"]) == 20, "repeat tap adds nothing (still 20 parts)")

c2 = httpx.Client(base_url=BASE + "/v1", timeout=20)
new_owner(c2)
r = c2.post("/garages", json={"name": "Skip Check Motors", "city": "Guntur"})
c2.headers["Authorization"] = f"Bearer {r.json()['access_token']}"
sk = c2.patch("/garage", json={"onboarding_complete": True})
check(sk.status_code == 200 and sk.json()["onboarding"]["completed"], "'Skip' completes onboarding")
check(route(c2.get("/me").json()) == "app" and c2.get("/parts").json()["items"] == [], "skip -> dashboard with no parts")
check(not ({p["id"] for p in c2.get("/parts").json()["items"]} & {p["id"] for p in c.get("/parts").json()["items"]}), "garages' parts stay separate")
print("ONBOARDING FLOW OK")
