"""Exercise real account DOM and modules with isolated, server-only SDK doubles."""
from pathlib import Path
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

sdk = """
const user={uid:"one",reload:async()=>{},getIdTokenResult:async()=>({claims:{email_verified:true}})};
const auth={currentUser:user,onAuthStateChanged(fn){window.changed=fn;fn(user)}};
const root={
  get:async opts=>({metadata:{},data:()=>({plan:"free_trial",trialEndsAt:10})}),
  collection(name){return {orderBy(){return this},limit(){return this},async get(opts){
    if (opts.source!=="server") throw Error();
    return {metadata:{},docs:name==="data"?[{id:"sales",data:()=>({value:[{amount:9.99}]})}]:[]};
  }}}
};
function firestore(){return {collection:()=>({doc:uid=>{if(uid!==auth.currentUser.uid)throw Error();return root;}})}}
firestore.FieldPath={documentId:()=>"__name__"};
firestore.Timestamp=class {};
window.firebase={apps:[{}],auth:()=>auth,firestore};
"""
def serve(route):
    u=urlsplit(route.request.url)
    if u.hostname=="app.test" and u.path in {"/subscribe.html","/js/firebase.js","/js/account-page.mjs","/js/account-export.mjs"}:
        return route.fulfill(body=Path(u.path[1:]).read_bytes(),content_type="text/html" if u.path.endswith(".html") else "text/javascript")
    if u.hostname=="www.gstatic.com":
        return route.fulfill(body=sdk if u.path.endswith("/firebase-app-compat.js") else "",content_type="text/javascript")
    return route.abort()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROME_BIN"))
    page=browser.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.route("**/*",serve)
    page.goto("https://app.test/subscribe.html")
    expect(page.locator("#plan")).to_contain_text("Trial ended")
    for width in (360,390,412,768,1366):
        page.set_viewport_size({"width":width,"height":800})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
    with page.expect_download() as download:
        page.locator("#save").click()
    path=download.value.path()
    assert b"9.99" in path.read_bytes()
    page.locator("#copy").set_input_files(path)
    expect(page.locator("#result")).to_contain_text("File check passed")
    page.evaluate("auth.currentUser={...user,uid:'two'};window.changed(auth.currentUser)")
    expect(page.locator("#result")).to_have_text("")
    expect(page.locator("#copy")).to_be_enabled()
    page.locator("#copy").set_input_files(path)
    expect(page.locator("#result")).to_contain_text("Unable to finish")
    assert not errors,errors
    browser.close()
print("Account page widths, download, recovery preview and UID change passed")
