"""The shop: categories, products with sizes and grades, coupons, shipping, orders and their admin. Money is in toman."""
import json
import re
import secrets
import sqlite3
import time
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse
from pydantic import Field, field_validator, model_validator

from . import config, db, security
from .schemas import Clean, Contact, TrackQuery, normalize_phone

SEED = Path(__file__).with_name("products.json")
ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
STATUSES = {"new": "ثبت شد", "confirmed": "تأیید شد", "paid": "پرداخت شد", "sent": "ارسال شد",
            "delivered": "تحویل شد", "cancelled": "لغو شد"}
TEXT = ("name", "latin", "brand", "gender", "blurb", "about", "top", "heart", "base", "image")
LISTS = ("sizes", "cats", "tags", "scents")
GRADES = {"": "", "eco": "اقتصادی", "vip": "ویژه"}
VERSION = 2
SCHEMA = """
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, latin TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '', gender TEXT NOT NULL, blurb TEXT NOT NULL DEFAULT '', about TEXT NOT NULL DEFAULT '',
  top TEXT NOT NULL DEFAULT '', heart TEXT NOT NULL DEFAULT '', base TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '',
  sizes TEXT NOT NULL, cats TEXT NOT NULL DEFAULT '[]', tags TEXT NOT NULL DEFAULT '[]', scents TEXT NOT NULL DEFAULT '[]',
  profile TEXT NOT NULL DEFAULT 'null', active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS categories (
  slug TEXT PRIMARY KEY, name TEXT NOT NULL, parent TEXT NOT NULL DEFAULT '', menu INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY, kind TEXT NOT NULL, amount INTEGER NOT NULL, min_total INTEGER NOT NULL DEFAULT 0,
  max_uses INTEGER, used INTEGER NOT NULL DEFAULT 0, expires_at INTEGER, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new', kind TEXT NOT NULL, org TEXT NOT NULL DEFAULT '', box INTEGER NOT NULL DEFAULT 0,
  contact TEXT NOT NULL, phone TEXT NOT NULL, city TEXT NOT NULL, address TEXT NOT NULL DEFAULT '',
  gift INTEGER NOT NULL DEFAULT 0, card TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
  items TEXT NOT NULL, subtotal INTEGER, discount INTEGER NOT NULL DEFAULT 0, coupon TEXT NOT NULL DEFAULT '',
  shipping INTEGER, total INTEGER, internal_note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS order_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  at INTEGER NOT NULL, status TEXT NOT NULL, message TEXT NOT NULL DEFAULT ''
);
"""
order_limit = security.Throttle(10, 300, 3600)
coupon_limit = security.Throttle(20, 600, 600)
public = APIRouter(prefix="/api/shop")
admin = APIRouter(prefix="/api/shop/admin", dependencies=[Depends(security.require_admin)])


def init(con):
    have = {c["name"] for c in con.execute("PRAGMA table_info(products)")}
    if have and "cats" not in have:  # version 1 held only sample products
        con.execute("DROP TABLE products")
    con.executescript(SCHEMA)
    have = {c["name"] for c in con.execute("PRAGMA table_info(orders)")}
    for name, kind in {"subtotal": "INTEGER", "discount": "INTEGER NOT NULL DEFAULT 0", "coupon": "TEXT NOT NULL DEFAULT ''",
                       "shipping": "INTEGER"}.items():
        if name not in have:
            con.execute(f"ALTER TABLE orders ADD COLUMN {name} {kind}")
    if db.get_setting(con, "shop_version") != VERSION:  # once only: a deleted product must stay deleted
        seed = json.loads(SEED.read_text(encoding="utf-8"))
        _save_cats(con, seed["cats"])
        for n, p in enumerate(seed["products"]):
            _insert(con, p, n)
        db.set_setting(con, "shop_version", VERSION)


def _dump(v):
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))


def _insert(con, p, sort):
    row = {k: p[k] for k in ("slug", *TEXT)} | {k: _dump(p[k]) for k in LISTS}
    row |= {"profile": _dump(p.get("profile")), "active": int(p.get("active", True)), "sort": sort}
    return con.execute(f"INSERT INTO products({','.join(row)}) VALUES({','.join(':' + k for k in row)})", row).lastrowid


def _product(row, full=False):
    p = {**dict(row), **{k: json.loads(row[k]) for k in (*LISTS, "profile")}, "active": bool(row["active"])}
    if not full:
        del p["about"]
    return p


