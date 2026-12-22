import json

import pytest

from app import config, shop

from .test_api import admin, client  # noqa: F401  (fixtures)

ORDER = {"items": [{"slug": "aventus", "ml": 50, "grade": "eco", "qty": 2}], "contact": "مینا", "phone": "۰۹۱۲۱۲۳۴۵۶۷", "city": "تهران",
         "address": "خیابان ولیعصر، پلاک ۱"}


@pytest.fixture(autouse=True)
def fresh():
    shop.order_limit.clear()
    shop.coupon_limit.clear()


def price(client, admin, slug, ml, **values):
    row = next(p for p in client.get("/api/shop/admin/products", headers=admin).json()["products"] if p["slug"] == slug)
    sizes = [s | values if s["ml"] == ml and s["grade"] in ("", "eco") else s for s in row["sizes"]]
    r = client.put("/api/shop/admin/prices", headers=admin, json={"rows": [{"id": row["id"], "sizes": sizes, "active": True}]})
    assert r.status_code == 200
    return row["id"]


def stock(client, slug, ml):
    p = next(p for p in client.get("/api/shop/products").json()["products"] if p["slug"] == slug)
    return next(s["stock"] for s in p["sizes"] if s["ml"] == ml)


def test_static_copy_matches_seed():
    static = json.loads((config.BACKEND_DIR.parent / "shop" / "products.json").read_text(encoding="utf-8"))
    seed = json.loads(shop.SEED.read_text(encoding="utf-8"))
    assert static["cats"] == seed["cats"]
    assert static["products"] == [{k: v for k, v in p.items() if k != "about"} for p in seed["products"]]


def test_every_product_has_a_photo_and_a_known_category(client):
    d = client.get("/api/shop/products").json()
    known = {c["slug"] for c in d["cats"]}
    assert len(d["products"]) == 149 and len(known) == 24
    for p in d["products"]:
        assert p["cats"] and set(p["cats"]) <= known and "about" not in p
        for end in (".jpg", "-s.jpg"):
            assert (config.BACKEND_DIR.parent / "shop" / "img" / (p["image"] + end)).is_file()
    assert client.get("/api/shop/products/aventus/about").json()["about"]


def test_order_without_price_has_no_total(client, admin):
    price(client, admin, "aventus", 50, price=None)
    r = client.post("/api/shop/orders", json=ORDER)
    assert r.status_code == 201 and r.json()["total"] is None
    seen = client.post("/api/shop/track", json={"code": r.json()["code"], "phone_last4": "4567"}).json()
    assert seen["items"][0]["qty"] == 2 and "phone" not in seen
    assert client.post("/api/shop/track", json={"code": r.json()["code"], "phone_last4": "1111"}).status_code == 404


def test_grades_have_their_own_price(client):
    p = next(p for p in client.get("/api/shop/products").json()["products"] if p["slug"] == "aventus")
    cost = {(s["ml"], s["grade"]): s["price"] for s in p["sizes"]}
    items = [{"slug": "aventus", "ml": 10, "grade": g, "qty": 1} for g in ("eco", "vip")]
    r = client.post("/api/shop/orders", json=ORDER | {"items": items}).json()
    assert cost[10, "eco"] < cost[10, "vip"] and r["total"] == cost[10, "eco"] + cost[10, "vip"]
    assert client.post("/api/shop/orders", json=ORDER | {"items": [{"slug": "aventus", "ml": 10, "qty": 1}]}).status_code == 409


def test_coupon_and_shipping(client, admin):
    price(client, admin, "aventus", 50, price=1_000_000)
    put = lambda **c: client.put("/api/shop/admin/coupons", headers=admin, json={"code": "yalda 10", "kind": "percent", "amount": 10} | c)
    assert put().status_code == 200 and put(amount=101).status_code == 422
    put(min_total=1_500_000, max_uses=1)
    client.put("/api/shop/admin/shipping", headers=admin, json={"fee": 90_000, "free_from": 5_000_000})
    assert client.post("/api/shop/coupon", json={"code": "Yalda10", "total": 1_000_000}).status_code == 409
    assert client.post("/api/shop/coupon", json={"code": "Yalda10", "total": 2_000_000}).json()["discount"] == 200_000
    assert client.post("/api/shop/orders", json=ORDER | {"coupon": "yalda10"}).json()["total"] == 1_890_000
    assert client.post("/api/shop/orders", json=ORDER | {"coupon": "yalda10"}).status_code == 409  # used up
    oid = client.get("/api/shop/admin/orders", headers=admin).json()["items"][0]["id"]
    client.put(f"/api/shop/admin/orders/{oid}", headers=admin, json={"status": "cancelled"})
    assert client.post("/api/shop/orders", json=ORDER | {"coupon": "yalda10"}).status_code == 201
    put(expires_at=1000)
    assert client.post("/api/shop/coupon", json={"code": "YALDA10", "total": 2_000_000}).status_code == 409


