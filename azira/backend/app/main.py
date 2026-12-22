import csv
import io
import json
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from . import config, db, security, shop
from .catalog import EDITIONS, PACKS, SCENTS, STATUSES, TIMING
from .schemas import Login, NewPassword, NewRequest, RequestPatch, Settings, TrackQuery

PERSIAN = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")
ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"  # no look-alike characters


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    yield


app = FastAPI(title="Azira API", version="1.0.0", lifespan=lifespan, docs_url="/api/docs",
              redoc_url=None, openapi_url="/api/openapi.json")
app.add_middleware(GZipMiddleware, minimum_size=2000)
app.add_middleware(CORSMiddleware, allow_origins=config.ORIGINS, allow_methods=["GET", "POST", "PUT", "DELETE"],
                   allow_headers=["Content-Type", "X-Admin-Token", "Authorization"])


@app.middleware("http")
async def headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "same-origin"
    if request.url.path.startswith("/api/"):
        media = request.url.path.startswith("/api/shop/media/") and response.status_code == 200
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable" if media else "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def invalid(_: Request, exc: RequestValidationError):
    """One Persian message per field, keyed the way the form names them."""
    fields = {}
    for err in exc.errors():
        name = str(err["loc"][-1])
        custom = err["type"] == "value_error"
        fields[name] = str(err["ctx"]["error"]) if custom else "این بخش را بررسی کنید."
    return JSONResponse({"detail": "چند بخش از فرم نیاز به اصلاح دارد.", "fields": fields}, status_code=422)


def scent_text(row) -> str:
    """One perfume by name, or every perfume with its quantity."""
    items = json.loads(row["items"]) if row["items"] else []
    if len(items) < 2:
        return SCENTS[row["scent"]]
    return "، ".join(f"{SCENTS[i['scent']]} {str(i['qty']).translate(PERSIAN)} عدد" for i in items)


# ---------- public ----------
@app.get("/api/health")
def health():
    with db.connect() as con:
        con.execute("SELECT 1 FROM requests LIMIT 1")
    return {"ok": True}


@app.get("/api/catalog")
def catalog():
    with db.connect() as con:
        return {"packs": db.get_setting(con, "packs"), "contact": db.get_setting(con, "contact")}


@app.post("/api/requests", status_code=201)
def create_request(body: NewRequest, request: Request):
    security.request_limit.hit(request)
    if body.website:
        return {"code": "AZ-" + "".join(secrets.choice(ALPHABET) for _ in range(6))}
    now = int(time.time())
    data = body.model_dump(exclude={"website"})
    data["items"] = json.dumps(data["items"]) if data["items"] else ""
    with db.connect() as con:
        pack = db.get_setting(con, "packs")[body.pack]
        if pack["min_qty"] and body.qty < pack["min_qty"]:
            return JSONResponse({"detail": "تعداد کمتر از حداقل این پک است.",
                                 "fields": {"qty": f"حداقل سفارش این پک {pack['min_qty']} عدد است."}}, 422)
        data |= {"created_at": now, "updated_at": now, "unit_price": pack["price"]}
        for _ in range(6):
            data["code"] = "AZ-" + "".join(secrets.choice(ALPHABET) for _ in range(6))
            try:
                cur = con.execute(
                    f"INSERT INTO requests({','.join(data)}) VALUES({','.join(':' + k for k in data)})", data)
                break
            except sqlite3.IntegrityError:
                continue
        else:
            raise HTTPException(503, "ثبت انجام نشد. دوباره امتحان کنید.")
        con.execute("INSERT INTO events(request_id,at,status) VALUES(?,?,'new')", (cur.lastrowid, now))
    return {"code": data["code"]}


@app.post("/api/track")
def track(body: TrackQuery, request: Request):
    security.track_limit.hit(request)
    with db.connect() as con:
        row = con.execute("SELECT * FROM requests WHERE code=?", (body.code,)).fetchone()
        if not row or not secrets.compare_digest(row["phone"][-4:], body.phone_last4):
            raise HTTPException(404, "درخواستی با این کد و شماره پیدا نشد.")
        events = con.execute("SELECT at,status,message FROM events WHERE request_id=? ORDER BY id", (row["id"],))
        return {
            "code": row["code"], "org": row["org"], "status": row["status"], "status_label": STATUSES[row["status"]],
            "pack": PACKS[row["pack"]], "scent": scent_text(row), "qty": row["qty"],
            "events": [{**dict(e), "label": STATUSES[e["status"]]} for e in events],
        }


# ---------- admin ----------
@app.post("/api/admin/login")
def login(body: Login, request: Request):
    security.login_limit.hit(request)
    with db.connect() as con:
        stored = db.get_setting(con, "admin_password")
        if not stored:
            raise HTTPException(409, "هنوز رمزی برای پنل تعیین نشده است.")
        if not security.check_password(body.password, stored):
            raise HTTPException(401, "رمز درست نیست.")
        return {"token": security.open_session(con)}


@app.post("/api/admin/logout")
def logout(token: str = Depends(security.require_admin)):
    with db.connect() as con:
        security.close_session(con, token)
    return {"ok": True}


@app.put("/api/admin/password")
def set_password(body: NewPassword, x_admin_token: str = Header(default=""), x_sender_uid: str = Header(default="")):
    owner = bool(config.OWNER_UID) and secrets.compare_digest(x_sender_uid.encode(), config.OWNER_UID.encode())
    if not owner:
        security.require_admin(x_admin_token)
    with db.connect() as con:
        db.set_setting(con, "admin_password", security.hash_password(body.password))
        con.execute("DELETE FROM sessions")
    return {"ok": True}