def _cats(con):
    return [{**dict(r), "menu": bool(r["menu"])} for r in con.execute("SELECT slug,name,parent,menu FROM categories ORDER BY sort")]


def _save_cats(con, cats):
    con.execute("DELETE FROM categories")
    con.executemany("INSERT INTO categories(slug,name,parent,menu,sort) VALUES(?,?,?,?,?)",
                    [(c["slug"], c["name"], c["parent"], int(c["menu"]), n) for n, c in enumerate(cats)])


def _shipping(con):
    return db.get_setting(con, "shop_shipping") or {"fee": None, "free_from": None}


def media_dir() -> Path:
    return config.DB_PATH.parent / "media"


# ---------- input ----------
class Line(Clean):
    slug: str = Field(max_length=60)
    ml: int
    grade: Literal["", "eco", "vip"] = ""
    qty: int = Field(ge=1, le=100_000)


class NewOrder(Clean):
    items: list[Line] = Field(min_length=1, max_length=60)
    kind: Literal["personal", "org"] = "personal"
    org: str = Field(default="", max_length=80)
    box: bool = False
    contact: str = Field(min_length=2, max_length=80)
    phone: str = Field(max_length=30)
    city: str = Field(min_length=2, max_length=60)
    address: str = Field(default="", max_length=400)
    gift: bool = False
    card: str = Field(default="", max_length=200)
    note: str = Field(default="", max_length=1000)
    coupon: str = Field(default="", max_length=40)
    website: str = Field(default="", max_length=200)  # honeypot

    @field_validator("phone")
    @classmethod
    def _phone(cls, v):
        return normalize_phone(v)


class Size(Clean):
    ml: int = Field(ge=1, le=5000)
    grade: Literal["", "eco", "vip"] = ""
    price: int | None = Field(default=None, ge=1, le=10**10)
    stock: int | None = Field(default=None, ge=0, le=10**6)


def _check_sizes(sizes):
    if len({(s.ml, s.grade) for s in sizes}) != len(sizes):
        raise ValueError("هر حجم از هر نوع را فقط یک بار بنویسید.")
    sizes.sort(key=lambda s: (list(GRADES).index(s.grade), s.ml))
    return sizes


Short = Annotated[str, Field(min_length=1, max_length=60)]


class ProductIn(Clean):
    name: str = Field(min_length=2, max_length=120)
    latin: str = Field(default="", max_length=120)
    brand: str = Field(default="", max_length=80)
    gender: Literal["w", "m", "u"]
    blurb: str = Field(default="", max_length=600)
    about: str = Field(default="", max_length=20_000)
    top: str = Field(default="", max_length=200)
    heart: str = Field(default="", max_length=200)
    base: str = Field(default="", max_length=200)
    image: str = Field(default="", pattern=r"^((p/)?[a-z0-9-]{0,60}|m/[a-f0-9]{24}\.jpg)$")
    sizes: list[Size] = Field(min_length=1, max_length=30)
    cats: list[Short] = Field(default=[], max_length=40)
    tags: list[Short] = Field(default=[], max_length=40)
    scents: list[Short] = Field(default=[], max_length=20)
    active: bool = True

    _sizes = field_validator("sizes")(_check_sizes)


class PriceRow(Clean):
    id: int
    sizes: list[Size] = Field(min_length=1, max_length=30)
    active: bool

    _sizes = field_validator("sizes")(_check_sizes)


class Prices(Clean):
    rows: list[PriceRow] = Field(max_length=2000)


class BulkPrice(Clean):
    percent: float = Field(ge=-90, le=300)
    cat: str = Field(default="", max_length=40)
    grade: Literal["", "eco", "vip"] = ""


class Category(Clean):
    slug: str = Field(pattern=r"^[a-z0-9-]{1,40}$")
    name: str = Field(min_length=2, max_length=60)
    parent: str = Field(default="", max_length=40)
    menu: bool = False


class Categories(Clean):
    cats: list[Category] = Field(max_length=200)

    @model_validator(mode="after")
    def _tree(self):
        parent = {c.slug: c.parent for c in self.cats}
        if len(parent) != len(self.cats):
            raise ValueError("شناسهٔ دو دسته یکی است.")
        for slug in parent:
            seen, at = set(), slug
            while at:
                if at in seen or at not in parent:
                    raise ValueError("دستهٔ مادر درست نیست.")
                seen.add(at)
                at = parent[at]
        return self


def _code(v):
    return re.sub(r"\s+", "", v).upper()


