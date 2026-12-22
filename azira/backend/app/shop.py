"""The shop: products, orders, tracking and their admin pages. Money is in toman."""
import json
import re
import secrets
import sqlite3
import time
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse
from pydantic import Field, field_validator, model_validator

from . import config, db, security
from .schemas import Clean, Contact, TrackQuery, normalize_phone

SEED = Path(__file__).with_name("products.json")
ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
STATUSES = {"new": "ثبت شد", "confirmed": "تأیید شد", "paid": "پرداخت شد", "sent": "ارسال شد",
            "delivered": "تحویل شد", "cancelled": "لغو شد"}
TEXT = ("name", "latin", "brand", "gender", "family", "type", "blurb", "top", "heart", "base", "image")
SCHEMA = """
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, latin TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '', gender TEXT NOT NULL, family TEXT NOT NULL, type TEXT NOT NULL DEFAULT '',
  blurb TEXT NOT NULL DEFAULT '', top TEXT NOT NULL DEFAULT '', heart TEXT NOT NULL DEFAULT '', base TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '', sizes TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new', kind TEXT NOT NULL, org TEXT NOT NULL DEFAULT '', box INTEGER NOT NULL DEFAULT 0,
  contact TEXT NOT NULL, phone TEXT NOT NULL, city TEXT NOT NULL, address TEXT NOT NULL DEFAULT '',
  gift INTEGER NOT NULL DEFAULT 0, card TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
  items TEXT NOT NULL, total INTEGER, internal_note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS order_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  at INTEGER NOT NULL, status TEXT NOT NULL, message TEXT NOT NULL DEFAULT ''
);
"""
order_limit = security.Throttle(10, 300, 3600)
public = APIRouter(prefix="/api/shop")
admin = APIRouter(prefix="/api/shop/admin", dependencies=[Depends(security.require_admin)])


def init(con):
    con.executescript(SCHEMA)
    if not db.get_setting(con, "shop_seeded"):  # once only: a deleted product must stay deleted
        for n, p in enumerate(json.loads(SEED.read_text(encoding="utf-8"))):
            _insert(con, p, n)
        db.set_setting(con, "shop_seeded", True)


def _insert(con, p, sort):
    row = {k: p[k] for k in ("slug", *TEXT)} | {"sizes": json.dumps(p["sizes"]), "active": int(p.get("active", True)), "sort": sort}
    return con.execute(f"INSERT INTO products({','.join(row)}) VALUES({','.join(':' + k for k in row)})", row).lastrowid


def _product(row):
    return {**dict(row), "sizes": json.loads(row["sizes"]), "active": bool(row["active"])}


def media_dir() -> Path:
    return config.DB_PATH.parent / "media"


# ---------- input ----------
class Line(Clean):
    slug: str = Field(max_length=60)
    ml: int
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
    website: str = Field(default="", max_length=200)  # honeypot

    @field_validator("phone")
    @classmethod
    def _phone(cls, v):
        return normalize_phone(v)


class Size(Clean):
    ml: int = Field(ge=1, le=5000)
    price: int | None = Field(default=None, ge=1, le=10**10)
    stock: int | None = Field(default=None, ge=0, le=10**6)


class ProductIn(Clean):
    name: str = Field(min_length=2, max_length=80)
    latin: str = Field(default="", max_length=80)
    brand: str = Field(default="", max_length=80)
    gender: Literal["w", "m", "u"]
    family: Literal["floral", "warm", "fresh", "woody"]
    type: str = Field(default="", max_length=40)
    blurb: str = Field(default="", max_length=600)
    top: str = Field(default="", max_length=160)
    heart: str = Field(default="", max_length=160)
    base: str = Field(default="", max_length=160)
    image: str = Field(default="", pattern=r"^([a-z0-9-]{0,60}|m/[a-f0-9]{24}\.jpg)$")
    sizes: list[Size] = Field(min_length=1, max_length=8)
    active: bool = True

    @model_validator(mode="after")
    def _sizes(self):
        if len({s.ml for s in self.sizes}) != len(self.sizes):
            raise ValueError("هر حجم را فقط یک بار بنویسید.")
        self.sizes.sort(key=lambda s: s.ml)
        return self


