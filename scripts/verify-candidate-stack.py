"""Build a disposable code-only integration fixture. Does not merge or deploy refs."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile

STACK_BASE="b10454295588a47c586f48b13372015a8aff6fcc"
# Keep the original eight-branch simulation reproducible. Import the
# production currency module separately to check the account contract.
MAIN="eba9b7f2284316efd7f2a31b3533806bf16a2afe"
CURRENCY_MAIN="6c4c5b422ffa3cac1d7d71d4192871e8b763b3d6"
REFS=json.loads(r'''{
  "103": [
    "383fcab01f505deed73da2932890c576e98e90e0",
    [
      "js/email-otp-config.js",
      "js/firebase.js",
      "scripts/validate-otp-signup.mjs",
      "signup.html",
      "workers/email-otp/package.json",
      "workers/email-otp/schema.sql",
      "workers/email-otp/src/index.js",
      "workers/email-otp/test/database.test.mjs",
      "workers/email-otp/test/signup.test.mjs",
      "workers/email-otp/test/worker.test.mjs",
      "workers/email-otp/wrangler.toml"
    ]
  ],
  "124": [
    "0505e00ce70131b87cc61ed7f23dc4d7648f9a04",
    [
      "admin.html",
      "js/firestore-listeners.js",
      "tests/session-safety.test.mjs",
      "tests/auth-pages.test.mjs",
      "js/login-utils.js",
      "reset-password.html",
      "tools/daily-ledger.html",
      "cloudflare/admin-auth/src/index.js",
      "cloudflare/admin-auth/test/index.test.js",
      "cloudflare/admin-auth/test/routes.test.js",
      "cloudflare/admin-auth/wrangler.toml",
      "firestore.rules",
      "functions/admin-authorization.js",
      "functions/index.js",
      "functions/test/admin-authorization.test.js",
      "js/business-setup.js",
      "js/credit-book.js",
      "js/firebase.js",
      "js/sales.js",
      "js/service.js",
      "js/stock.js",
      "js/wanting.js",
      "login.html",
      "package.json",
      "scripts/check-history-findings.py",
      "scripts/validate-admin-auth.mjs",
      "scripts/validate-business-modules.mjs",
      "scripts/validate-otp-signup.mjs",
      "tests/firestore.rules.test.mjs",
      "tools/business-dashboard.html"
    ]
  ],
  "125": [
    "74070087f849fe8e2812bc890d0babebb31e6787",
    [
      "js/credit-payment-accounting.js",
      "js/daily-ledger-accounting.js",
      "js/sales.js",
      "js/stock.js",
      "tests/financial-integrity.test.mjs"
    ]
  ],
  "126": [
    "a0e3e81d520c912a9f15bf85f41141b3640224c3",
    [
      "index.html",
      "css/saas-ui-refresh.css",
      "js/credit-book.js",
      "js/sales.js",
      "js/stock.js",
      "scripts/android-links.mjs",
      "scripts/check-launcher.py",
      "service-worker.js",
      "tests/pwa.test.mjs",
      "tools/business-dashboard.html"
    ]
  ],
  "127": [
    "7c1d9dfbd1340dd513dc889cdefd2eec701e47f0",
    [
      "js/account-export.mjs",
      "js/account-page.mjs",
      "js/firebase.js",
      "scripts/check-account-page.py",
      "subscribe.html",
      "tests/account-export.test.mjs",
      "tools/business-dashboard.html"
    ]
  ],
  "128": [
    "bcc37a6c687858069de4dcce8d706802083804ed",
    [
      "functions/index.js",
      "js/firebase.js",
      "scripts/entitlement-inventory.mjs",
      "scripts/reconcile-account-counts.mjs",
      "tests/session-safety.test.mjs",
      "tests/customer-proof.test.mjs",
      "cloudflare/admin-auth/src/index.js",
      "cloudflare/admin-auth/src/write-lease.js",
      "cloudflare/admin-auth/test/routes.test.js",
      "cloudflare/admin-auth/wrangler.toml",
      "firestore.rules",
      "tests/firestore.rules.test.mjs",
      "tools/business-dashboard.html"
    ]
  ],
  "129": [
    "dad5f187478df78632456c4fcde10b4f307e5a30",
    [
      "js/tax-preview-ui.mjs",
      "js/tax-preview.mjs",
      "tests/tax-preview.test.mjs",
      "tools/business-dashboard.html"
    ]
  ],
  "130": [
    "d0b4ba1f0324fcc02bab30e9a71b65948fab4c72",
    [
      "cloudflare/admin-auth/src/index.js",
      "cloudflare/private-files/src/worker.mjs",
      "cloudflare/private-files/test/owner-files.test.mjs",
      "cloudflare/private-files/test/legacy.test.mjs",
      "functions/index.js",
      "functions/storage-identity.js",
      "functions/test/storage-identity.test.js",
      "js/object-storage.js",
      "js/private-files.mjs"
    ]
  ]
}''')

def git(*args):
    return subprocess.check_output(["git",*args])

def read(revision,path):
    return git("show",revision+":"+path)

def combine(old,base,new):
    if old==base or old==new:
        return new
    if new==base:
        return old
    with tempfile.TemporaryDirectory() as scratch:
        names=[Path(scratch)/n for n in ("combined","ancestor","incoming")]
        for f,value in zip(names,(old,base,new)):
            f.write_bytes(value)
        result=subprocess.run(["git","merge-file","-p",*names],capture_output=True)
        if result.returncode:
            raise ValueError("Unresolved integration conflict")
        return result.stdout

def signup(current,incoming):
    # Use the #103 signup transport through the last token refresh. Keep
    # #128's guarded profile transaction and sign-out on any claim/write error.
    start=b"window.fsSignUp = "
    refresh=b"      await user.reload();"
    end=b"window.fsSendPasswordReset ="
    def section(src):
        assert src.count(start)==src.count(end)==1
        return src[src.index(start):src.index(end)]
    transport=section(incoming)
    secured=section(current)
    assert transport.count(refresh)==secured.count(refresh)==1
    block=transport[:transport.index(refresh)]+secured[secured.index(refresh):]
    assert b"claimProof" in block and b"user.delete(" not in block
    assert block.count(b"await ensureUserDoc(user);")==1
    assert b"if(auth.currentUser === user) await auth.signOut();" in block
    return current.replace(secured,block)

def build(target):
    target.mkdir(parents=True,exist_ok=False)
    def paths(revision):
        return set(git("ls-tree","-r","--name-only",revision).decode().splitlines())
    original=paths(MAIN)
    for name in original:
        if name.startswith((".github/","docs/")):
            continue
        out=target/name
        out.parent.mkdir(parents=True,exist_ok=True)
        out.write_bytes(read(MAIN,name))
    for number in ["124","128","130","125","126","127","129","103"]:
        revision,names=REFS[number]
        parent={"128":REFS["124"][0],"130":STACK_BASE}.get(number,MAIN)
        existing=paths(parent)
        print("Integrating",number,revision,flush=True)
        for name in names:
            incoming=read(revision,name)
            dest=target/name
            dest.parent.mkdir(parents=True,exist_ok=True)
            old=dest.read_bytes() if dest.exists() else b""
            if number=="103" and name=="js/firebase.js":
                value=signup(old,incoming)
            elif number=="103" and name=="scripts/validate-otp-signup.mjs":
                # This validator checks Worker routes and both #124 helper guards.
                assert b"Boolean" in incoming and b"ensureUserDoc" in incoming
                value=incoming
            else:
                try:
                    value=combine(old,read(parent,name) if name in existing else b"",incoming)
                except ValueError as err:
                    raise ValueError("Conflict in "+name+" from #"+number) from err
            dest.write_bytes(value)
    print("Checking shop currency from",CURRENCY_MAIN,flush=True)
    (target/"scripts/current-shop-currency.js").write_bytes(read(CURRENCY_MAIN,"js/currency.js"))

if __name__=="__main__":
    build(Path(sys.argv[1]))
