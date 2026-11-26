from decimal import Decimal

from tests.conftest import Api, make_owner, new_phone, register


def _bike(api: Api, reg="AP 39 AB 1234", phone=None, name="Ravi Kumar", model_q="Classic"):
    models = api.get("/catalog/vehicle-models", params={"q": model_q}).json()["items"]
    r = api.post("/vehicles", {"reg_no": reg, "customer": {"phone": phone or new_phone(), "name": name},
                               "vehicle_model_id": models[0]["id"], "odometer_km": 18240})
    assert r.status_code == 201, r.text
    return r.json()


def _part(api: Api, name="Engine oil", price=42000, stock="5", reorder="2"):
    r = api.post("/parts", {"name": name, "sale_price_paise": price, "purchase_price_paise": price // 2,
                            "opening_stock": stock, "reorder_level": reorder, "unit": "litre"})
    assert r.status_code == 201, r.text
    return r.json()


# ---------------- auth ----------------

def test_register_login_refresh_logout(client):
    tokens, phone = register(client, password="correct-horse")
    assert tokens["garage"] is None
    bad = client.post("/v1/auth/login", json={"phone": phone, "password": "wrong-pass"})
    assert bad.status_code == 401 and bad.json()["code"] == "auth.bad_credentials"
    ok = client.post("/v1/auth/login", json={"phone": phone, "password": "correct-horse"})
    assert ok.status_code == 200
    rt = ok.json()["refresh_token"]
    r1 = client.post("/v1/auth/refresh", json={"refresh_token": rt})
    assert r1.status_code == 200
    # reuse of a rotated token revokes the whole family
    assert client.post("/v1/auth/refresh", json={"refresh_token": rt}).status_code == 401
    assert client.post("/v1/auth/refresh", json={"refresh_token": r1.json()["refresh_token"]}).status_code == 401


def test_duplicate_registration_and_validation(client):
    _, phone = register(client)
    r = client.post("/v1/auth/register", json={"phone": phone, "name": "X", "password": "another-pass"})
    assert r.status_code == 409
    r = client.post("/v1/auth/register", json={"phone": "123", "name": "X", "password": "short"})
    assert r.status_code == 422 and r.json()["code"] == "validation.failed"


def test_lockout_after_failed_logins(client):
    _, phone = register(client, password="right-password")
    for _ in range(5):
        client.post("/v1/auth/login", json={"phone": phone, "password": "nope-nope"})
    r = client.post("/v1/auth/login", json={"phone": phone, "password": "right-password"})
    assert r.status_code == 429


def test_requires_auth_and_garage(client):
    assert client.get("/v1/me").status_code == 401
    assert client.get("/v1/jobs", headers={"Authorization": "Bearer junk"}).status_code == 401
    tokens, _ = register(client)
    api = Api(client, tokens["access_token"])
    r = api.get("/jobs")
    assert r.status_code == 409 and r.json()["code"] == "garage.not_set_up"


def test_garage_onboarding_with_gstin_and_template(client):
    tokens, _ = register(client)
    api = Api(client, tokens["access_token"])
    assert api.post("/garages", {"name": "A1 Motors", "city": "Guntur", "gstin": "BADGSTIN"}).status_code == 422
    r = api.post("/garages", {"name": "A1 Motors", "city": "Guntur", "seed_parts_template": "2w_basic"})
    assert r.status_code == 201
    api.token = r.json()["access_token"]
    me = api.get("/me").json()
    assert me["user"]["role"] == "owner" and me["garage"]["name"] == "A1 Motors"
    parts = api.get("/parts").json()["items"]
    assert len(parts) == 20 and all(p["sale_price_paise"] == 0 for p in parts)


# ---------------- core lifecycle ----------------

