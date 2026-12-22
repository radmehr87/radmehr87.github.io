import json

import pytest

from app import config, shop

from .test_api import admin, client  # noqa: F401  (fixtures)

ORDER = {"items": [{"slug": "aventus", "ml": 50, "qty": 2}], "contact": "مینا", "phone": "۰۹۱۲۱۲۳۴۵۶۷", "city": "تهران",
         "address": "خیابان ولیعصر، پلاک ۱"}


@pytest.fixture(autouse=True)
def fresh():
    shop.order_limit.clear()


def price(client, admin, slug, ml, **values):
    row = next(p for p in client.get("/api/shop/admin/products", headers=admin).json()["products"] if p["slug"] == slug)
    sizes = [s | values if s["ml"] == ml else s for s in row["sizes"]]
    r = client.put("/api/shop/admin/prices", headers=admin, json={"rows": [{"id": row["id"], "sizes": sizes, "active": True}]})
    assert r.status_code == 200
    return row["id"]


def stock(client, slug, ml):
    p = next(p for p in client.get("/api/shop/products").json()["products"] if p["slug"] == slug)
    return next(s["stock"] for s in p["sizes"] if s["ml"] == ml)


def test_static_copy_matches_seed():
    static = config.BACKEND_DIR.parent / "shop" / "products.json"
    assert json.loads(static.read_text(encoding="utf-8")) == json.loads(shop.SEED.read_text(encoding="utf-8"))


def test_order_without_price_has_no_total(client):
    r = client.post("/api/shop/orders", json=ORDER)
    assert r.status_code == 201 and r.json()["total"] is None
    seen = client.post("/api/shop/track", json={"code": r.json()["code"], "phone_last4": "4567"}).json()
    assert seen["items"][0]["qty"] == 2 and "phone" not in seen
    assert client.post("/api/shop/track", json={"code": r.json()["code"], "phone_last4": "1111"}).status_code == 404


def test_price_comes_from_the_server_and_stock_moves(client, admin):
    price(client, admin, "aventus", 50, price=1000, stock=3)
    r = client.post("/api/shop/orders", json=ORDER)
    assert r.json()["total"] == 2000 and stock(client, "aventus", 50) == 1
    assert client.post("/api/shop/orders", json=ORDER).status_code == 409 and stock(client, "aventus", 50) == 1
    oid = client.get("/api/shop/admin/orders", headers=admin).json()["items"][0]["id"]
    put = lambda s: client.put(f"/api/shop/admin/orders/{oid}", headers=admin, json={"status": s, "message": "", "internal_note": "", "total": 2500})
    assert put("cancelled").status_code == 200 and stock(client, "aventus", 50) == 3
    assert put("cancelled").json()["total"] == 2500 and stock(client, "aventus", 50) == 3
    price(client, admin, "aventus", 50, price=1000, stock=1)
    assert put("confirmed").status_code == 409 and stock(client, "aventus", 50) == 1


def test_split_lines_cannot_pass_the_stock(client, admin):
    price(client, admin, "aventus", 50, stock=3)
    line = {"slug": "aventus", "ml": 50, "qty": 2}
    assert client.post("/api/shop/orders", json=ORDER | {"items": [line, line]}).status_code == 409


@pytest.mark.parametrize("change,field", [({"phone": "12"}, "phone"), ({"address": ""}, "address"), ({"city": ""}, "city"),
                                          ({"kind": "org"}, "org")])
def test_bad_fields_are_named(client, change, field):
    r = client.post("/api/shop/orders", json=ORDER | change)
    assert r.status_code == 422 and field in r.json()["fields"]


def test_org_order_needs_no_street(client, admin):
    r = client.post("/api/shop/orders", json=ORDER | {"kind": "org", "org": "شرکت نمونه", "box": True, "address": ""})
    assert r.status_code == 201
    assert client.get("/api/shop/admin/orders?q=نمونه", headers=admin).json()["total"] == 1


def test_products_can_be_added_hidden_and_deleted(client, admin):
    new = {"name": "عطر تازه", "latin": "New One", "gender": "u", "family": "fresh", "sizes": [{"ml": 100}, {"ml": 50}]}
    p = client.post("/api/shop/admin/products", headers=admin, json=new).json()
    assert p["slug"] == "new-one" and [s["ml"] for s in p["sizes"]] == [50, 100]
    count = lambda: len(client.get("/api/shop/products").json()["products"])
    assert count() == 13
    client.put(f"/api/shop/admin/products/{p['id']}", headers=admin, json=new | {"active": False})
    assert count() == 12
    assert client.post("/api/shop/orders", json=ORDER | {"items": [{"slug": "new-one", "ml": 50, "qty": 1}]}).status_code == 409
    client.delete(f"/api/shop/admin/products/{p['id']}", headers=admin)
    assert len(client.get("/api/shop/admin/products", headers=admin).json()["products"]) == 12


def test_photo_upload(client, admin):
    assert client.post("/api/shop/admin/media", headers=admin, content=b"<svg>").status_code == 415
    assert client.post("/api/shop/admin/media", headers=admin, content=b"\xff\xd8\xff" + b"0" * 3_000_001).status_code == 413
    image = client.post("/api/shop/admin/media", headers=admin, content=b"\xff\xd8\xff123").json()["image"]
    got = client.get("/api/shop/media/" + image[2:])
    assert got.status_code == 200 and "immutable" in got.headers["cache-control"]
    assert client.get("/api/shop/media/..%2Ft.db").status_code == 404


def test_admin_is_closed(client):
    for path in ("orders", "products"):
        assert client.get(f"/api/shop/admin/{path}").status_code == 401
    assert client.put("/api/shop/admin/prices", json={"rows": []}).status_code == 401
    assert client.post("/api/shop/admin/media", content=b"x").status_code == 401
