import hashlib
import hmac
import secrets
import threading
import time
from collections import defaultdict, deque

from fastapi import Header, HTTPException, Request

from . import config, db


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"{salt.hex()}:{digest.hex()}"


def check_password(password: str, stored: str) -> bool:
    salt, digest = stored.split(":")
    got = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1)
    return hmac.compare_digest(got.hex(), digest)


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def open_session(con) -> str:
    token, now = secrets.token_urlsafe(32), int(time.time())
    con.execute("DELETE FROM sessions WHERE expires_at < ?", (now,))
    con.execute("INSERT INTO sessions VALUES(?,?)", (_digest(token), now + config.SESSION_HOURS * 3600))
    return token


def close_session(con, token: str) -> None:
    con.execute("DELETE FROM sessions WHERE token_hash=?", (_digest(token),))


def require_admin(x_admin_token: str = Header(default="")) -> str:
    with db.connect() as con:
        row = con.execute(
            "SELECT 1 FROM sessions WHERE token_hash=? AND expires_at>?",
            (_digest(x_admin_token), int(time.time())),
        ).fetchone()
    if not row:
        raise HTTPException(401, "نشست شما تمام شده است. دوباره وارد شوید.")
    return x_admin_token


class Throttle:
    """Sliding-window limit per client, plus one across all clients (X-Forwarded-For can be forged)."""

    def __init__(self, per_client: int, overall: int, seconds: int):
        self.per_client, self.overall, self.seconds = per_client, overall, seconds
        self.hits: dict[str, deque] = defaultdict(deque)
        self.lock = threading.Lock()

    def _count(self, key: str, now: float) -> int:
        q = self.hits[key]
        while q and q[0] < now - self.seconds:
            q.popleft()
        return len(q)

    def hit(self, request: Request) -> None:
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        client = "c:" + (forwarded or (request.client.host if request.client else "?"))
        now = time.time()
        with self.lock:
            if len(self.hits) > 5000:
                for key in [k for k in self.hits if not self._count(k, now)]:
                    del self.hits[key]
            if self._count(client, now) >= self.per_client or self._count("all", now) >= self.overall:
                raise HTTPException(429, "تعداد تلاش‌ها زیاد شد. چند دقیقه دیگر دوباره امتحان کنید.")
            self.hits[client].append(now)
            self.hits["all"].append(now)

    def clear(self) -> None:
        self.hits.clear()


login_limit = Throttle(8, 60, 900)
request_limit = Throttle(10, 300, 3600)
track_limit = Throttle(15, 400, 600)