def test_full_job_lifecycle(owner: Api):
    bike = _bike(owner)
    oil = _part(owner, "Engine oil", 42000, stock="5")
    shoe = _part(owner, "Brake shoe", 35000, stock="1", reorder="1")
    # Lookup by plate as typed in a different format
    found = owner.get("/vehicles", params={"reg_no": "ap39ab1234"}).json()["items"]
    assert found[0]["id"] == bike["id"] and found[0]["reg_display"] == "AP 39 AB 1234"

    r = owner.post("/jobs", {"vehicle_id": bike["id"], "complaints": "Brake noise, oil change due", "odometer_km": 19000,
                             "items": [{"kind": "part", "part_id": oil["id"], "qty": "1"}]})
    assert r.status_code == 201, r.text
    job = r.json()
    assert job["job_no"] == 1 and job["status"] == "open" and job["totals"]["total_paise"] == 42000
    jid = job["id"]
    job = owner.post(f"/jobs/{jid}/items", {"kind": "part", "part_id": shoe["id"], "qty": "1"}).json()
    job = owner.post(f"/jobs/{jid}/items", {"kind": "labour", "description": "Labour", "unit_price_paise": 50000}).json()
    assert job["totals"]["total_paise"] == 127000

    # stock: oil 5-1=4, shoe 1-1=0 (low stock)
    assert Decimal(owner.get(f"/parts/{oil['id']}").json()["stock_qty"]) == 4
    assert owner.get(f"/parts/{shoe['id']}").json()["low_stock"] is True

    # invalid transition, then valid ones
    bad = owner.post(f"/jobs/{jid}/transition", {"to": "delivered"})
    assert bad.status_code == 409
    assert owner.post(f"/jobs/{jid}/transition", {"to": "in_progress"}).json()["status"] == "in_progress"
    assert owner.post(f"/jobs/{jid}/transition", {"to": "ready"}).json()["status"] == "ready"
    assert owner.post(f"/jobs/{jid}/transition", {"to": "delivered"}).json()["code"] == "job.needs_bill"

    # estimate share + preview with discount
    share = owner.post(f"/jobs/{jid}/estimate/share").json()
    assert share["url"].startswith("http") and "₹1,270" in share["whatsapp_text"]
    prev = owner.post(f"/jobs/{jid}/invoice/preview", {"invoice_discount": {"type": "amount", "value": "7000"}}).json()
    assert prev["total_paise"] == 120000

    inv = owner.post(f"/jobs/{jid}/invoice", {"invoice_discount": {"type": "amount", "value": "7000"}})
    assert inv.status_code == 201, inv.text
    inv = inv.json()
    assert inv["invoice_no"].startswith("INV/") and inv["total_paise"] == 120000 and inv["doc_kind"] == "bill_of_supply"
    assert sum(ln["line_total_paise"] for ln in inv["lines"]) == 120000
    assert owner.post(f"/jobs/{jid}/invoice", {}).status_code == 409  # one bill per job
    # items are frozen once billed; the bill is an immutable snapshot
    frozen = owner.post(f"/jobs/{jid}/items", {"kind": "labour", "description": "Wash", "unit_price_paise": 10000})
    assert frozen.status_code == 409 and frozen.json()["code"] == "job.billed"
    assert owner.get(f"/invoices/{inv['id']}").json()["total_paise"] == 120000

    # payments: partial, overpay blocked, then full
    p1 = owner.post(f"/invoices/{inv['id']}/payments", {"amount_paise": 70000, "method": "cash"}).json()
    assert p1["status"] == "partially_paid" and p1["due_paise"] == 50000
    over = owner.post(f"/invoices/{inv['id']}/payments", {"amount_paise": 60000, "method": "upi"})
    assert over.status_code == 422 and over.json()["code"] == "payment.exceeds_due"
    dues = owner.get("/dues").json()
    assert dues["total_paise"] == 50000 and "₹500" in dues["items"][0]["whatsapp_text"]
    p2 = owner.post(f"/invoices/{inv['id']}/payments", {"amount_paise": 50000, "method": "upi"}).json()
    assert p2["status"] == "paid"

    assert owner.post(f"/jobs/{jid}/transition", {"to": "delivered"}).json()["status"] == "delivered"

    # share bill + public page renders without auth
    sh = owner.post(f"/invoices/{inv['id']}/share").json()
    path = sh["url"].split("8000", 1)[1]
    page = owner.c.get(path)
    assert page.status_code == 200 and "₹1,200" in page.text and "AP 39 AB 1234" in page.text
    assert owner.c.get("/public/i/not-a-real-token").status_code == 404

    # dashboard numbers come from records
    d = owner.get("/dashboard/today").json()
    assert d["collected_total_paise"] == 120000 and d["collected_paise_by_method"] == {"cash": 70000, "upi": 50000}
    assert d["delivered_today"] == 1 and d["dues_total_paise"] == 0 and d["invoices_issued"] == 1
    assert d["low_stock_count"] == 1 and any(a["action"] == "invoice.issue" for a in d["recent_activity"])

    # reminder auto-created from the bill
    rem = owner.get("/reminders", params={"status": "pending"}).json()["items"]
    assert len(rem) == 1 and rem[0]["reg_no"] == "AP39AB1234"
    assert "general service" in owner.post(f"/reminders/{rem[0]['id']}/share").json()["text"]

    # history
    hist = owner.get(f"/vehicles/{bike['id']}/history").json()["items"]
    assert hist[0]["job_no"] == 1


