"""Offline browser exercises for the assembled candidate, with synthetic identities."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

sdk = """
window.ksTestAuth={currentUser:null,onAuthStateChanged(){},async sendPasswordResetEmail(){
  throw Object.assign(Error("hidden identity"),{code:"auth/user-not-found"});
},async signInWithEmailAndPassword(){throw Error("hidden identity");}};
window.firebase={apps:[{}],auth:()=>window.ksTestAuth,firestore:()=>({}),
  app:()=>({functions:()=>({httpsCallable:()=>()=>{throw Error("unexpected dispatch")}})})};
"""
widths=(360,390,412,768,1366)
pages=["login.html","reset-password.html","signup.html","admin.html"]
dash=Path("tools/business-dashboard.html").read_text()
panel=dash[dash.index('<details id="ksTaxPreview"'):dash.index('<div id="gstConfigFields"')]
style=dash[dash.index("#ksTaxPreview{"):].split("</style>")[0]

def serve(route):
    url=urlsplit(route.request.url)
    name=url.path.lstrip("/")
    if url.hostname=="www.gstatic.com":
        return route.fulfill(body=sdk if name.endswith("firebase-app-compat.js") else "",content_type="text/javascript")
    if url.hostname=="app.test" and name=="panel.html":
        return route.fulfill(body='<meta charset="utf-8"><style>'+style+"</style>"+panel,content_type="text/html")
    if url.hostname=="app.test" and (name in pages or name.startswith(("js/","css/"))) and ".." not in name:
        mime="text/javascript" if name.endswith((".js",".mjs")) else "text/css" if name.endswith(".css") else "text/html"
        return route.fulfill(body=Path(name).read_bytes(),content_type=mime)
    return route.abort()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROME_BIN"))
    page=browser.new_page()
    page.set_default_timeout(5000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.route("**/*",serve)
    for name in [*pages,"panel.html"]:
        page.goto("https://app.test/"+name)
        if name=="panel.html":
            page.locator("summary").click()
            page.locator("#previewCurrency").select_option("JPY")
            expect(page.locator("#previewPrecision")).to_contain_text("0 decimal places")
            page.locator("#previewPrice").fill("1.5")
            expect(page.locator("#previewResult")).to_contain_text("Too many decimal places")
            page.locator("#previewPrice").fill("118")
            page.locator("#previewName").fill("<b>local</b>")
            expect(page.locator("#previewResult")).to_contain_text("<b>local</b>")
            assert page.locator("#previewResult b").count()==0
        for width in widths:
            page.set_viewport_size({"width":width,"height":800})
            extent=page.evaluate("document.documentElement.scrollWidth")
            assert extent<=width,(name,width,extent)
        if name=="signup.html":
            expect(page.locator("#signupBtn")).to_be_disabled()
            expect(page.locator("#phonePanel")).to_be_hidden()
        if name=="login.html":
            page.fill("#email","test@example.test")
            page.fill("#password","test input")
            page.click('button[type="submit"]')
            expect(page.locator("#msg")).to_contain_text("Sign-in failed")
        if name=="reset-password.html":
            page.fill("#email","test@example.test")
            page.click("#resetBtn")
            expect(page.locator("#msg")).to_contain_text("If this address has an account")
        if name=="admin.html":
            page.click("#showLoginBtn")
            page.fill("#loginEmail","test@example.test")
            page.click("#forgotLink")
            expect(page.locator("#msg")).to_contain_text("If this address has an account")
        assert not errors,(name,errors)
    browser.close()
print("Four auth pages and one isolated stock tax panel passed at five widths")
