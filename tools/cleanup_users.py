"""Remove unwanted user accounts and their data from tracker.db.

Usage:
    python tools/cleanup_users.py --keep 6,9,10

Accounts not listed in --keep are deleted from users, shows,
watched_episodes and watched_movies. A backup of the database file is
made first. The script asks for confirmation unless --yes is given.

Add --set-password USERNAME to set a new password on one account. The
script asks for the password twice.
"""
import argparse
import getpass
import shutil
import sqlite3
import time
from pathlib import Path
from werkzeug.security import generate_password_hash

DB = Path(__file__).resolve().parent.parent / "tracker.db"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--keep", required=True, help="user ids to keep, e.g. 6,9,10")
    ap.add_argument("--db", default=str(DB))
    ap.add_argument("--set-password", default=None, help="username to set a new password on")
    ap.add_argument("--yes", action="store_true")
    args = ap.parse_args()

    keep = [int(x) for x in args.keep.split(",") if x.strip()]
    db = Path(args.db)
    if not db.exists():
        raise SystemExit(f"Database not found: {db}")

    conn = sqlite3.connect(db)
    rows = list(conn.execute("SELECT id, username FROM users ORDER BY id"))
    drop = [r for r in rows if r[0] not in keep]
    stay = [r for r in rows if r[0] in keep]

    print("Keep:", ", ".join(f"{u} (id {i})" for i, u in stay) or "nothing")
    print("Delete:", ", ".join(f"{u} (id {i})" for i, u in drop) or "nothing")
    if not args.yes:
        if input("Type yes to continue: ").strip().lower() != "yes":
            raise SystemExit("Cancelled.")

    backup = db.with_name(f"{db.name}.bak-{time.strftime('%Y%m%d-%H%M%S')}")
    shutil.copy2(db, backup)
    print("Backup:", backup)

    for uid, _name in drop:
        for table, col in (("shows", "user_id"),
                           ("watched_episodes", "user_id"),
                           ("watched_movies", "user_id")):
            cur = conn.execute(f"DELETE FROM {table} WHERE {col}=?", (uid,))
            print(f"  {table} user {uid}: {cur.rowcount} rows")
        conn.execute("DELETE FROM users WHERE id=?", (uid,))
    conn.commit()

    if args.set_password:
        pw1 = getpass.getpass("New password: ")
        pw2 = getpass.getpass("Repeat password: ")
        if not pw1 or pw1 != pw2:
            raise SystemExit("Passwords do not match. Nothing changed for the password.")
        conn.execute(
            "UPDATE users SET password_hash=?, password_reset_token=NULL, "
            "password_reset_expires=NULL WHERE username=?",
            (generate_password_hash(pw1), args.set_password),
        )
        conn.commit()
        print("Password updated for", args.set_password)

    print("\nRemaining users:")
    for i, u, sh, ep, mv in conn.execute(
        "SELECT u.id, u.username,"
        " (SELECT COUNT(*) FROM shows s WHERE s.user_id=u.id),"
        " (SELECT COUNT(*) FROM watched_episodes w WHERE w.user_id=u.id),"
        " (SELECT COUNT(*) FROM watched_movies m WHERE m.user_id=u.id)"
        " FROM users u ORDER BY u.id"
    ):
        print(f"  id {i}: {u} - {sh} shows, {ep} episodes, {mv} movies")
    conn.close()


if __name__ == "__main__":
    main()