def test_inventory_ledger_consistency(owner: Api):
    bike = _bike(owner)
    oil = _part(owner, stock="3")
    jid = owner.post("/jobs", {"vehicle_id": bike["id"], "complaints": "Oil"}).json()["id"]
    job = owner.post(f"/jobs/{jid}/items", {"kind": "part", "part_id": oil["id"], "qty": "2"}).json()
    item_id = job["items"][0]["id"]
    owner.patch(f"/jobs/{jid}/items/{item_id}", {"qty": "1"})
    assert Decimal(owner.get(f"/parts/{oil['id']}").json()["stock_qty"]) == 2
    owner.delete(f"/jobs/{jid}/items/{item_id}")
    assert Decimal(owner.get(f"/parts/{oil['id']}").json()["stock_qty"]) == 3
    # consuming more than stock is allowed (PRD E2) with a warning
    job = owner.post(f"/jobs/{jid}/items", {"kind": "part", "part_id": oil["id"], "qty": "4"}).json()
    assert job["warnings"] and Decimal(owner.get(f"/parts/{oil['id']}").json()["stock_qty"]) == -1
    # cancel returns stock
    owner.post(f"/jobs/{jid}/transition", {"to": "cancelled"})
    assert Decimal(owner.get(f"/parts/{oil['id']}").json()["stock_qty"]) == 3
    # manual adjustment can't push below zero
    assert owner.post(f"/parts/{oil['id']}/adjust", {"qty_delta": "-5", "note": "count"}).status_code == 422
    owner.post("/stock-in", {"items": [{"part_id": oil["id"], "qty": "10", "unit_cost_paise": 30000}]})
    mv = owner.get(f"/parts/{oil['id']}/movements").json()["items"]
    assert sum(Decimal(m["qty_delta"]) for m in mv) == Decimal(owner.get(f"/parts/{oil['id']}").json()["stock_qty"]) == 13


def test_gst_garage_tax_invoice(client):
    api = make_owner(client, gstin="27AAPFU0939F1ZV")
    bike = _bike(api)
    p = api.post("/parts", {"name": "Spark plug", "sale_price_paise": 10000, "gst_rate_bp": 1800}).json()
    jid = api.post("/jobs", {"vehicle_id": bike["id"], "items": [{"kind": "part", "part_id": p["id"]}]}).json()["id"]
    api.post(f"/jobs/{jid}/transition", {"to": "in_progress"})
    inv = api.post(f"/jobs/{jid}/invoice", {}).json()
    assert inv["doc_kind"] == "tax_invoice" and inv["cgst_paise"] == 900 and inv["sgst_paise"] == 900 and inv["total_paise"] == 11800