class PriceRow(Clean):
    id: int
    sizes: list[Size] = Field(min_length=1, max_length=8)
    active: bool


class Prices(Clean):
    rows: list[PriceRow] = Field(max_length=500)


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
        return {"products": [_product(r) for r in rows], "contact": db.get_setting(con, "contact")}


def _move_stock(con, items, sign):
    """sign -1 takes the order out of stock, +1 puts it back. Sizes without a stock number are not counted."""
    for i in items:
        row = con.execute("SELECT id, sizes FROM products WHERE slug=?", (i["slug"],)).fetchone()
        if not row:
            continue
        sizes = json.loads(row["sizes"])
        for s in sizes:
            if s["ml"] == i["ml"] and s["stock"] is not None:
                if s["stock"] + sign * i["qty"] < 0:
                    raise HTTPException(409, f"از {i['name']}، {i['ml']} میل، فقط {s['stock']} عدد مانده است.")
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
        merged[(i.slug, i.ml)] = merged.get((i.slug, i.ml), 0) + i.qty
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")  # two people cannot take the last bottle
        items = []
        for (slug, ml), qty in merged.items():
            row = con.execute("SELECT * FROM products WHERE slug=? AND active=1", (slug,)).fetchone()
            size = next((s for s in json.loads(row["sizes"]) if s["ml"] == ml), None) if row else None
            if not size:
                raise HTTPException(409, "یکی از عطرهای سبد دیگر موجود نیست. سبد را بررسی کنید.")
            items.append({"slug": slug, "name": row["name"], "ml": ml, "qty": qty, "price": size["price"]})
        _move_stock(con, items, -1)
        total = sum(i["price"] * i["qty"] for i in items) if all(i["price"] for i in items) else None
        data = body.model_dump(exclude={"website", "items"}) | {
            "created_at": now, "updated_at": now, "items": json.dumps(items, ensure_ascii=False), "total": total}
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
                "total": row["total"], "events": _events(con, row["id"])}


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
            _move_stock(con, json.loads(row["items"]), 1 if body.status == "cancelled" else -1)
        con.execute("UPDATE orders SET status=?, internal_note=?, total=?, updated_at=? WHERE id=?",
                    (body.status, body.internal_note, body.total, now, oid))
        if body.status != row["status"] or body.message:
            con.execute("INSERT INTO order_events(order_id,at,status,message) VALUES(?,?,?,?)", (oid, now, body.status, body.message))
    return get_order(oid)


@admin.get("/products")
def all_products():
    with db.connect() as con:
        return {"products": [_product(r) for r in con.execute("SELECT * FROM products ORDER BY sort, id")],
                "contact": db.get_setting(con, "contact")}


@admin.put("/prices")
def save_prices(body: Prices):
    with db.connect() as con:
        for r in body.rows:
            con.execute("UPDATE products SET sizes=?, active=? WHERE id=?",
                        (json.dumps([s.model_dump() for s in r.sizes]), int(r.active), r.id))
    return all_products()


@admin.post("/products", status_code=201)
def add_product(body: ProductIn):
    base = re.sub(r"[^a-z0-9]+", "-", body.latin.lower()).strip("-")[:40] or "perfume"
    with db.connect() as con:
        slug = base
        while con.execute("SELECT 1 FROM products WHERE slug=?", (slug,)).fetchone():
            slug = f"{base}-{secrets.token_hex(2)}"
        first = con.execute("SELECT COALESCE(MIN(sort),0)-1 FROM products").fetchone()[0]
        pid = _insert(con, body.model_dump() | {"slug": slug}, first)
        return _product(con.execute("SELECT * FROM products WHERE id=?", (pid,)).fetchone())


@admin.put("/products/{pid}")
def edit_product(pid: int, body: ProductIn):
    data = body.model_dump()
    data |= {"sizes": json.dumps(data["sizes"]), "active": int(body.active), "id": pid}
    with db.connect() as con:
        cur = con.execute(f"UPDATE products SET {','.join(f'{k}=:{k}' for k in (*TEXT, 'sizes', 'active'))} WHERE id=:id", data)
        if not cur.rowcount:
            raise HTTPException(404, "این محصول پیدا نشد.")
        return _product(con.execute("SELECT * FROM products WHERE id=?", (pid,)).fetchone())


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
