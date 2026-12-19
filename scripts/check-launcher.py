"""Local Chromium check. Serve only this test's assets and stub authentication."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import mimetypes
import os
from threading import Thread
from playwright.sync_api import sync_playwright

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def do_GET(self):
        path = self.path.split("?")[0]
        if self.server.disconnected:
            # A page-level offline flag does not disconnect Chrome's worker target.
            # Break the connection at the origin for both network contexts.
            self.close_connection = True
            return
        if path == "/js/firebase.js":
            body = b"window.auth={currentUser:null}"
        elif path in {"/index.html","/manifest.json","/service-worker.js","/js/language.js","/favicon.ico",
                      "/icons/icon-512.png","/icons/icon-192.png","/css/saas-ui-refresh.css","/css/compact-app-ui.css"}:
            body = Path(path[1:]).read_bytes()
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(path)[0] or "text/plain")
        self.end_headers()
        self.wfile.write(body)

with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as p:
    server.disconnected = False
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}"
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME_BIN"))
    context = browser.new_context()
    context.route("**/*",lambda r: r.continue_() if r.request.url.startswith(url+"/") else r.fulfill(status=200,body=""))
    page = context.new_page()
    errors = []
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto(url + "/index.html?source=pwa")
    page.wait_for_function("navigator.serviceWorker.controller !== null", timeout=8000)
    for width in (360,390,412,768,1366):
        page.set_viewport_size({"width":width,"height":820})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), width
        box = page.locator("#businessTool").bounding_box()
        assert box and box["height"]>=44 and box["x"]+box["width"]<=width
    server.disconnected = True
    response = page.goto(url + "/admin.html?oobCode=dummy")
    assert response.from_service_worker, response.status
    assert response.status == 503 and page.locator("h1").inner_text()=="You are offline"
    assert "dummy" not in page.content()
    server.disconnected = False
    page.get_by_text("Return home").click()
    page.locator("#businessTool").wait_for()
    assert not errors,errors
    browser.close()
    server.shutdown()
print("Launcher and offline recovery passed at five viewport widths.")
