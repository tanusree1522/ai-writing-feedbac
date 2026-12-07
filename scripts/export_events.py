"""Export the behavior log to a CSV file that researchers can analyze.

Real user ids are replaced with pseudonyms (a salted hash), so the file can be
shared without showing who did what. Keep the salt secret: anyone with the salt
and the database could link pseudonyms back to accounts.

Usage:
    pip install -r scripts/requirements.txt
    python scripts/export_events.py --out events.csv --since 2027-01-01

Database settings are read from server/.env (or from environment variables).
"""

import argparse
import csv
import hashlib
import json
import os
from datetime import date
from pathlib import Path

import mysql.connector
from dotenv import load_dotenv

ENV_FILE = Path(__file__).resolve().parent.parent / "server" / ".env"


def pseudonym(user_id: int, salt: str) -> str:
    """Return a stable, anonymous label for a user, like 'u_3f9a1c2b'."""
    digest = hashlib.sha256(f"{salt}:{user_id}".encode()).hexdigest()
    return f"u_{digest[:8]}"


def fetch_events(since: date):
    connection = mysql.connector.connect(
        host=os.environ.get("DB_HOST", "127.0.0.1"),
        port=int(os.environ.get("DB_PORT", "3306")),
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        database=os.environ["DB_NAME"],
    )
    try:
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT e.id, e.user_id, u.role, e.event_type, e.details, e.created_at
              FROM events e
              JOIN users u ON u.id = e.user_id
             WHERE e.created_at >= %s
             ORDER BY e.created_at
            """,
            (since,),
        )
        return cursor.fetchall()
    finally:
        connection.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", default="events.csv", help="CSV file to write")
    parser.add_argument(
        "--since",
        type=date.fromisoformat,
        default=date(2000, 1, 1),
        help="only events on or after this date (YYYY-MM-DD)",
    )
    args = parser.parse_args()

    load_dotenv(ENV_FILE)
    salt = os.environ.get("EXPORT_SALT")
    if not salt:
        raise SystemExit("Set EXPORT_SALT (any long secret string) before exporting.")

    rows = fetch_events(args.since)
    with open(args.out, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["event_id", "participant", "role", "event_type", "details", "timestamp"])
        for row in rows:
            details = row["details"]
            if isinstance(details, (bytes, bytearray)):
                details = details.decode()
            if isinstance(details, dict):
                details = json.dumps(details)
            writer.writerow(
                [
                    row["id"],
                    pseudonym(row["user_id"], salt),
                    row["role"],
                    row["event_type"],
                    details or "",
                    row["created_at"].isoformat(),
                ]
            )

    print(f"Wrote {len(rows)} events to {args.out}")


if __name__ == "__main__":
    main()
