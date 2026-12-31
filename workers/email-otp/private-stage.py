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
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
import warnings

ROOT = Path(__file__).resolve().parent
IAM = runpy.run_path(str(ROOT / "iam-setup.py"))
TARGET = "kharchasaathi-email-otp-staging"
WRANGLER = ROOT.parents[1] / "node_modules/.bin/wrangler"


def check(ok):
    if not ok:
        raise ValueError("Precondition failed")


def hidden_value(kind):
    # A phone can reconnect to Bash instead of the old terminal. Pressing
    # Enter with no text must be safe in either place. Never echo a bad paste.
    label, shape = {
        "D1": ("D1 ID copied independently from ks-email-otp-isolated",
               r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}"),
        "TOKEN": ("Cloudflare token", r"cfat_[A-Za-z0-9_-]{40,80}"),
    }[kind]
    check(sys.stdin.isatty() and sys.stderr.isatty())
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        print("After changing tabs press Enter with no text. Wait for KS_" + kind +
              "_READY again. Never paste at a $ prompt. Ctrl+C stops.", flush=True)
        while True:
            value = getpass.getpass("KS_" + kind + "_READY | " + label + " (hidden): ").strip()
            if not value:
                continue
            if re.fullmatch(shape, value):
                return value
            print("KS_" + kind + "_INVALID_FORMAT. Nothing sent. Copy only the requested value.", flush=True)


def make_config(folder, account, number, database, *, pilot, until=None):
    template = (ROOT / "wrangler.toml").read_text()
    base, example = template.split("# [[federated_credentials]]")
    body = (f'account_id = "{account}"\n' +
            base.replace("REPLACE_WITH_APPROVED_ISOLATED_DATABASE_ID", database)
            .replace('OTP_MODE = "off"', 'OTP_MODE = "pilot"' if pilot else 'OTP_MODE = "off"')
            + "[[federated_credentials]]" + example.replace("\n# ", "\n")
            .replace("PROJECT_NUMBER", number) + "\n[observability]\nenabled = false\n")
    if until is not None:
        body = body.replace("[vars]\n", '[vars]\nOTP_PILOT_UNTIL = "' + until + '"\n')
    path = folder / "wrangler.toml"
    path.write_text(body)
    IAM["check_worker_config"](path, account, number, database, pilot=pilot, until=until)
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


def check_google(binding, number):
    check(re.fullmatch(r"[1-9][0-9]{5,19}", number))
    provider = (f"projects/{number}/locations/global/workloadIdentityPools/"
                f"{IAM['POOL']}/providers/{IAM['PROVIDER']}")
    # The API can include the effective default audience in its response.
    expected = {"type": "federated_credential", "name": "OTP_GOOGLE_PILOT", "provider": "gcp",
                "service_account": IAM["EMAIL"], "workload_identity_provider": provider,
                "scopes": ["https://www.googleapis.com/auth/identitytoolkit"]}
    check(binding == expected or binding == dict(expected, audience="https://iam.googleapis.com/" + provider))