class Coupon(Clean):
    code: str = Field(min_length=3, max_length=40)
    kind: Literal["percent", "fixed"]
    amount: int = Field(ge=1, le=10**10)
    min_total: int = Field(default=0, ge=0, le=10**12)
    max_uses: int | None = Field(default=None, ge=1, le=10**6)
    expires_at: int | None = Field(default=None, ge=0, le=10**11)
    active: bool = True

    _c = field_validator("code")(_code)

    @model_validator(mode="after")
    def _percent(self):
        if self.kind == "percent" and self.amount > 100:
            raise ValueError("درصد تخفیف بیشتر از ۱۰۰ نمی‌شود.")
        return self


class CouponTry(Clean):
    code: str = Field(min_length=1, max_length=40)
    total: int = Field(ge=0, le=10**13)


class Shipping(Clean):
    fee: int | None = Field(default=None, ge=0, le=10**9)
    free_from: int | None = Field(default=None, ge=1, le=10**12)


class OrderPatch(Clean):
    status: Literal[tuple(STATUSES)]
    message: str = Field(default="", max_length=600)
    internal_note: str = Field(default="", max_length=3000)
    total: int | None = Field(default=None, ge=1, le=10**13)  # the agreed amount, shipping included


# ---------- public ----------
@public.get("/products")
def products():
    with db.connect() as con:
        rows = con.execute("SELECT * FROM products WHERE active=1 ORDER BY sort, id").fetchall()
        return {"products": [_product(r) for r in rows], "cats": _cats(con), "shipping": _shipping(con),
                "contact": db.get_setting(con, "contact")}


@public.get("/products/{slug}/about")
def about(slug: str):
    with db.connect() as con:
        row = con.execute("SELECT about FROM products WHERE slug=? AND active=1", (slug,)).fetchone()
    if not row:
        raise HTTPException(404, "این عطر پیدا نشد.")
    return {"about": row["about"]}


