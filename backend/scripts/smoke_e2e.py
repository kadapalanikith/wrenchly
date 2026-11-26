"""Live end-to-end smoke test against a running API (not the pytest TestClient).

Usage:  python scripts/smoke_e2e.py [base_url]     (default http://127.0.0.1:8000)
Creates a fresh owner + garage each run (random phone numbers) in the dev database.
"""

import random
import sys
import time

import httpx

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
c = httpx.Client(base_url=BASE + "/v1", timeout=20)


def wait_ready():
    for _ in range(40):
        try:
            if httpx.get(BASE + "/readyz", timeout=2).status_code == 200:
                return
        except httpx.HTTPError:
            pass
        time.sleep(0.5)
    raise SystemExit("API not ready")


def ok(r: httpx.Response, code=200):
    if r.status_code != code:
        raise SystemExit(f"FAIL {r.request.method} {r.request.url.path} -> {r.status_code} {r.text}")
    return r.json() if r.content else None


def step(msg):
    print(f"  ✓ {msg}")


wait_ready()
phone = f"9{random.randint(100000000, 999999999)}"
tok = ok(c.post("/auth/register", json={"phone": phone, "name": "Smoke Owner", "password": "smoke-test-pass"}), 201)
step("register")
tok = ok(c.post("/auth/login", json={"phone": phone, "password": "smoke-test-pass"}))
step("login")
c.headers["Authorization"] = f"Bearer {tok['access_token']}"
g = ok(c.post("/garages", json={"name": "Smoke Bike Works", "city": "Vijayawada", "seed_parts_template": "2w_basic"}), 201)
c.headers["Authorization"] = f"Bearer {g['access_token']}"
step("create garage (+20 template parts)")
oil = next(p for p in ok(c.get("/parts"))["items"] if p["name"] == "Engine oil")
ok(c.patch(f"/parts/{oil['id']}", json={"sale_price_paise": 42000, "reorder_level": "2"}))
ok(c.post("/stock-in", json={"items": [{"part_id": oil["id"], "qty": "5", "unit_cost_paise": 30000}]}), 201)
step("price + stock-in engine oil")
cust = ok(c.post("/customers", json={"phone": f"8{random.randint(100000000, 999999999)}", "name": "Ravi Kumar"}), 201)
step("add customer")
model = ok(c.get("/catalog/vehicle-models", params={"q": "Classic"}))["items"][0]
reg = f"AP{random.randint(10, 39)}AB{random.randint(1000, 9999)}"
v = ok(c.post("/vehicles", json={"reg_no": reg, "customer_id": cust["id"], "vehicle_model_id": model["id"], "odometer_km": 18240}), 201)
step(f"add vehicle {v['reg_display']}")
job = ok(c.post("/jobs", json={"vehicle_id": v["id"], "complaints": "Brake noise, oil change due", "odometer_km": 19000}), 201)
jid = job["id"]
step(f"create job #{job['job_no']}")
ok(c.post(f"/jobs/{jid}/items", json={"kind": "part", "part_id": oil["id"], "qty": "1"}), 201)
job = ok(c.post(f"/jobs/{jid}/items", json={"kind": "labour", "description": "Labour", "unit_price_paise": 50000}), 201)
assert job["totals"]["total_paise"] == 92000, job["totals"]
step("add part + labour, estimate ₹920")
for to in ("in_progress", "ready"):
    job = ok(c.post(f"/jobs/{jid}/transition", json={"to": to}))
step("status → in_progress → ready")
inv = ok(c.post(f"/jobs/{jid}/invoice", json={"invoice_discount": {"type": "amount", "value": "2000"}}), 201)
assert inv["total_paise"] == 90000
step(f"bill {inv['invoice_no']} = ₹900")
inv = ok(c.post(f"/invoices/{inv['id']}/payments", json={"amount_paise": 90000, "method": "upi"}), 201)
assert inv["status"] == "paid"
ok(c.post(f"/jobs/{jid}/transition", json={"to": "delivered"}))
step("payment recorded, delivered")
share = ok(c.post(f"/invoices/{inv['id']}/share"))
page = httpx.get(share["url"])
assert page.status_code == 200 and "₹900" in page.text
step("share link + public bill page")
d = ok(c.get("/dashboard/today"))
assert d["collected_total_paise"] == 90000 and d["delivered_today"] == 1
step("dashboard reflects real records")
assert float(ok(c.get(f"/parts/{oil['id']}"))["stock_qty"]) == 4
step("stock 5 → 4 after job")
dr = ok(c.post("/voice/drafts", json={"duration_s": 8}), 201)
ok(c.post(f"/voice/drafts/{dr['draft_id']}/submit", json={"dev_transcript": f"{reg} engine oil changed, labour 300 rupees"}), 202)
for _ in range(20):
    draft = ok(c.get(f"/voice/drafts/{dr['draft_id']}"))
    if draft["status"] in ("ready", "failed"):
        break
    time.sleep(0.3)
assert draft["status"] == "ready", draft
assert draft["draft"]["vehicle"]["matched_vehicle_id"] == v["id"]
step("voice draft (typed transcript) extracted and matched to the bike — not saved until confirm")
print("SMOKE OK")
