"""Owner terminal only. Defaults to an offline build. Targets one staging Worker."""
import argparse
import datetime
import getpass
import http.client
import json
import os
from pathlib import Path
import re
import runpy
import shutil
import subprocess
import sys
import tempfile
import warnings

ROOT = Path(__file__).resolve().parent
IAM = runpy.run_path(str(ROOT / "iam-setup.py"))
TARGET = "kharchasaathi-email-otp-staging"
WRANGLER = ROOT.parents[1] / "node_modules/.bin/wrangler"


def check(ok):
    if not ok:
        raise ValueError("Precondition failed")


def make_config(folder, account, number, database, *, pilot):
    template = (ROOT / "wrangler.toml").read_text()
    base, example = template.split("# [[federated_credentials]]")
    body = (f'account_id = "{account}"\n' +
            base.replace("REPLACE_WITH_APPROVED_ISOLATED_DATABASE_ID", database)
            .replace('OTP_MODE = "off"', 'OTP_MODE = "pilot"' if pilot else 'OTP_MODE = "off"')
            + "[[federated_credentials]]" + example.replace("\n# ", "\n")
            .replace("PROJECT_NUMBER", number) + "\n[observability]\nenabled = false\n")
    path = folder / "wrangler.toml"
    path.write_text(body)
    IAM["check_worker_config"](path, account, number, database, pilot=pilot)
    (folder / "src").mkdir()
    for name in ["staging.js", "challenges.js", "index.js"]:
        shutil.copyfile(ROOT / "src" / name, folder / "src" / name)


def google_ids():
    gcloud = IAM["gcloud"]
    project = gcloud("projects", "describe", IAM["PROJECT"])
    check(project["projectId"] == IAM["PROJECT"] and project["lifecycleState"] == "ACTIVE")
    providers = gcloud("iam", "workload-identity-pools", "providers", "list", "--location=global",
                       "--workload-identity-pool=" + IAM["POOL"], "--show-deleted")
    check(len(providers) == 1)
    provider = providers[0]
    issuer = re.fullmatch(r"https://oidc\.cloudflare\.com/accounts/([a-f0-9]{32})/federated",
                          provider["oidc"]["issuerUri"])
    subject = re.search(r"assertion.sub == 'worker:([a-f0-9]{32})'", provider["attributeCondition"])
    check(issuer and subject)
    account, worker = issuer[1], subject[1]
    IAM["check_federation"](project, (account, worker))
    return account, worker, str(project["projectNumber"])


def reader(account, token):
    check(re.fullmatch("[a-f0-9]{32}", account))

    def get(path):
        conn = http.client.HTTPSConnection("api.cloudflare.com", timeout=20)
        try:
            conn.request("GET", "/client/v4/accounts/" + account + "/workers/" + path,
                         headers={"Authorization": "Bearer " + token})
            response = conn.getresponse()
            check(response.status == 200)
            document = json.load(response)
            check(document["success"] is True)
            return document["result"]
        finally:
            conn.close()
    return get


def review(get, worker, database, *, deployed=False):
    item = get("workers/" + TARGET)
    check(item["name"] == TARGET and item["id"] == worker)
    check(item["subdomain"]["enabled"] is False and item["subdomain"]["previews_enabled"] is False)
    script = "scripts/" + TARGET + "/"
    settings = get(script + "settings")
    for source in [item, settings]:
        obs = source.get("observability") or {}
        check(not source.get("tail_consumers") and not source.get("logpush"))
        check(not obs.get("enabled") and not any((obs.get(key) or {}).get("enabled")
                                                 for key in ("logs", "traces", "issues")))
    schedules = get(script + "schedules")
    check(schedules == [] or (isinstance(schedules, dict) and schedules.get("schedules") == []))
    versions = get(script + "deployments")["deployments"][0]["versions"]
    check(len(versions) == 1 and versions[0]["percentage"] == 100)
    version = versions[0]["version_id"]
    check(deployed or version.startswith("3f6ac0b0-"))
    bindings = {b["name"]: b for b in settings["bindings"]}
    expected = {"DB": "d1", "TEST_RECIPIENT": "secret_text", "OTP_HASH_SECRET": "secret_text",
                "BREVO_API_KEY": "secret_text", "EMAIL_FROM": "plain_text"}
    if deployed:
        expected.update(OTP_MODE="plain_text", FIREBASE_PROJECT_ID="plain_text",
                        FIREBASE_WEB_API_KEY="secret_text", OTP_GOOGLE_PILOT="federated_credential")
    check(len(bindings) == len(settings["bindings"]))
    check({name: b["type"] for name, b in bindings.items()} == expected)
    db = bindings["DB"]
    check(db.get("database_id", db.get("id")) == database)
    check(bindings["EMAIL_FROM"]["text"] == "no-reply@kharchasaathi.in")
    if deployed:
        check(bindings["OTP_MODE"]["text"] == "pilot")
        check(bindings["FIREBASE_PROJECT_ID"]["text"] == IAM["PROJECT"])
        check(bindings["OTP_GOOGLE_PILOT"]["provider"] == "gcp")
    return version