def _discount(con, code, subtotal):
    c = con.execute("SELECT * FROM coupons WHERE code=?", (_code(code),)).fetchone()
    if not c or not c["active"]:
        raise HTTPException(409, "این کد تخفیف درست نیست.")
    if c["expires_at"] and c["expires_at"] < time.time():
        raise HTTPException(409, "مهلت این کد تخفیف تمام شده است.")
    if c["max_uses"] is not None and c["used"] >= c["max_uses"]:
        raise HTTPException(409, "ظرفیت این کد تخفیف پر شده است.")
    if not subtotal:
        raise HTTPException(409, "برای این سبد هنوز نمی‌شود کد تخفیف زد؛ قیمت یکی از عطرها مشخص نیست.")
    if subtotal < c["min_total"]:
        raise HTTPException(409, f"این کد برای خرید بالای {c['min_total']:,} تومان است.")
    return c["code"], min(subtotal, subtotal * c["amount"] // 100 if c["kind"] == "percent" else c["amount"])


@public.post("/coupon")
def try_coupon(body: CouponTry, request: Request):
    coupon_limit.hit(request)
    with db.connect() as con:
        code, off = _discount(con, body.code, body.total)
    return {"code": code, "discount": off}


def _move_stock(con, items, sign):
    """sign -1 takes the order out of stock, +1 puts it back. Sizes without a stock number are not counted."""
    for i in items:
        row = con.execute("SELECT id, sizes FROM products WHERE slug=?", (i["slug"],)).fetchone()
        if not row:
            continue
        sizes = json.loads(row["sizes"])
        for s in sizes:
            if s["ml"] == i["ml"] and s["grade"] == i.get("grade", "") and s["stock"] is not None:
                if s["stock"] + sign * i["qty"] < 0:
                    raise HTTPException(409, f"از {i['name']}، {i['ml']} میل {GRADES[s['grade']]}، فقط {s['stock']} عدد مانده است." if s["stock"]
                                        else f"{i['name']}، {i['ml']} میل {GRADES[s['grade']]}، ناموجود است.")
                s["stock"] += sign * i["qty"]
        con.execute("UPDATE products SET sizes=? WHERE id=?", (json.dumps(sizes), row["id"]))


@public.post("/orders", status_code=201)
def create_order(body: NewOrder, request: Request):
    order_limit.hit(request)
    if body.website:
        return {"code": "AF-" + "".join(secrets.choice(ALPHABET) for _ in range(6))}
    fields = {}
    if body.kind == "org" and len(body.org) < 2:
        fields["org"] = "نام سازمان را بنویسید."
    if body.kind == "personal" and len(body.address) < 5:
        fields["address"] = "نشانی کامل را بنویسید."
    if fields:
        return JSONResponse({"detail": "چند بخش از فرم نیاز به اصلاح دارد.", "fields": fields}, 422)
    now, merged = int(time.time()), {}
    for i in body.items:
        key = (i.slug, i.ml, i.grade)
        merged[key] = merged.get(key, 0) + i.qty
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")  # two people cannot take the last bottle
        items = []
        for (slug, ml, grade), qty in merged.items():
            row = con.execute("SELECT * FROM products WHERE slug=? AND active=1", (slug,)).fetchone()
            size = next((s for s in json.loads(row["sizes"]) if s["ml"] == ml and s["grade"] == grade), None) if row else None
            if not size:
                raise HTTPException(409, "یکی از عطرهای سبد دیگر موجود نیست. سبد را بررسی کنید.")
            items.append({"slug": slug, "name": row["name"], "ml": ml, "grade": grade, "qty": qty, "price": size["price"]})
        _move_stock(con, items, -1)
        subtotal = sum(i["price"] * i["qty"] for i in items) if all(i["price"] for i in items) else None
        code, off, ship = "", 0, None
        if body.coupon:
            code, off = _discount(con, body.coupon, subtotal)
            con.execute("UPDATE coupons SET used=used+1 WHERE code=?", (code,))
        rule = _shipping(con)
        if body.kind == "personal" and subtotal and rule["fee"] is not None:
            ship = 0 if rule["free_from"] and subtotal - off >= rule["free_from"] else rule["fee"]
        total = None if subtotal is None else subtotal - off + (ship or 0)
        data = body.model_dump(exclude={"website", "items"}) | {
            "created_at": now, "updated_at": now, "items": json.dumps(items, ensure_ascii=False), "coupon": code,
            "subtotal": subtotal, "discount": off, "shipping": ship, "total": total}
        if body.kind == "personal":
            data |= {"org": "", "box": False}
        for _ in range(6):
            data["code"] = "AF-" + "".join(secrets.choice(ALPHABET) for _ in range(6))
            try:
                cur = con.execute(f"INSERT INTO orders({','.join(data)}) VALUES({','.join(':' + k for k in data)})", data)
                break
            except sqlite3.IntegrityError:
                continue
        else:
            raise HTTPException(503, "ثبت انجام نشد. دوباره امتحان کنید.")
        con.execute("INSERT INTO order_events(order_id,at,status) VALUES(?,?,'new')", (cur.lastrowid, now))
    return {"code": data["code"], "total": total}


def _events(con, oid):
    return [{**dict(e), "label": STATUSES[e["status"]]} for e in
            con.execute("SELECT at,status,message FROM order_events WHERE order_id=? ORDER BY id", (oid,))]


@public.post("/track")
def track(body: TrackQuery, request: Request):
    security.track_limit.hit(request)
    with db.connect() as con:
        row = con.execute("SELECT * FROM orders WHERE code=?", (body.code,)).fetchone()
        if not row or not secrets.compare_digest(row["phone"][-4:], body.phone_last4):
            raise HTTPException(404, "سفارشی با این کد و شماره پیدا نشد.")
        return {"code": row["code"], "status_label": STATUSES[row["status"]], "items": json.loads(row["items"]),
                "total": row["total"], "discount": row["discount"], "shipping": row["shipping"], "events": _events(con, row["id"])}


@public.get("/media/{name}")
def media(name: str):
    if not re.fullmatch(r"[a-f0-9]{24}\.jpg", name) or not (media_dir() / name).is_file():
        raise HTTPException(404, "این عکس پیدا نشد.")
    return FileResponse(media_dir() / name, media_type="image/jpeg")


# ---------- admin ----------
def _order(row):
    return {**dict(row), "items": json.loads(row["items"]), "status_label": STATUSES[row["status"]]}


@admin.get("/orders")
def list_orders(status: str = "", q: str = Query("", max_length=80), page: int = Query(1, ge=1)):
    where, args = ["1=1"], []
    if status:
        where.append("status=?")
        args.append(status)
    if q.strip():
        where.append("(org LIKE ? ESCAPE '\\' OR contact LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR code LIKE ? ESCAPE '\\')")
        args += ["%" + re.sub(r"([\\%_])", r"\\\1", q.strip()) + "%"] * 4
    clause = " AND ".join(where)
    with db.connect() as con:
        total = con.execute(f"SELECT COUNT(*) FROM orders WHERE {clause}", args).fetchone()[0]
        rows = con.execute(f"SELECT * FROM orders WHERE {clause} ORDER BY id DESC LIMIT 30 OFFSET ?", [*args, (page - 1) * 30]).fetchall()
        counts = dict(con.execute("SELECT status, COUNT(*) FROM orders GROUP BY status").fetchall())
    return {"total": total, "page": page, "pages": max(1, -(-total // 30)), "counts": counts, "statuses": STATUSES,
            "items": [_order(r) for r in rows]}


@admin.get("/orders/{oid}")
def get_order(oid: int):
    with db.connect() as con:
        row = con.execute("SELECT * FROM orders WHERE id=?", (oid,)).fetchone()
        if not row:
            raise HTTPException(404, "این سفارش پیدا نشد.")
        return {**_order(row), "events": _events(con, oid)}


@admin.put("/orders/{oid}")
def update_order(oid: int, body: OrderPatch):
    now = int(time.time())
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        row = con.execute("SELECT * FROM orders WHERE id=?", (oid,)).fetchone()
        if not row:
            raise HTTPException(404, "این سفارش پیدا نشد.")
        if (body.status == "cancelled") != (row["status"] == "cancelled"):
            back = 1 if body.status == "cancelled" else -1
            _move_stock(con, json.loads(row["items"]), back)
            con.execute("UPDATE coupons SET used=MAX(0, used-?) WHERE code=?", (back, row["coupon"]))
        con.execute("UPDATE orders SET status=?, internal_note=?, total=?, updated_at=? WHERE id=?",
                    (body.status, body.internal_note, body.total, now, oid))
        if body.status != row["status"] or body.message:
            con.execute("INSERT INTO order_events(order_id,at,status,message) VALUES(?,?,?,?)", (oid, now, body.status, body.message))
    return get_order(oid)


@admin.get("/products")
def all_products():
    with db.connect() as con:
        return {"products": [_product(r) for r in con.execute("SELECT * FROM products ORDER BY sort, id")], "cats": _cats(con),
                "shipping": _shipping(con), "contact": db.get_setting(con, "contact"),
                "undo": bool(db.get_setting(con, "shop_price_undo"))}


@admin.get("/products/{pid}")
def one_product(pid: int):
    with db.connect() as con:
        row = con.execute("SELECT * FROM products WHERE id=?", (pid,)).fetchone()
    if not row:
        raise HTTPException(404, "این محصول پیدا نشد.")
    return _product(row, full=True)


@admin.put("/prices")
def save_prices(body: Prices):
    with db.connect() as con:
        for r in body.rows:
            con.execute("UPDATE products SET sizes=?, active=? WHERE id=?",
                        (_dump([s.model_dump() for s in r.sizes]), int(r.active), r.id))
    return all_products()


def _reprice(sizes, percent, grade):
    """Like the shop itself: when a grade has one price per ml, that price is rounded to 1000 toman, then multiplied."""
    per = {}
    for s in sizes:
        if s["price"]:
            per.setdefault(s["grade"], set()).add(s["price"] / s["ml"])
    new = lambda v: max(1000, round(v * (1 + percent / 100) / 1000) * 1000)
    return [s if not s["price"] or (grade and s["grade"] != grade) else
            s | {"price": new(s["price"] / s["ml"]) * s["ml"] if s["grade"] and len(per[s["grade"]]) == 1 else new(s["price"])}
            for s in sizes]


@admin.post("/bulk-price")
def bulk_price(body: BulkPrice):
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        family, grown = {body.cat}, True
        while body.cat and grown:
            more = {c["slug"] for c in _cats(con) if c["parent"] in family} - family
            family, grown = family | more, bool(more)
        undo = {}
        for row in con.execute("SELECT id, sizes, cats FROM products").fetchall():
            old = json.loads(row["sizes"])
            if body.cat and not family & set(json.loads(row["cats"])):
                continue
            new = _reprice(old, body.percent, body.grade)
            if new != old:
                undo[row["id"]] = {f"{s['ml']}-{s['grade']}": s["price"] for s in old}
                con.execute("UPDATE products SET sizes=? WHERE id=?", (_dump(new), row["id"]))
        if undo:
            db.set_setting(con, "shop_price_undo", undo)
    return {**all_products(), "changed": len(undo)}


@admin.post("/bulk-price/undo")
def undo_bulk():
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        undo = db.get_setting(con, "shop_price_undo") or {}
        for pid, prices in undo.items():
            row = con.execute("SELECT sizes FROM products WHERE id=?", (int(pid),)).fetchone()
            if row:  # only prices go back; stock may have moved since
                sizes = [s | {"price": prices.get(f"{s['ml']}-{s['grade']}", s["price"])} for s in json.loads(row["sizes"])]
                con.execute("UPDATE products SET sizes=? WHERE id=?", (_dump(sizes), int(pid)))
        db.set_setting(con, "shop_price_undo", None)
    return {**all_products(), "changed": len(undo)}


def _known_cats(con, body):
    known = {c["slug"] for c in _cats(con)}
    return [c for c in dict.fromkeys(body.cats) if c in known]


@admin.post("/products", status_code=201)
def add_product(body: ProductIn):
    base = re.sub(r"[^a-z0-9]+", "-", body.latin.lower()).strip("-")[:40] or "perfume"
    with db.connect() as con:
        slug = base
        while con.execute("SELECT 1 FROM products WHERE slug=?", (slug,)).fetchone():
            slug = f"{base}-{secrets.token_hex(2)}"
        first = con.execute("SELECT COALESCE(MIN(sort),0)-1 FROM products").fetchone()[0]
        pid = _insert(con, body.model_dump() | {"slug": slug, "cats": _known_cats(con, body)}, first)
    return one_product(pid)


@admin.put("/products/{pid}")
def edit_product(pid: int, body: ProductIn):
    with db.connect() as con:
        data = body.model_dump() | {"cats": _known_cats(con, body)}
        data |= {k: _dump(data[k]) for k in LISTS} | {"active": int(body.active), "id": pid}
        cur = con.execute(f"UPDATE products SET {','.join(f'{k}=:{k}' for k in (*TEXT, *LISTS, 'active'))} WHERE id=:id", data)
        if not cur.rowcount:
            raise HTTPException(404, "این محصول پیدا نشد.")
    return one_product(pid)


@admin.put("/categories")
def save_categories(body: Categories):
    cats = [c.model_dump() for c in body.cats]
    keep = {c["slug"] for c in cats}
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        _save_cats(con, cats)
        for row in con.execute("SELECT id, cats FROM products").fetchall():
            old = json.loads(row["cats"])
            if set(old) - keep:
                con.execute("UPDATE products SET cats=? WHERE id=?", (_dump([c for c in old if c in keep]), row["id"]))
    return all_products()


@admin.get("/coupons")
def coupons():
    with db.connect() as con:
        return {"coupons": [{**dict(r), "active": bool(r["active"])} for r in con.execute("SELECT * FROM coupons ORDER BY rowid DESC")]}


@admin.put("/coupons")
def save_coupon(body: Coupon):
    row = body.model_dump() | {"active": int(body.active)}
    with db.connect() as con:
        con.execute(f"INSERT INTO coupons({','.join(row)}) VALUES({','.join(':' + k for k in row)}) ON CONFLICT(code) DO UPDATE SET "
                    + ",".join(f"{k}=excluded.{k}" for k in row if k != "code"), row)
    return coupons()


@admin.delete("/coupons/{code}")
def delete_coupon(code: str):
    with db.connect() as con:
        con.execute("DELETE FROM coupons WHERE code=?", (code,))
    return coupons()


@admin.put("/shipping")
def save_shipping(body: Shipping):
    with db.connect() as con:
        db.set_setting(con, "shop_shipping", body.model_dump())
    return body


@admin.delete("/products/{pid}")
def delete_product(pid: int):
    with db.connect() as con:
        con.execute("DELETE FROM products WHERE id=?", (pid,))
    return {"ok": True}


@admin.post("/media", status_code=201)
async def upload(request: Request):
    data = b""
    async for chunk in request.stream():
        data += chunk
        if len(data) > 3_000_000:
            raise HTTPException(413, "حجم عکس زیاد است.")
    if not data.startswith(b"\xff\xd8\xff"):
        raise HTTPException(415, "فقط عکس JPG پذیرفته می‌شود.")
    media_dir().mkdir(parents=True, exist_ok=True)
    name = secrets.token_hex(12) + ".jpg"
    (media_dir() / name).write_bytes(data)
    return {"image": "m/" + name}


@admin.put("/contact")
def save_contact(body: Contact):
    with db.connect() as con:
        db.set_setting(con, "contact", body.model_dump())
    return body
