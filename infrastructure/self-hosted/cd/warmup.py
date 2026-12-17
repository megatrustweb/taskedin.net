"""Bounded reads of canonical public routes; never saves document bytes or follows links."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import http.client
import json
import re
import time
from urllib.parse import quote, unquote, urljoin, urlsplit

PURPOSE_PRIORITY = {"HOME": 1, "PRICING": 2, "FEATURES": 2, "BLOGS": 2,
                    "FEATURE_DETAIL": 3, "BLOG_DETAIL": 3}
RESERVED = {"api", "_next", "_taskedin", "__sandbox", "admin-preview",
            "app-download", "uploads", "brand", "backgrounds", "system-not-found"}


def canonical_path(value):
    if not isinstance(value, str) or len(value) > 2048 or not value.startswith("/"):
        return False
    if value == "/":
        return True
    parts = value[1:].split("/")
    content = parts[1:] if parts[0] in ("ar", "en") else parts
    if content and content[0] in RESERVED:
        return False
    return all(part and len(part) <= 200 and not part.startswith("-") and
               not part.endswith("-") and "--" not in part and
               all(char.isalnum() or char == "-" for char in part) for part in parts)


def validate_manifest(value):
    if not isinstance(value, dict) or set(value) != {"version", "generatedAt", "routes"}:
        raise ValueError("Invalid warmup manifest")
    if type(value["version"]) is not int or value["version"] != 1:
        raise ValueError("Invalid warmup version")
    if (not isinstance(value["generatedAt"], str) or len(value["generatedAt"]) > 64 or
            not value["generatedAt"].endswith("Z")):
        raise ValueError("Invalid warmup timestamp")
    datetime.fromisoformat(value["generatedAt"].replace("Z", "+00:00"))
    rows = value["routes"]
    if not isinstance(rows, list) or len(rows) > 12:
        raise ValueError("Invalid warmup route count")
    paths, identities, previous = set(), set(), 0
    for row in rows:
        if not isinstance(row, dict) or set(row) != {"path", "language", "purpose", "priority"}:
            raise ValueError("Invalid warmup route")
        purpose, language, priority = row["purpose"], row["language"], row["priority"]
        if (not isinstance(purpose, str) or purpose not in PURPOSE_PRIORITY or language not in ("ar", "en") or
                type(priority) is not int or priority != PURPOSE_PRIORITY[purpose] or priority < previous or
                not canonical_path(row["path"]) or row["path"] in paths or (purpose, language) in identities):
            raise ValueError("Invalid canonical warmup route")
        previous = priority
        paths.add(row["path"])
        identities.add((purpose, language))
    return [row["path"] for row in rows]


class WarmupFailure(Exception):
    def __init__(self, code):
        self.code = code


def read_response(port, path, timeout, limit, keep_body):
    deadline = time.monotonic() + timeout
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=timeout)
    try:
        connection.request("GET", quote(path, safe="/-"), headers={"Accept": "application/json" if keep_body else "text/html"})
        transport = connection.sock
        response = connection.getresponse()
        headers = {"location": response.getheader("Location", "")}
        size, chunks = 0, []
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError()
            transport.settimeout(remaining)
            chunk = response.read1(65536)
            if not chunk:
                break
            size += len(chunk)
            if size > limit:
                raise WarmupFailure("BODY_LIMIT")
            if keep_body:
                chunks.append(chunk)
        return response.status, headers, b"".join(chunks) if keep_body else b""
    finally:
        connection.close()


def warm_public_routes(commit, *, fetch=read_response, clock=time.monotonic):
    if not isinstance(commit, str) or not re.fullmatch(r"[a-f0-9]{40}", commit):
        raise ValueError("Invalid warmup release identity")
    result = {"version": 1, "commit": commit, "status": "degraded", "succeeded": 0, "failed": []}
    deadline = clock() + 90
    try:
        status, _, body = fetch(4100, "/api/v1/internal/public-warmup-manifest", 15, 65536, True)
        if status != 200:
            result["errorCode"] = "MANIFEST_UNAVAILABLE"
            return result
        if len(body) > 65536:
            raise ValueError("Manifest too large")
        paths = validate_manifest(json.loads(body))
    except Exception:
        result["errorCode"] = "MANIFEST_INVALID"
        return result
    if not paths:
        result["errorCode"] = "EMPTY_MANIFEST"
        return result

    def warm(path):
        request_deadline, target = min(deadline, clock() + 15), path
        try:
            for _ in range(5):
                remaining = request_deadline - clock()
                if remaining <= 0:
                    raise TimeoutError()
                status, headers, _ = fetch(3100, target, min(15, remaining), 2 * 1024**2, False)
                if status == 200:
                    return None
                if status in (301, 302, 303, 307, 308):
                    destination = urlsplit(urljoin("http://127.0.0.1:3100" + target, headers.get("location", "")))
                    decoded_path = unquote(destination.path, errors="strict")
                    if (destination.scheme != "http" or destination.netloc != "127.0.0.1:3100" or
                            destination.query or destination.fragment or not canonical_path(decoded_path)):
                        raise WarmupFailure("UNSAFE_REDIRECT")
                    target = decoded_path
                    continue
                return {"path": path, "code": f"HTTP_{status}"}
            raise WarmupFailure("REDIRECT_LIMIT")
        except TimeoutError:
            return {"path": path, "code": "TIMEOUT"}
        except WarmupFailure as error:
            return {"path": path, "code": error.code}
        except Exception:
            return {"path": path, "code": "NETWORK"}

    with ThreadPoolExecutor(max_workers=2) as executor:
        outcomes = list(executor.map(warm, paths))
    result["failed"] = [outcome for outcome in outcomes if outcome is not None]
    result["succeeded"] = len(paths) - len(result["failed"])
    result["status"] = "degraded" if result["failed"] else "warmed"
    return result
