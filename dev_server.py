#!/usr/bin/env python3
"""Static admin frontend server with /admin proxy for local development."""

from __future__ import annotations

import argparse
import http.server
import socketserver
import urllib.error
import urllib.request
from pathlib import Path


ROOT_DIR = Path(__file__).resolve().parent


def build_handler(backend_base: str):
    normalized_backend = backend_base.rstrip("/")

    class AdminFrontendHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

        def do_GET(self):
            if self.path.startswith("/admin/"):
                self._proxy_request()
                return
            if self.path in {"/", "/index.html"} or not Path(self.path.lstrip("/")).suffix:
                self.path = "/index.html"
            super().do_GET()

        def do_POST(self):
            if self.path.startswith("/admin/"):
                self._proxy_request()
                return
            self.send_error(405, "Method Not Allowed")

        def do_PUT(self):
            if self.path.startswith("/admin/"):
                self._proxy_request()
                return
            self.send_error(405, "Method Not Allowed")

        def do_DELETE(self):
            if self.path.startswith("/admin/"):
                self._proxy_request()
                return
            self.send_error(405, "Method Not Allowed")

        def do_OPTIONS(self):
            if self.path.startswith("/admin/"):
                self._proxy_request()
                return
            self.send_error(405, "Method Not Allowed")

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

        def _proxy_request(self):
            target_url = f"{normalized_backend}{self.path}"
            content_length = int(self.headers.get("Content-Length", "0"))
            body = self.rfile.read(content_length) if content_length > 0 else None
            request = urllib.request.Request(
                target_url,
                data=body,
                method=self.command,
                headers=self._build_proxy_headers(),
            )
            try:
                with urllib.request.urlopen(request) as response:
                    payload = response.read()
                    self.send_response(response.status)
                    for key, value in response.headers.items():
                        lower_key = key.lower()
                        if lower_key in {"transfer-encoding", "connection", "content-encoding"}:
                            continue
                        self.send_header(key, value)
                    self.end_headers()
                    self.wfile.write(payload)
            except urllib.error.HTTPError as error:
                payload = error.read()
                self.send_response(error.code)
                for key, value in error.headers.items():
                    lower_key = key.lower()
                    if lower_key in {"transfer-encoding", "connection", "content-encoding"}:
                        continue
                    self.send_header(key, value)
                self.end_headers()
                if payload:
                    self.wfile.write(payload)
            except urllib.error.URLError as error:
                message = f"Proxy to {target_url} failed: {error.reason}\n".encode("utf-8")
                self.send_response(502)
                self.send_header("Content-Type", "text/plain; charset=utf-8")
                self.send_header("Content-Length", str(len(message)))
                self.end_headers()
                self.wfile.write(message)

        def _build_proxy_headers(self):
            headers = {}
            for key, value in self.headers.items():
                lower_key = key.lower()
                # Treat the proxy hop as server-to-server. Forwarding browser
                # origin/fetch headers makes the backend see a fake cross-origin
                # request and reject login during local development.
                if lower_key in {
                    "host",
                    "content-length",
                    "connection",
                    "origin",
                    "referer",
                    "sec-fetch-site",
                    "sec-fetch-mode",
                    "sec-fetch-dest",
                }:
                    continue
                headers[key] = value
            return headers

    return AdminFrontendHandler


def parse_args():
    parser = argparse.ArgumentParser(description="Admin frontend local dev server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8766)
    parser.add_argument("--backend", default="http://127.0.0.1:20020")
    return parser.parse_args()


def main():
    args = parse_args()
    handler = build_handler(args.backend)
    with socketserver.ThreadingTCPServer((args.host, args.port), handler) as httpd:
        print(
            f"Serving admin frontend at http://{args.host}:{args.port}/ "
            f"with /admin proxy to {args.backend}",
            flush=True,
        )
        httpd.serve_forever()


if __name__ == "__main__":
    main()
