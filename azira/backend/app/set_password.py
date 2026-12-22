"""Set the admin password on a server:  python -m app.set_password"""
import getpass

from . import db, security

if __name__ == "__main__":
    db.init()
    first = getpass.getpass("New admin password (10+ characters): ")
    if len(first) < 10 or first != getpass.getpass("Repeat: "):
        raise SystemExit("Passwords must match and have at least 10 characters.")
    with db.connect() as con:
        db.set_setting(con, "admin_password", security.hash_password(first))
        con.execute("DELETE FROM sessions")
    print("Saved.")
