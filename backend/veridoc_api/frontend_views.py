"""Serve built React frontend (`../dist`) directly from Django or dev_server when present."""
import mimetypes
from pathlib import Path

SETUP_HTML = """<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>VeriDoc Lab Backend Ready</title>
<style>body{font-family:system-ui,sans-serif;max-width:700px;margin:48px auto;padding:0 20px;line-height:1.6;color:#1b2430}
code,pre{background:#f1f5f9;padding:2px 6px;border-radius:6px}pre{padding:14px;overflow:auto}</style></head>
<body>
  <h1>VeriDoc Lab Backend API is Running</h1>
  <p>The React frontend bundle (<code>dist/index.html</code>) has not been built yet. Build it once in the repository root and refresh this page:</p>
  <pre>npm install &amp;&amp; npm run build</pre>
  <p>Or run the Vite dev server separately with <code>npm run dev</code>.</p>
  <ul>
    <li>Health Check: <a href="/api/v1/health/">/api/v1/health/</a></li>
    <li>ML Model Status: <a href="/api/v1/verify/model-info/">/api/v1/verify/model-info/</a></li>
    <li>Compliance Rules: <a href="/api/v1/compliance/rules/">/api/v1/compliance/rules/</a></li>
  </ul>
</body>
</html>"""

EXTRA_MIMES = {
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".json": "application/json",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def render_injected_index(index_path: Path, api_base: str = "/api/v1") -> str:
    html = index_path.read_text("utf-8")
    meta = f'<meta name="veridoc-api-base" content="{api_base}" />'
    if 'name="veridoc-api-base"' not in html and "</head>" in html:
        html = html.replace("</head>", f"  {meta}\n  </head>", 1)
    return html


def resolve_safe_asset(root: Path, rel_path: str) -> Path | None:
    clean = rel_path.lstrip("/")
    if not clean:
        return None
    root_resolved = root.resolve()
    candidate = (root_resolved / clean).resolve()
    if candidate == root_resolved or not candidate.is_relative_to(root_resolved):
        return None
    if candidate.is_file():
        return candidate
    return None


def serve_frontend(request, asset_path: str = ""):
    from django.conf import settings
    from django.http import FileResponse, Http404, HttpResponse

    clean = (asset_path or "").lstrip("/")
    if clean.startswith(("api/", "admin/", "media/")):
        raise Http404("Endpoint not found")

    dist_dir = Path(getattr(settings, "FRONTEND_DIST_DIR", settings.BASE_DIR.parent / "dist"))
    samples_dir = Path(getattr(settings, "FRONTEND_SAMPLES_DIR", settings.BASE_DIR.parent / "public" / "samples"))

    # 1. Built dist/ assets & root files
    if clean:
        asset = resolve_safe_asset(dist_dir, clean)
        if not asset and clean.startswith("samples/"):
            asset = resolve_safe_asset(samples_dir, clean[len("samples/"):])
        if asset:
            ctype = EXTRA_MIMES.get(asset.suffix.lower()) or mimetypes.guess_type(str(asset))[0] or "application/octet-stream"
            return FileResponse(asset.open("rb"), content_type=ctype)

    # 2. SPA entry HTML with auto-backend meta tag
    index_file = dist_dir / "index.html"
    if index_file.is_file():
        return HttpResponse(render_injected_index(index_file, "/api/v1"), content_type="text/html; charset=utf-8")

    return HttpResponse(SETUP_HTML, content_type="text/html; charset=utf-8")
