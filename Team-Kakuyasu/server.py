import hmac
import json
import os
import secrets
import sqlite3
from datetime import date, datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse


ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"
DATABASE = Path(os.environ.get("DATABASE", ROOT / "bookings.sqlite3"))
HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8000"))
ADMIN_KEY = os.environ.get("ADMIN_KEY") or secrets.token_urlsafe(18)
SLOTS = ("09:00", "13:00", "16:00")
SERVICES = {"cleaning", "shopping", "laundry", "cooking"}
MAX_BODY_SIZE = 16_384


def connect_db():
    connection = sqlite3.connect(DATABASE, timeout=10)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_db():
    with connect_db() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS bookings (
                id TEXT PRIMARY KEY,
                service TEXT NOT NULL,
                booking_date TEXT NOT NULL,
                slot TEXT NOT NULL,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                address TEXT NOT NULL,
                note TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'confirmed',
                created_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS one_active_booking_per_slot
            ON bookings (booking_date, slot) WHERE status = 'confirmed'
            """
        )


def valid_booking_date(value):
    try:
        booking_date = date.fromisoformat(value)
    except (TypeError, ValueError):
        return False
    today = date.today()
    return today < booking_date <= today + timedelta(days=60)


class RequestHandler(BaseHTTPRequestHandler):
    server_version = "KajiBooking/1.0"

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        if length <= 0 or length > MAX_BODY_SIZE:
            return None
        try:
            return json.loads(self.rfile.read(length))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return None

    def is_admin(self):
        supplied = self.headers.get("X-Admin-Key", "")
        return hmac.compare_digest(supplied.encode(), ADMIN_KEY.encode())

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/slots":
            query = parse_qs(parsed.query)
            requested_date = query.get("date", [""])[0]
            if not valid_booking_date(requested_date):
                self.send_json(400, {"error": "日付を選び直してください。"})
                return
            with connect_db() as connection:
                booked = {
                    row["slot"]
                    for row in connection.execute(
                        "SELECT slot FROM bookings WHERE booking_date = ? AND status = 'confirmed'",
                        (requested_date,),
                    )
                }
            self.send_json(200, {"slots": [slot for slot in SLOTS if slot not in booked]})
            return

        if parsed.path == "/api/admin/bookings":
            if not self.is_admin():
                self.send_json(401, {"error": "管理キーが正しくありません。"})
                return
            with connect_db() as connection:
                rows = connection.execute(
                    """
                    SELECT id, service, booking_date, slot, name, phone, address,
                           note, status, created_at
                    FROM bookings ORDER BY booking_date, slot
                    """
                ).fetchall()
            self.send_json(200, {"bookings": [dict(row) for row in rows]})
            return

        self.serve_static(parsed.path)

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/bookings":
            self.create_booking()
            return
        if parsed.path.startswith("/api/admin/bookings/") and parsed.path.endswith("/cancel"):
            self.cancel_booking(parsed.path)
            return
        self.send_json(404, {"error": "ページが見つかりません。"})

    def create_booking(self):
        data = self.read_json()
        if not isinstance(data, dict):
            self.send_json(400, {"error": "入力内容を確認してください。"})
            return

        fields = ("service", "date", "slot", "name", "phone", "address", "note")
        values = {key: data.get(key, "") for key in fields}
        if not isinstance(values["service"], str) or values["service"] not in SERVICES:
            self.send_json(400, {"error": "家事内容を選んでください。"})
            return
        if not valid_booking_date(values["date"]) or values["slot"] not in SLOTS:
            self.send_json(400, {"error": "日付または時間を選び直してください。"})
            return
        for key in ("name", "phone", "address"):
            if not isinstance(values[key], str) or not values[key].strip() or len(values[key]) > 200:
                self.send_json(400, {"error": "お名前・電話番号・住所を入力してください。"})
                return
        if not isinstance(values["note"], str) or len(values["note"]) > 1000:
            self.send_json(400, {"error": "備考は1,000文字以内で入力してください。"})
            return

        booking_id = secrets.token_urlsafe(12)
        try:
            with connect_db() as connection:
                connection.execute("BEGIN IMMEDIATE")
                connection.execute(
                    """
                    INSERT INTO bookings
                        (id, service, booking_date, slot, name, phone, address, note, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        booking_id,
                        values["service"],
                        values["date"],
                        values["slot"],
                        values["name"].strip(),
                        values["phone"].strip(),
                        values["address"].strip(),
                        values["note"].strip(),
                        datetime.now().isoformat(timespec="seconds"),
                    ),
                )
                connection.commit()
        except sqlite3.IntegrityError:
            self.send_json(409, {"error": "この時間は予約済みです。別の時間をお選びください。"})
            return
        self.send_json(201, {"id": booking_id})

    def cancel_booking(self, path):
        if not self.is_admin():
            self.send_json(401, {"error": "管理キーが正しくありません。"})
            return
        booking_id = path[len("/api/admin/bookings/") : -len("/cancel")].strip("/")
        if not booking_id or "/" in booking_id:
            self.send_json(404, {"error": "予約が見つかりません。"})
            return
        with connect_db() as connection:
            cursor = connection.execute(
                "UPDATE bookings SET status = 'cancelled' WHERE id = ? AND status = 'confirmed'",
                (booking_id,),
            )
        if cursor.rowcount == 0:
            self.send_json(404, {"error": "予約が見つからないか、取消済みです。"})
            return
        self.send_json(200, {"ok": True})

    def serve_static(self, path):
        files = {
            "/": ("index.html", "text/html; charset=utf-8"),
            "/index.html": ("index.html", "text/html; charset=utf-8"),
            "/styles.css": ("styles.css", "text/css; charset=utf-8"),
            "/app.js": ("app.js", "text/javascript; charset=utf-8"),
        }
        entry = files.get(path)
        if entry is None:
            self.send_json(404, {"error": "ページが見つかりません。"})
            return
        filename, content_type = entry
        body = (PUBLIC / filename).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format_string, *args):
        super().log_message(format_string, *args)


if __name__ == "__main__":
    initialize_db()
    print("家事おたすけ便: http://{}:{}".format(HOST, PORT))
    print("管理キー: {}".format(ADMIN_KEY))
    print("公開環境ではADMIN_KEYを設定し、HTTPSを使用してください。")
    ThreadingHTTPServer((HOST, PORT), RequestHandler).serve_forever()
