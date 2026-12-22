import pytest
from fastapi.testclient import TestClient

from app import config, db, security
from app.main import app

PASSWORD = "test-only-passphrase"
GOOD = {"org": "شرکت نمونه", "founded": 1372, "contact": "مینا", "phone": "۰۹۱۲ ۱۲۳ ۴۵۶۷", "pack": "neshan",
        "scent": "sedr", "qty": 120, "timing": "nowruz", "engraving": True}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DB_PATH", tmp_path / "t.db")
    monkeypatch.setattr(config, "OWNER_UID", "owner-1")
    for limit in (security.login_limit, security.request_limit, security.track_limit):
        limit.clear()
    with TestClient(app) as c:
        yield c


@pytest.fixture
def admin(client):
    with db.connect() as con:
        db.set_setting(con, "admin_password", security.hash_password(PASSWORD))
    token = client.post("/api/admin/login", json={"password": PASSWORD}).json()["token"]
    return {"X-Admin-Token": token}


def test_request_can_be_tracked_only_with_matching_phone(client):
    code = client.post("/api/requests", json=GOOD).json()["code"]
    ok = client.post("/api/track", json={"code": code.lower(), "phone_last4": "۴۵۶۷"})
    assert ok.status_code == 200 and ok.json()["qty"] == 120 and "phone" not in ok.json()
    assert client.post("/api/track", json={"code": code, "phone_last4": "0000"}).status_code == 404


@pytest.mark.parametrize("change,field", [
    ({"phone": "123"}, "phone"), ({"qty": 0}, "qty"), ({"org": " "}, "org"), ({"email": "a@b"}, "email"),
    ({"pack": "x"}, "pack"), ({"founded": 900}, "founded")])
def test_bad_fields_are_named(client, change, field):
    r = client.post("/api/requests", json=GOOD | change)
    assert r.status_code == 422 and field in r.json()["fields"]


def test_phone_forms(client):
    for phone in ("+989121234567", "00989121234567", "021-12345678"):
        assert client.post("/api/requests", json=GOOD | {"phone": phone}).status_code == 201


def test_honeypot_is_not_stored(client, admin):
    assert client.post("/api/requests", json=GOOD | {"website": "spam"}).status_code == 201
    assert client.get("/api/admin/requests", headers=admin).json()["total"] == 0


def test_request_limit(client):
    codes = [client.post("/api/requests", json=GOOD).status_code for _ in range(11)]
    assert codes[:10] == [201] * 10 and codes[10] == 429


def test_admin_needs_login(client):
    for path in ("requests", "requests/1", "export.csv", "settings"):
        assert client.get(f"/api/admin/{path}").status_code == 401
    assert client.put("/api/admin/settings", json={}).status_code == 401
    assert client.put("/api/admin/requests/1", json={}).status_code == 401


def test_status_change_reaches_customer_but_internal_note_does_not(client, admin):
    code = client.post("/api/requests", json=GOOD).json()["code"]
    rid = client.get("/api/admin/requests", headers=admin).json()["items"][0]["id"]
    client.put(f"/api/admin/requests/{rid}", headers=admin,
                 json={"status": "quoted", "message": "ارسال شد", "internal_note": "محرمانه"})
    seen = client.post("/api/track", json={"code": code, "phone_last4": "4567"})
    assert seen.json()["status"] == "quoted" and seen.json()["events"][-1]["message"] == "ارسال شد"
    assert "محرمانه" not in seen.text


def test_price_and_minimum(client, admin):
    body = {"packs": {"neshan": {"price": 1000, "min_qty": 50}}, "contact": {"phone": "021"}}
    assert client.put("/api/admin/settings", headers=admin, json=body).status_code == 200
    assert client.get("/api/catalog").json()["packs"]["neshan"]["price"] == 1000
    assert client.post("/api/requests", json=GOOD | {"qty": 10}).status_code == 422
    client.post("/api/requests", json=GOOD)
    assert client.get("/api/admin/requests", headers=admin).json()["items"][0]["unit_price"] == 1000


def test_search_treats_wildcards_literally(client, admin):
    client.post("/api/requests", json=GOOD)
    assert client.get("/api/admin/requests", params={"q": "%"}, headers=admin).json()["total"] == 0
    assert client.get("/api/admin/requests", params={"q": "نمونه"}, headers=admin).json()["total"] == 1


def test_csv_blocks_formulas(client, admin):
    client.post("/api/requests", json=GOOD | {"org": "=1+1"})
    assert "'=1+1" in client.get("/api/admin/export.csv", headers=admin).text


def test_password_change(client, admin):
    new = {"password": "another-passphrase"}
    assert client.put("/api/admin/password", json=new).status_code == 401
    assert client.put("/api/admin/password", json=new, headers={"X-Sender-Uid": "someone"}).status_code == 401
    assert client.put("/api/admin/password", json=new, headers={"X-Sender-Uid": "owner-1"}).status_code == 200
    assert client.get("/api/admin/requests", headers=admin).status_code == 401
    assert client.post("/api/admin/login", json={"password": PASSWORD}).status_code == 401


def test_owner_header_is_ignored_when_not_configured(client, monkeypatch):
    monkeypatch.setattr(config, "OWNER_UID", "")
    assert client.put("/api/admin/password", json={"password": "another-passphrase"}).status_code == 401


def test_login_limit(client, admin):
    codes = [client.post("/api/admin/login", json={"password": "x"}).status_code for _ in range(8)]
    assert codes[-1] == 429


def test_backend_files_are_not_served(client):
    for path in ("/backend/app/main.py", "/backend/data/azira.db", "/assets/../backend/app/main.py"):
        assert client.get(path).status_code == 404


def test_color_edition_and_old_database(client, admin):
    client.post("/api/requests", json=GOOD)
    with db.connect() as con:
        con.execute("ALTER TABLE requests DROP COLUMN edition")
    db.init()
    body = {k: v for k, v in GOOD.items() if k != "founded"} | {"edition": "color", "scent": "zaferan"}
    assert client.post("/api/requests", json=body).status_code == 201
    items = client.get("/api/admin/requests", headers=admin).json()["items"]
    assert [i["edition"] for i in items] == ["color", "wood"] and items[0]["scent_label"] == "زعفران"


def test_several_perfumes_in_one_request(client, admin):
    base = {k: v for k, v in GOOD.items() if k not in ("founded", "scent")} | {"edition": "hall", "qty": 1}
    items = [{"scent": "aventus", "qty": 10}, {"scent": "bleu", "qty": 40}, {"scent": "aventus", "qty": 5}]
    code = client.post("/api/requests", json=base | {"items": items}).json()["code"]
    seen = client.post("/api/track", json={"code": code, "phone_last4": "4567"}).json()
    assert seen["qty"] == 55 and "اونتوس ۱۵ عدد" in seen["scent"] and "شنل ۴۰ عدد" in seen["scent"]
    row = client.get("/api/admin/requests", headers=admin).json()["items"][0]
    assert row["scent"] == "mix" and row["edition_label"] == "تالار"
    assert "۴۰ عدد" in client.get("/api/admin/export.csv", headers=admin).text
    assert client.post("/api/requests", json=base | {"items": [{"scent": "sedr", "qty": 1}]}).status_code == 422
    assert client.post("/api/requests", json=base | {"items": [{"scent": "bleu", "qty": 0}]}).status_code == 422