def test_customer_dedupe_and_search(owner: Api):
    phone = new_phone()
    c = owner.post("/customers", {"phone": phone, "name": "Lakshmi"})
    assert c.status_code == 201
    assert owner.post("/customers", {"phone": phone, "name": "Dup"}).status_code == 409
    # vehicle with same phone links to the existing customer
    bike = _bike(owner, reg="TS09EX4471", phone=phone, name=None, model_q="Activa")
    assert bike["customer_id"] == c.json()["id"]
    assert owner.get("/customers", params={"q": "EX44"}).json()["items"][0]["name"] == "Lakshmi"
    stale = owner.patch(f"/customers/{c.json()['id']}", {"name": "L"}, headers={"If-Match": "99"})
    assert stale.status_code == 409
    assert owner.post("/vehicles", {"reg_no": "ts 09 ex 4471", "customer": {"phone": phone}, "model_text": "X"}).status_code == 409


# ---------------- isolation & permissions ----------------

def test_garage_isolation(client):
    a = make_owner(client, "Garage A")
    b = make_owner(client, "Garage B")
    bike = _bike(a)
    part = _part(a)
    jid = a.post("/jobs", {"vehicle_id": bike["id"], "complaints": "x"}).json()["id"]
    for path in (f"/vehicles/{bike['id']}", f"/jobs/{jid}", f"/parts/{part['id']}", f"/customers/{bike['customer_id']}",
                 f"/vehicles/{bike['id']}/history"):
        assert b.get(path).status_code == 404, path
    assert b.get("/jobs").json()["items"] == []
    assert b.get("/vehicles", params={"reg_no": "AP39AB1234"}).json()["items"] == []
    assert b.post("/jobs", {"vehicle_id": bike["id"]}).status_code == 404
    assert b.post(f"/jobs/{jid}/items", {"kind": "labour", "description": "x", "unit_price_paise": 1}).status_code == 404
    assert b.patch(f"/parts/{part['id']}", {"sale_price_paise": 1}).status_code == 404
    # B's own job uses A's part id -> not found
    b_bike = _bike(b, reg="KA01A1234")
    b_jid = b.post("/jobs", {"vehicle_id": b_bike["id"]}).json()["id"]
    assert b.post(f"/jobs/{b_jid}/items", {"kind": "part", "part_id": part["id"]}).status_code == 404
    # numbering is per garage
    assert b.get(f"/jobs/{b_jid}").json()["job_no"] == 1


def test_mechanic_permissions(client, owner: Api):
    mech_phone = new_phone()
    r = owner.post("/staff", {"phone": mech_phone, "name": "Suresh", "role": "mechanic", "password": "mechanic-pass"})
    assert r.status_code == 201
    mech_id = r.json()["id"]
    login = client.post("/v1/auth/login", json={"phone": mech_phone, "password": "mechanic-pass"}).json()
    mech = Api(client, login["access_token"])
    bike = _bike(owner)
    oil = _part(owner)
    jid = owner.post("/jobs", {"vehicle_id": bike["id"], "assigned_to": mech_id, "items": [{"kind": "part", "part_id": oil["id"]}]}).json()["id"]
    other = owner.post("/jobs", {"vehicle_id": bike["id"]}).json()["id"]
    j = mech.get(f"/jobs/{jid}").json()
    assert j["totals"] is None and j["items"][0]["unit_price_paise"] is None  # prices hidden
    assert mech.get(f"/jobs/{other}").status_code == 404  # not assigned
    assert mech.get("/dashboard/today").status_code == 403
    assert mech.post(f"/jobs/{jid}/invoice", {}).status_code == 403
    assert mech.patch(f"/parts/{oil['id']}", {"sale_price_paise": 1}).status_code == 403
    assert mech.post(f"/jobs/{jid}/items", {"kind": "part", "part_id": oil["id"], "unit_price_paise": 1}).status_code == 403
    assert mech.post(f"/jobs/{jid}/transition", {"to": "in_progress"}).status_code == 200
    # owner turns on price visibility
    owner.patch("/garage", {"mechanic_can_see_prices": True})
    assert mech.get(f"/jobs/{jid}").json()["totals"] is not None
    # deactivation revokes access immediately (token_version bump)
    owner.patch(f"/staff/{mech_id}", {"is_active": False})
    assert mech.get("/me").status_code == 401
    # last owner protection
    me = owner.get("/me").json()["user"]["id"]
    assert owner.patch(f"/staff/{me}", {"role": "manager"}).status_code == 409


