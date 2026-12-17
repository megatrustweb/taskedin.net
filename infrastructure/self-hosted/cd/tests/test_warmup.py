import json
from pathlib import Path
import sys
import unittest
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from warmup import warm_public_routes, validate_manifest, read_response, WarmupFailure

COMMIT = "a" * 40
def manifest(paths=("/", "/en")):
    return {"version": 1, "generatedAt": "2026-10-18T06:00:00.000Z", "routes": [
        {"path": path, "language": "ar" if index == 0 else "en", "purpose": "HOME", "priority": 1}
        for index, path in enumerate(paths)]}

class WarmupTests(unittest.TestCase):
    def test_fixed_origins_read_only_requests_and_bounded_result(self):
        calls = []
        def fetch(port, path, timeout, limit, keep_body):
            calls.append((port, path, timeout, limit, keep_body))
            return 200, {}, json.dumps(manifest()).encode() if keep_body else b""
        result = warm_public_routes(COMMIT, fetch=fetch)
        self.assertEqual(result["status"], "warmed")
        self.assertEqual(result["succeeded"], 2)
        self.assertEqual(calls[0][:2], (4100, "/api/v1/internal/public-warmup-manifest"))
        self.assertEqual({call[0] for call in calls[1:]}, {3100})
        self.assertTrue(all(call[2] <= 15 for call in calls))
        self.assertLess(len(json.dumps(result)), 65536)

    def test_cross_origin_and_unsafe_redirects_are_not_followed(self):
        calls = []
        def fetch(port, path, timeout, limit, keep_body):
            calls.append(path)
            if keep_body: return 200, {}, json.dumps(manifest(("/",))).encode()
            return 302, {"location": "http://169.254.169.254/latest/meta-data"}, b""
        result = warm_public_routes(COMMIT, fetch=fetch)
        self.assertEqual(result["status"], "degraded")
        self.assertEqual(result["failed"], [{"path": "/", "code": "UNSAFE_REDIRECT"}])
        self.assertEqual(len(calls), 2)

    def test_duplicate_unpublished_style_paths_and_malformed_manifest_fail_closed(self):
        for value in [manifest(("/", "/")), manifest(("/api/v1/auth/session",)),
                      manifest(("/app-download/scan",)), manifest(("/../secret",)),
                      manifest(("/x?q=private",)), manifest(("/x%2fsecret",)),
                      {**manifest(), "content": "unexpected"}]:
            with self.subTest(value=value):
                with self.assertRaises(ValueError): validate_manifest(value)

    def test_http_failure_and_transport_limits_return_degraded_instead_of_raising(self):
        def fetch(port, path, timeout, limit, keep_body):
            if keep_body: return 200, {}, json.dumps(manifest()).encode()
            if path == "/": return 404, {}, b""
            raise TimeoutError()
        result = warm_public_routes(COMMIT, fetch=fetch)
        self.assertEqual(result["status"], "degraded")
        self.assertEqual({row["code"] for row in result["failed"]}, {"HTTP_404", "TIMEOUT"})

    def test_manifest_outage_stays_degraded_and_rejects_invalid_commit_identity(self):
        result = warm_public_routes(COMMIT, fetch=lambda *args: (503, {}, b""))
        self.assertEqual(result["status"], "degraded")
        self.assertEqual(result["errorCode"], "MANIFEST_UNAVAILABLE")
        with self.assertRaises(ValueError): warm_public_routes("not-a-commit")

    def test_encoded_same_origin_canonical_redirect_is_consumed(self):
        calls = []
        def fetch(port, path, timeout, limit, keep_body):
            calls.append(path)
            if keep_body: return 200, {}, json.dumps(manifest(("/",))).encode()
            if path == "/": return 307, {"location": "/en/%D9%85%D9%87%D8%A7%D9%85"}, b""
            return 200, {}, b""
        self.assertEqual(warm_public_routes(COMMIT, fetch=fetch)["status"], "warmed")
        self.assertEqual(calls[-1], "/en/مهام")

    def test_native_transport_enforces_body_cap_timeout_and_omits_identity_headers(self):
        seen = []
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                seen.append(dict(self.headers))
                self.send_response(200)
                self.end_headers()
                if self.path == "/slow": time.sleep(0.15)
                try: self.wfile.write(b"oversized")
                except OSError: pass
            def log_message(self, *_args): pass
        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with self.assertRaises(WarmupFailure) as error:
                read_response(server.server_port, "/", 1, 3, False)
            self.assertEqual(error.exception.code, "BODY_LIMIT")
            with self.assertRaises(TimeoutError):
                read_response(server.server_port, "/slow", 0.03, 1024, False)
            for headers in seen:
                self.assertNotIn("Cookie", headers)
                self.assertNotIn("Authorization", headers)
        finally:
            server.shutdown()
            server.server_close()

if __name__ == "__main__": unittest.main()