def review(get, worker, database, *, deployment=None, enroll=False):
    check(not enroll or deployment is not None)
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
    check(re.fullmatch(r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}", version))
    check((deployment is None) == version.startswith("3f6ac0b0-"))
    bindings = {b["name"]: b for b in settings["bindings"]}
    expected = {"DB": "d1", "TEST_RECIPIENT": "secret_text", "OTP_HASH_SECRET": "secret_text",
                "BREVO_API_KEY": "secret_text", "EMAIL_FROM": "plain_text"}
    if deployment is not None:
        expected.update(OTP_MODE="plain_text", FIREBASE_PROJECT_ID="plain_text",
                        FIREBASE_WEB_API_KEY="secret_text", OTP_GOOGLE_PILOT="federated_credential",
                        OTP_PILOT_UNTIL="plain_text")
        if enroll:
            expected["OTP_PILOT_ENROLL_KEY"]="secret_text"
    check(len(bindings) == len(settings["bindings"]))
    check({name: b["type"] for name, b in bindings.items()} == expected)
    db = bindings["DB"]
    check(db.get("database_id", db.get("id")) == database)
    check(bindings["EMAIL_FROM"]["text"] == "no-reply@kharchasaathi.in")
    if deployment is not None:
        number, until = deployment
        check(bindings["OTP_PILOT_UNTIL"]["text"] == until)
        check(bindings["OTP_MODE"]["text"] == "pilot")
        check(bindings["FIREBASE_PROJECT_ID"]["text"] == IAM["PROJECT"])
        check_google(bindings["OTP_GOOGLE_PILOT"], number)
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


def temporary_pilot(folder, target, credentials, current, deployment, web, *, resume, enroll=False):
    # The operator authorizes this pair of changes together. Do not revert an
    # intervening deployment, a split rollout or an unrecognized configuration.
    client = ["node", ROOT / "pilot-shell.mjs"]
    check(not (enroll and resume))
    check(int(deployment[1]) - int(time.time()*1000) in range(420000, 900001))
    check(review(*target) == current)
    print("KS_DEPLOYING_PRIVATE_PILOT", flush=True)
    try:
        run_shell(folder, [WRANGLER, "deploy", "--strict", "--secrets-file", web], **credentials)
        active = review(*target, deployment=deployment, enroll=enroll)
    except (Exception, KeyboardInterrupt):
        print("KS_DEPLOYMENT_REVIEW_REQUIRED", flush=True)
        raise
    try:
        run_shell(folder, client + ["ready"], **credentials)
        print("KS_PRIVATE_BINDING_READY. Exchange requires the approved test account.", flush=True)
        operation = "enroll" if enroll else ("resume" if resume else "verify")
        check(review(*target, deployment=deployment, enroll=enroll) == active)
        run_shell(folder, client + [operation], interactive=True, **credentials)
    finally:
        try:
            check(review(*target, deployment=deployment, enroll=enroll) == active)
            run_shell(folder, [WRANGLER, "rollback", current, "--name", TARGET,
                               "--message", "Close the temporary private email test"], **credentials)
            check(review(*target) == current)
            run_shell(folder, client + ["closed"], **credentials)
            print("KS_CLOSED_STAGING_RESTORED", flush=True)
        except (Exception, KeyboardInterrupt):
            print("KS_RESTORE_REVIEW_REQUIRED", flush=True)
            raise


def main(action):
    os.umask(0o077)
    check(WRANGLER.is_file())
    with tempfile.TemporaryDirectory(prefix="ks-otp-") as tmp:
        folder = Path(tmp)
        if action == "offline":
            make_config(folder, "a"*32, "123456789012", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                        pilot=True, until="1700000000000")
            build(folder)
            return
        check(action in ("check", "pilot", "enroll", "resume") and sys.stdin.isatty() and sys.stderr.isatty())
        warnings.simplefilter("error", getpass.GetPassWarning)
        print("Checking existing Google trust. No role, key or service will be created.")
        account, worker, number = google_ids()
        database = hidden_value("D1")
        # Keep the preflight non-deployable. Waiting for the owner to switch
        # tabs must not use up the private Worker's 15-minute lifetime.
        preflight = folder / "preflight"
        preflight.mkdir()
        make_config(preflight, account, number, database, pilot=True, until="1700000000000")
        build(preflight)
        print("Use only a temporary Editor token restricted to", TARGET)
        token = hidden_value("TOKEN")
        get = reader(account, token)
        current = review(get, worker, database)
        credentials = {"account": account, "token": token}
        client = ["node", ROOT / "pilot-shell.mjs"]
        run_shell(preflight, client + ["closed"], **credentials)
        print("KS_CLOSED_STAGING_READY")
        if action == "check":
            return
        # The current pilot key has a known end date. Never automatically renew.
        check(datetime.datetime.now(datetime.timezone.utc).date() < datetime.date(2027, 1, 5))
        print("Confirm no domains, routes or triggers and the original D1 markers.")
        print("Temporarily deploy private staging and its Google binding, then restore the closed version.")
        print("The private window begins at PILOT and lasts at most 15 minutes. No public route or schedule.")
        if action == "resume":
            print("Recovery only. No new email will be sent.")
        if action == "enroll":
            print("First use only. CREATE adds one Firebase Auth user. No profile, trial or shop.")
            print("The account survives closing the test. SEND is a separate confirmation.")
        if getpass.getpass("Type PILOT (hidden) to deploy or press Enter to stop: ") != "PILOT":
            return
        check(datetime.datetime.now(datetime.timezone.utc).date() < datetime.date(2027, 1, 5))
        until = str(int(time.time()*1000) + 900000)
        make_config(folder, account, number, database, pilot=True, until=until)
        build(folder)
        config = (ROOT.parents[1] / "js/firebase.js").read_text()
        check('projectId:"kharchasaathi-main"' in config)
        keys = re.findall(r'apiKey:\s*"([A-Za-z0-9_-]{30,60})"', config)
        check(len(keys) == 1)
        web = folder / "pilot-secrets.json"
        settings = {"FIREBASE_WEB_API_KEY": keys[0]}
        if action == "enroll":
            # Temporary proof key. No password, email address or code is written here.
            settings["OTP_PILOT_ENROLL_KEY"] = secrets.token_hex(32)
        web.write_text(json.dumps(settings))
        temporary_pilot(folder, (get, worker, database), credentials, current,
                        (number, until), web, resume=action == "resume", enroll=action == "enroll")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["offline", "check", "pilot", "enroll", "resume"], nargs="?", default="offline")
    action = parser.parse_args().action
    try:
        main(action)
    except (Exception, KeyboardInterrupt):
        raise SystemExit("Stopped. Review the last status privately. No automatic retry.") from None
    finally:
        if action != "offline":
            print("KS_INPUT_CLOSED. Do not paste credentials at a shell prompt.")
            print("Revoke any temporary token. Never share it, private logs or test credentials.")
