"""
Vercel Python Serverless Function entrypoint for CodeJudge Engine API.

Exposes a top-level `class handler(BaseHTTPRequestHandler)` compatible with
Vercel's Python runtime and normalizes rewritten `/api/index?__cj_path=...`
paths back to `/api/...` routes before invoking `ApiRouter`.
"""

from http.server import BaseHTTPRequestHandler
import json
import os
import shutil
import sys
from typing import Any, Tuple
from urllib.parse import parse_qs, urlencode, urlparse

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

from backend.server import create_app

IS_VERCEL = bool(os.environ.get("VERCEL"))
DATA_DIR = "/tmp/codejudge_data" if IS_VERCEL else os.path.join(REPO_ROOT, "backend", "data")
SEED_DIR = os.path.join(REPO_ROOT, "backend", "data")

if IS_VERCEL and not os.path.exists(DATA_DIR) and os.path.isdir(SEED_DIR):
    shutil.copytree(SEED_DIR, DATA_DIR, dirs_exist_ok=True)

_router, _web_dir = create_app(
    data_dir=DATA_DIR,
    web_dir=os.path.join(REPO_ROOT, "web"),
    queue_delay_sec=0.0 if IS_VERCEL else 0.15,
)


def normalize_vercel_path(raw_path: str) -> Tuple[str, str]:
    """
    Normalize incoming request path and query string from Vercel rewrites.

    Handles both:
      - Direct/preserved paths: `/api/auth/roles?x=1`
      - Rewritten paths: `/api/index?__cj_path=auth/roles&x=1`
    """
    parsed = urlparse(raw_path or "/api/health")
    qs = parse_qs(parsed.query, keep_blank_values=True)
    cj_path_vals = qs.pop("__cj_path", None)

    if parsed.path in ("/api/index", "/api/index.py", "/api", "/api/"):
        if cj_path_vals and cj_path_vals[0].strip("/"):
            sub = cj_path_vals[0].strip("/")
            # Avoid double `/api/api/...` if caller or rewrite included prefix
            if sub.startswith("api/"):
                sub = sub[4:]
            norm_path = f"/api/{sub}"
        else:
            norm_path = "/api/health"
    else:
        norm_path = parsed.path

    clean_query = urlencode(qs, doseq=True)
    return norm_path, clean_query


class handler(BaseHTTPRequestHandler):
    """Vercel Python serverless BaseHTTPRequestHandler."""

    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: Any) -> None:
        sys.stderr.write(f"[CodeJudge-Vercel] {format % args}\n")

    def _send_cors_headers(self) -> None:
        origin = self.headers.get("Origin")
        self.send_header("Access-Control-Allow-Origin", origin if origin else "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def _send_json(self, status_code: int, payload: Any) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _read_json_body(self) -> Tuple[bool, Any]:
        content_len = self.headers.get("Content-Length")
        if not content_len:
            return True, {}
        try:
            length = int(content_len)
        except ValueError:
            return False, "Invalid Content-Length header."
        if length <= 0:
            return True, {}
        if length > 2 * 1024 * 1024:
            return False, "Request payload too large (max 2 MB)."
        raw = self.rfile.read(length)
        try:
            return True, json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            return False, f"Invalid JSON request body: {exc}"

    def _dispatch(self, method: str) -> None:
        norm_path, clean_query = normalize_vercel_path(self.path)
        body: Any = {}
        if method in ("POST", "PUT", "PATCH"):
            ok, parsed_body = self._read_json_body()
            if not ok:
                self._send_json(400, {"error": parsed_body})
                return
            body = parsed_body

        headers_dict = {k: v for k, v in self.headers.items()}
        status_code, resp_payload = _router.handle(
            method=method,
            path=norm_path,
            query_string=clean_query,
            headers=headers_dict,
            body=body,
        )
        self._send_json(status_code, resp_payload)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._send_cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        self._dispatch("GET")

    def do_POST(self) -> None:
        self._dispatch("POST")

    def do_PUT(self) -> None:
        self._dispatch("PUT")

    def do_DELETE(self) -> None:
        self._dispatch("DELETE")