def _label(row) -> dict:
    return {**dict(row), "status_label": STATUSES[row["status"]], "pack_label": PACKS[row["pack"]],
            "scent_label": scent_text(row), "timing_label": TIMING[row["timing"]],
            "edition_label": EDITIONS[row["edition"]]}


@app.get("/api/admin/requests", dependencies=[Depends(security.require_admin)])
def list_requests(status: str = "", q: str = Query("", max_length=80), page: int = Query(1, ge=1)):
    where, args = ["1=1"], []
    if status:
        where.append("status=?")
        args.append(status)
    if q.strip():
        where.append("(org LIKE ? ESCAPE '\\' OR contact LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR code LIKE ? ESCAPE '\\')")
        safe = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        args += [f"%{safe}%"] * 4
    clause = " AND ".join(where)
    with db.connect() as con:
        total = con.execute(f"SELECT COUNT(*) FROM requests WHERE {clause}", args).fetchone()[0]
        rows = con.execute(f"SELECT * FROM requests WHERE {clause} ORDER BY id DESC LIMIT 30 OFFSET ?",
                           [*args, (page - 1) * 30]).fetchall()
        counts = dict(con.execute("SELECT status, COUNT(*) FROM requests GROUP BY status").fetchall())
    return {"total": total, "page": page, "pages": max(1, -(-total // 30)), "counts": counts,
            "statuses": STATUSES, "items": [_label(r) for r in rows]}


@app.get("/api/admin/requests/{rid}", dependencies=[Depends(security.require_admin)])
def get_request(rid: int):
    with db.connect() as con:
        row = con.execute("SELECT * FROM requests WHERE id=?", (rid,)).fetchone()
        if not row:
            raise HTTPException(404, "این درخواست پیدا نشد.")
        events = con.execute("SELECT at,status,message FROM events WHERE request_id=? ORDER BY id", (rid,)).fetchall()
    return {**_label(row), "events": [{**dict(e), "label": STATUSES[e["status"]]} for e in events]}


@app.put("/api/admin/requests/{rid}", dependencies=[Depends(security.require_admin)])
def update_request(rid: int, body: RequestPatch):
    now = int(time.time())
    with db.connect() as con:
        row = con.execute("SELECT status FROM requests WHERE id=?", (rid,)).fetchone()
        if not row:
            raise HTTPException(404, "این درخواست پیدا نشد.")
        status = body.status or row["status"]
        con.execute("UPDATE requests SET status=?, updated_at=? WHERE id=?", (status, now, rid))
        if body.internal_note is not None:
            con.execute("UPDATE requests SET internal_note=? WHERE id=?", (body.internal_note, rid))
        if status != row["status"] or body.message:
            con.execute("INSERT INTO events(request_id,at,status,message) VALUES(?,?,?,?)",
                        (rid, now, status, body.message))
    return get_request(rid)


@app.get("/api/admin/export.csv", dependencies=[Depends(security.require_admin)])
def export_csv():
    cols = ["code", "edition_label", "created_at", "status_label", "org", "founded", "contact", "phone", "email", "city", "pack_label",
            "scent_label", "qty", "timing_label", "engraving", "sample", "unit_price", "note", "internal_note"]
    heads = ["کد", "سایت", "تاریخ ثبت (UTC)", "وضعیت", "سازمان", "سال تأسیس", "رابط", "تلفن", "ایمیل", "شهر", "پک", "رایحه",
             "تعداد", "زمان", "نشان یا نام", "نمونه", "قیمت واحد", "توضیح مشتری", "یادداشت داخلی"]
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(heads)
    with db.connect() as con:
        for row in con.execute("SELECT * FROM requests ORDER BY id DESC"):
            item = _label(row)
            item["created_at"] = time.strftime("%Y-%m-%d %H:%M", time.gmtime(item["created_at"]))
            cells = ["" if item[c] is None else str(item[c]) for c in cols]
            # A leading = + - @ would run as a formula in Excel.
            writer.writerow(["'" + c if c[:1] in "=+-@\t\r" and c else c for c in cells])
    return Response("\ufeff" + out.getvalue(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="azira-requests.csv"'})


@app.get("/api/admin/settings", dependencies=[Depends(security.require_admin)])
def read_settings():
    return catalog()


@app.put("/api/admin/settings", dependencies=[Depends(security.require_admin)])
def write_settings(body: Settings):
    with db.connect() as con:
        packs = db.get_setting(con, "packs") | {k: v.model_dump() for k, v in body.packs.items()}
        db.set_setting(con, "packs", packs)
        db.set_setting(con, "contact", body.contact.model_dump())
    return catalog()


app.include_router(shop.public)
app.include_router(shop.admin)


# ---------- site ----------
# Only these files are served; the backend folder and the database are never reachable.
def _page(name: str):
    return lambda: FileResponse(config.SITE_DIR / name)


if (config.SITE_DIR / "index.html").exists():
    for path, name in {"/": "index.html", "/index.html": "index.html", "/track.html": "track.html",
                       "/admin.html": "admin.html", "/atr/": "atr/index.html"}.items():
        app.add_api_route(path, _page(name), include_in_schema=False)
    if (config.SITE_DIR / "atr").exists():
        app.mount("/atr", StaticFiles(directory=config.SITE_DIR / "atr"), name="atr")
    if (config.SITE_DIR / "shop").exists():
        app.mount("/shop", StaticFiles(directory=config.SITE_DIR / "shop", html=True), name="shop")
    app.mount("/assets", StaticFiles(directory=config.SITE_DIR / "assets"), name="assets")
