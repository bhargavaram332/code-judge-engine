"""
CodeJudge Engine HTTP Server (Python Standard Library http.server).

Serves:
  - /api/* JSON API endpoints via ApiRouter
  - Static Bootstrap 5 web application files from web/

Usage:
  python3 backend/server.py
  python3 backend/server.py --host 0.0.0.0 --port 8000
"""

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
import sys
from typing import Any, Optional, Tuple
from urllib.parse import urlparse

# Ensure repository root is importable when running `python backend/server.py`
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

from backend.api.router import ApiRouter
from backend.auth.auth_manager import AuthManager
from backend.judge.runner import JudgeEngine
from backend.storage.json_store import JsonStorage


def create_app(
    data_dir: Optional[str] = None,
    web_dir: Optional[str] = None,
    queue_delay_sec: float = 0.15,
) -> Tuple[ApiRouter, str]:
    """Build configured ApiRouter and resolved web directory."""
    resolved_data = data_dir or os.path.join(REPO_ROOT, "backend", "data")
    resolved_web = os.path.abspath(web_dir or os.path.join(REPO_ROOT, "web"))

    storage = JsonStorage(resolved_data)
    auth = AuthManager(storage)
    judge = JudgeEngine()
    router = ApiRouter(
        storage=storage, auth=auth, judge=judge, queue_delay_sec=queue_delay_sec
    )
    return router, resolved_web


def make_handler_class(router: ApiRouter, web_dir: str):
    """Create a BaseHTTPRequestHandler subclass bound to router and web_dir."""

    class CodeJudgeHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, format: str, *args: Any) -> None:
            # Keep server output concise and clean
            sys.stderr.write(
                f"[CodeJudge] {self.address_string()} - {format % args}\n"
            )

        def _send_cors_headers(self) -> None:
            origin = self.headers.get("Origin")
            self.send_header("Access-Control-Allow-Origin", origin if origin else "*")
            self.send_header(
                "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS"
            )
            self.send_header(
                "Access-Control-Allow-Headers", "Content-Type, Authorization"
            )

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

        def _handle_api(self, method: str) -> None:
            parsed = urlparse(self.path)
            body: Any = {}
            if method in ("POST", "PUT", "PATCH"):
                ok, parsed_body = self._read_json_body()
                if not ok:
                    self._send_json(400, {"error": parsed_body})
                    return
                body = parsed_body

            headers_dict = {k: v for k, v in self.headers.items()}
            status_code, resp_payload = router.handle(
                method=method,
                path=parsed.path,
                query_string=parsed.query,
                headers=headers_dict,
                body=body,
            )
            self._send_json(status_code, resp_payload)

        def _serve_static(self) -> None:
            parsed = urlparse(self.path)
            rel_path = parsed.path.lstrip("/")
            if not rel_path:
                rel_path = "index.html"

            # Prevent directory traversal outside web_dir
            candidate = os.path.abspath(os.path.join(web_dir, rel_path))
            web_root_prefix = web_dir + os.sep
            if candidate != web_dir and not candidate.startswith(web_root_prefix):
                self._send_json(403, {"error": "Forbidden path."})
                return

            if os.path.isdir(candidate):
                candidate = os.path.join(candidate, "index.html")

            if not os.path.isfile(candidate):
                # SPA fallback for web routes without file extension
                if "." not in os.path.basename(rel_path):
                    candidate = os.path.join(web_dir, "index.html")
                else:
                    self._send_json(404, {"error": "Static asset not found."})
                    return

            if not os.path.isfile(candidate):
                self._send_json(404, {"error": "Frontend entry file not found."})
                return

            mime_type, _ = mimetypes.guess_type(candidate)
            if candidate.endswith(".js"):
                mime_type = "application/javascript; charset=utf-8"
            elif candidate.endswith(".css"):
                mime_type = "text/css; charset=utf-8"
            elif candidate.endswith(".html"):
                mime_type = "text/html; charset=utf-8"
            elif not mime_type:
                mime_type = "application/octet-stream"

            with open(candidate, "rb") as f:
                content = f.read()

            self.send_response(200)
            self._send_cors_headers()
            self.send_header("Content-Type", mime_type)
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)

        def do_OPTIONS(self) -> None:
            self.send_response(204)
            self._send_cors_headers()
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self) -> None:
            if urlparse(self.path).path.startswith("/api/"):
                self._handle_api("GET")
            else:
                self._serve_static()

        def do_POST(self) -> None:
            if urlparse(self.path).path.startswith("/api/"):
                self._handle_api("POST")
            else:
                self._send_json(405, {"error": "Method not allowed."})

        def do_PUT(self) -> None:
            if urlparse(self.path).path.startswith("/api/"):
                self._handle_api("PUT")
            else:
                self._send_json(405, {"error": "Method not allowed."})

        def do_DELETE(self) -> None:
            if urlparse(self.path).path.startswith("/api/"):
                self._handle_api("DELETE")
            else:
                self._send_json(405, {"error": "Method not allowed."})

    return CodeJudgeHandler


def create_server(
    host: str = "0.0.0.0",
    port: int = 8000,
    data_dir: Optional[str] = None,
    web_dir: Optional[str] = None,
    queue_delay_sec: float = 0.15,
) -> ThreadingHTTPServer:
    """Create a configured ThreadingHTTPServer instance."""
    router, resolved_web = create_app(
        data_dir=data_dir, web_dir=web_dir, queue_delay_sec=queue_delay_sec
    )
    handler_cls = make_handler_class(router, resolved_web)
    ThreadingHTTPServer.allow_reuse_address = True
    return ThreadingHTTPServer((host, port), handler_cls)


def main() -> None:
    parser = argparse.ArgumentParser(description="CodeJudge Engine HTTP Server")
    parser.add_argument(
        "--host",
        default="0.0.0.0",
        help="Host interface to bind (default: 0.0.0.0 for LAN mobile access)",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=int(os.environ.get("PORT", "8000")),
        help="Port to listen on (default: 8000)",
    )
    parser.add_argument(
        "--data-dir",
        default=None,
        help="Path to JSON data persistence directory",
    )
    parser.add_argument(
        "--web-dir",
        default=None,
        help="Path to static Bootstrap web frontend directory",
    )
    args = parser.parse_args()

    server = create_server(
        host=args.host,
        port=args.port,
        data_dir=args.data_dir,
        web_dir=args.web_dir,
    )
    print(f"CodeJudge Engine listening on http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down CodeJudge Engine...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