def test_bulk_price_keeps_one_price_per_ml_and_can_be_undone(client, admin):
    get = lambda: {p["slug"]: p["sizes"] for p in client.get("/api/shop/products").json()["products"]}
    before = get()
    r = client.post("/api/shop/admin/bulk-price", headers=admin, json={"percent": -5, "cat": "men", "grade": "eco"}).json()
    after = get()
    assert 0 < r["changed"] < 149 and before["delina"] == after["delina"]
    eco = {s["price"] / s["ml"] for s in after["aventus"] if s["grade"] == "eco"}
    assert len(eco) == 1 and eco.pop() % 1000 == 0
    assert [s for s in after["aventus"] if s["grade"] == "vip"] == [s for s in before["aventus"] if s["grade"] == "vip"]
    client.post("/api/shop/admin/bulk-price/undo", headers=admin)
    assert get() == before


def test_categories_can_change(client, admin):
    cats = client.get("/api/shop/products").json()["cats"]
    save = lambda c: client.put("/api/shop/admin/categories", headers=admin, json={"cats": c})
    assert save([c | {"parent": "women-sweet"} if c["slug"] == "women" else c for c in cats]).status_code == 422
    assert save([c for c in cats if c["slug"] != "women"]).status_code == 422  # its children would be lost
    rest = [c for c in cats if c["slug"] != "men-sweet"] + [{"slug": "c-1", "name": "پیشنهاد یلدا", "parent": "", "menu": True}]
    d = save(rest).json()
    assert d["cats"][-1]["slug"] == "c-1" and not any("men-sweet" in p["cats"] for p in d["products"])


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
    line = {"slug": "aventus", "ml": 50, "grade": "eco", "qty": 2}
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
    new = {"name": "عطر تازه", "latin": "New One", "gender": "u", "sizes": [{"ml": 100}, {"ml": 50}]}
    p = client.post("/api/shop/admin/products", headers=admin, json=new).json()
    assert p["slug"] == "new-one" and [s["ml"] for s in p["sizes"]] == [50, 100]
    count = lambda: len(client.get("/api/shop/products").json()["products"])
    assert count() == 150
    client.put(f"/api/shop/admin/products/{p['id']}", headers=admin, json=new | {"active": False})
    assert count() == 149
    assert client.post("/api/shop/orders", json=ORDER | {"items": [{"slug": "new-one", "ml": 50, "qty": 1}]}).status_code == 409
    client.delete(f"/api/shop/admin/products/{p['id']}", headers=admin)
    assert len(client.get("/api/shop/admin/products", headers=admin).json()["products"]) == 149


def test_photo_upload(client, admin):
    assert client.post("/api/shop/admin/media", headers=admin, content=b"<svg>").status_code == 415
    assert client.post("/api/shop/admin/media", headers=admin, content=b"\xff\xd8\xff" + b"0" * 3_000_001).status_code == 413
    image = client.post("/api/shop/admin/media", headers=admin, content=b"\xff\xd8\xff123").json()["image"]
    got = client.get("/api/shop/media/" + image[2:])
    assert got.status_code == 200 and "immutable" in got.headers["cache-control"]
    assert client.get("/api/shop/media/..%2Ft.db").status_code == 404


def test_admin_is_closed(client):
    for path in ("orders", "products", "products/1", "coupons"):
        assert client.get(f"/api/shop/admin/{path}").status_code == 401
    assert client.put("/api/shop/admin/prices", json={"rows": []}).status_code == 401
    assert client.post("/api/shop/admin/media", content=b"x").status_code == 401