# ---------------- voice ----------------

def test_voice_draft_review_and_confirm(owner: Api):
    bike = _bike(owner)
    oil = _part(owner, "Engine oil", 42000)
    owner.patch(f"/parts/{oil['id']}", {"aliases": ["oil", "engine oil"]})
    d = owner.post("/voice/drafts", {"duration_s": 12, "language_hint": "en"}).json()
    did = d["draft_id"]
    # submitting before upload without dev transcript fails cleanly
    assert owner.post(f"/voice/drafts/{did}/submit", {}).status_code == 409
    t = "AP 39 AB 1234 Classic 350. Engine oil changed, chain adjusted. Labour 300 rupees."
    r = owner.post(f"/voice/drafts/{did}/submit", {"dev_transcript": t})
    assert r.status_code == 202
    draft = owner.get(f"/voice/drafts/{did}").json()
    assert draft["status"] == "ready", draft
    dd = draft["draft"]
    assert dd["vehicle"]["reg_no"]["value"] == "AP39AB1234" and dd["vehicle"]["matched_vehicle_id"] == bike["id"]
    assert dd["customer"]["phone"] is None  # never invented
    oil_item = next(w for w in dd["work_items"] if w["matched_part_id"] == oil["id"])
    assert oil_item["unit_price_paise"]["source"] == "parts_list"
    chain = next(w for w in dd["work_items"] if "chain" in w["description"]["value"].lower())
    assert chain["unit_price_paise"] is None  # missing price stays blank
    labour = next(w for w in dd["work_items"] if w["description"]["value"] == "Labour")
    assert labour["unit_price_paise"] == {"value": 30000, "evidence": "300 rupees", "source": "heard"}
    assert any("Price not mentioned" in w for w in draft["warnings"])
    # nothing saved yet
    assert owner.get("/jobs").json()["items"] == []
    # confirm with user corrections (chain price added by the user)
    job = owner.post(f"/voice/drafts/{did}/confirm", {"vehicle_id": bike["id"], "items": [
        {"kind": "part", "part_id": oil["id"], "qty": "1"},
        {"kind": "labour", "description": "Chain adjustment", "unit_price_paise": 5000},
        {"kind": "labour", "description": "Labour", "unit_price_paise": 30000}]})
    assert job.status_code == 201, job.text
    assert job.json()["source"] == "voice" and job.json()["totals"]["total_paise"] == 77000
    assert owner.post(f"/voice/drafts/{did}/confirm", {"vehicle_id": bike["id"]}).status_code == 409


def test_voice_real_audio_without_provider_fails_cleanly(owner: Api):
    d = owner.post("/voice/drafts", {"duration_s": 5}).json()
    up = owner.c.put(f"/v1/voice/drafts/{d['draft_id']}/audio", content=b"\x00" * 1000,
                     headers={"Authorization": f"Bearer {owner.token}", "Content-Type": "audio/mp4"})
    assert up.status_code == 204
    owner.post(f"/voice/drafts/{d['draft_id']}/submit", {})
    draft = owner.get(f"/voice/drafts/{d['draft_id']}").json()
    assert draft["status"] == "failed" and draft["error_code"] == "stt.mock_no_audio"
    assert owner.post("/voice/drafts", {"duration_s": 200}).status_code == 422