def run_shell(folder, args, *, account="", token="", interactive=False):
    # Never inherit deploy, proxy, debug, build, account or environment overrides.
    env = {"PATH": os.environ["PATH"], "HOME": str(folder), "CI": "true",
           "WRANGLER_SEND_METRICS": "false", "WRANGLER_LOG": "none",
           "WRANGLER_LOG_PATH": str(folder / "wrangler.log"), "CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV": "false"}
    if token:
        env.update(CLOUDFLARE_ACCOUNT_ID=account, CLOUDFLARE_API_TOKEN=token)
    result = subprocess.run(args, cwd=folder, env=env, timeout=350 if interactive else 100,
                            stdin=None if interactive else subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                            stderr=None if interactive else subprocess.DEVNULL)
    check(result.returncode == 0)


def build(folder):
    run_shell(folder, [WRANGLER, "deploy", "--dry-run", "--strict", "--outdir", "build"])
    check(any((folder / "build").glob("*.js")))
    print("Wrangler dry run passed for private staging.")


def main(action):
    os.umask(0o077)
    check(WRANGLER.is_file())
    with tempfile.TemporaryDirectory(prefix="ks-otp-") as tmp:
        folder = Path(tmp)
        if action == "offline":
            make_config(folder, "a"*32, "123456789012", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", pilot=True)
            build(folder)
            return
        check(action in ("check", "pilot") and sys.stdin.isatty() and sys.stderr.isatty())
        warnings.simplefilter("error", getpass.GetPassWarning)
        print("Checking existing Google trust. No role, key or service will be created.")
        account, worker, number = google_ids()
        database = getpass.getpass("D1 ID copied independently from ks-email-otp-isolated (hidden): ").strip()
        make_config(folder, account, number, database, pilot=True)
        build(folder)
        print("Use only a temporary Editor token restricted to", TARGET)
        token = getpass.getpass("Cloudflare token (hidden): ").strip()
        check(token and not any(x.isspace() for x in token))
        get = reader(account, token)
        current = review(get, worker, database)
        credentials = {"account": account, "token": token}
        client = ["node", ROOT / "pilot-shell.mjs"]
        run_shell(folder, client + ["closed"], **credentials)
        print("KS_CLOSED_STAGING_READY")
        if action == "check":
            return
        # The current pilot key has a known end date. Never automatically renew.
        check(datetime.datetime.now(datetime.timezone.utc).date() < datetime.date(2027, 1, 5))
        print("Confirm no domains, routes or triggers and the original D1 markers.")
        print("This deploys only the private pilot with its Google binding. No live route.")
        if input("Type PILOT to deploy or press Enter to stop: ") != "PILOT":
            return
        config = (ROOT.parents[1] / "js/firebase.js").read_text()
        check('projectId:"kharchasaathi-main"' in config)
        keys = re.findall(r'apiKey:\s*"([A-Za-z0-9_-]{30,60})"', config)
        check(len(keys) == 1)
        web = folder / "public-web-config.json"
        web.write_text(json.dumps({"FIREBASE_WEB_API_KEY": keys[0]}))
        check(review(get, worker, database) == current)
        print("Starting private deployment. If interrupted, inspect the active version before retrying.",flush=True)
        run_shell(folder, [WRANGLER, "deploy", "--strict", "--secrets-file", web], **credentials)
        check(review(get, worker, database, deployed=True) != current)
        run_shell(folder, client + ["ready"], **credentials)
        print("KS_PRIVATE_BINDING_READY. Exchange still needs the approved account test.",flush=True)
        run_shell(folder, client + ["verify"], interactive=True, **credentials)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["offline", "check", "pilot"], nargs="?", default="offline")
    action = parser.parse_args().action
    try:
        main(action)
    except (Exception, KeyboardInterrupt):
        raise SystemExit("Stopped. Review the last status privately. No automatic retry.") from None
    finally:
        if action != "offline":
            print("Revoke any temporary token. Never share it, private logs or test credentials.")
