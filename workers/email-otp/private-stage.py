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


class PilotStop(ValueError):
    """Only local reason codes may be passed here. Never include provider text."""


def check(ok, reason="PRECONDITION"):
    if not ok:
        raise PilotStop(reason)


def stop_code(error):
    if isinstance(error, KeyboardInterrupt):
        return "CANCELLED"
    if isinstance(error, (EOFError, getpass.GetPassWarning)):
        return "TERMINAL"
    if isinstance(error, PilotStop):
        return error.args[0]
    return "UNEXPECTED"


# Keep the authenticated reader restricted to the one reviewed Worker.
READS = {"workers/" + TARGET: "WORKER", "scripts/" + TARGET + "/settings": "SETTINGS",
         "scripts/" + TARGET + "/schedules": "SCHEDULES", "scripts/" + TARGET + "/deployments": "DEPLOYMENTS"}
CLIENT_FAILURES = {21: "CLIENT_CONFIG", 22: "REMOTE_SESSION", 23: "SERVICE_BINDING",
                   24: "SERVICE_FETCH", 25: "CLOSED_RESPONSE", 26: "PILOT_RESPONSE",
                   27: "ACCOUNT_CHECK", 28: "SESSION_CLOSE", 29: "REMOTE_AUTH",
                   30: "ACCESS_REQUIRED", 31: "ACCESS_TOOL", 32: "ACCESS_LOGIN",
                   33: "LOCAL_RUNTIME", 34: "REMOTE_PREVIEW", 35: "REMOTE_NETWORK",
                   36: "REMOTE_SUBDOMAIN", 37: "REMOTE_API", 38: "REMOTE_UPLOAD"}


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


def choose_google_account():
    # Only after an explicit missing-account response. Never sign in, pick a
    # default, or print the account list or a provider message on the phone.
    try:
        accounts = IAM["gcloud"]("auth", "list")
    except (subprocess.CalledProcessError, json.JSONDecodeError):
        raise PilotStop("GOOGLE_ACCOUNT_LIST") from None
    if not accounts:
        print("Authorize Cloud Shell in the Google Cloud console, then retry from this checkout.")
        raise PilotStop("GOOGLE_AUTHORIZE")
    check(isinstance(accounts, list) and all(isinstance(a, dict) for a in accounts), "GOOGLE_ACCOUNT_LIST")
    emails = {a.get("account") for a in accounts if isinstance(a.get("account"), str)}
    check(emails and sys.stdin.isatty() and sys.stderr.isatty(), "GOOGLE_ACCOUNT_LIST")
    print("No active Google account. Use an email already signed in to gcloud for this run only.")
    print("Never enter a password, API token or verification code here. Empty input stops.", flush=True)
    selected = getpass.getpass("KS_GOOGLE_ACCOUNT | Google account email (hidden): ").strip()
    check(selected in emails and re.fullmatch(r"[^@\s]+@[^@\s]+", selected), "GOOGLE_ACCOUNT")
    return selected


def google_session():
    # An ordinary read may open Cloud Shell's native authorization dialog.
    # Retry only this first project read after an explicit account choice.
    try:
        return google_ids()
    except subprocess.CalledProcessError as exc:
        if (not isinstance(exc.cmd, list) or exc.cmd[:4] != ["gcloud", "projects", "describe", IAM["PROJECT"]]
                or "do not currently have an active account selected" not in (exc.stderr or "")):
            raise PilotStop("GOOGLE_READ") from None
    selected = choose_google_account()
    key = "CLOUDSDK_CORE_ACCOUNT"
    original = os.environ.get(key)
    try:
        os.environ[key] = selected
        return google_ids()
    except subprocess.CalledProcessError:
        raise PilotStop("GOOGLE_READ") from None
    finally:
        if original is None:
            os.environ.pop(key, None)
        else:
            os.environ[key] = original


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
        check(path in READS, "WORKER_PATH")
        step = READS[path]
        conn = http.client.HTTPSConnection("api.cloudflare.com", timeout=20)
        try:
            conn.request("GET", "/client/v4/accounts/" + account + "/workers/" + path,
                         headers={"Authorization": "Bearer " + token})
            response = conn.getresponse()
            if response.status != 200:
                status = response.status
                if type(status) is int and 100 <= status <= 599:
                    raise PilotStop(f"{step}_HTTP_{status}")
                raise PilotStop(step + "_RESPONSE")
            document = json.load(response)
            check(isinstance(document, dict) and document.get("success") is True
                  and document.get("result") is not None, step + "_RESPONSE")
            return document["result"]
        except (OSError, http.client.HTTPException):
            raise PilotStop(step + "_CONNECTION") from None
        except (json.JSONDecodeError, UnicodeError):
            raise PilotStop(step + "_RESPONSE") from None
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
    check(binding == expected or binding == dict(expected, audience="https://iam.googleapis.com/" + provider),
          "GOOGLE_BINDING")


def review(get, worker, database, *, deployment=None, enroll=False):
    check(not enroll or deployment is not None)
    item = get("workers/" + TARGET)
    check(isinstance(item, dict) and item.get("name") == TARGET and item.get("id") == worker, "WORKER_ID")
    urls = item.get("subdomain")
    check(isinstance(urls, dict) and urls.get("enabled") is False
          and urls.get("previews_enabled") is False, "PUBLIC_URLS")
    script = "scripts/" + TARGET + "/"
    settings = get(script + "settings")
    check(isinstance(settings, dict), "SETTINGS_RESPONSE")
    for source in [item, settings]:
        obs = source.get("observability") or {}
        check(not source.get("tail_consumers") and not source.get("logpush"), "LOG_EXPORT")
        check(isinstance(obs, dict) and not obs.get("enabled"), "OBSERVABILITY")
        for key in ("logs", "traces", "issues"):
            option = obs.get(key) or {}
            check(isinstance(option, dict) and not option.get("enabled"), "OBSERVABILITY")
    schedules = get(script + "schedules")
    check(schedules == [] or (isinstance(schedules, dict) and schedules.get("schedules") == []), "SCHEDULES")
    result = get(script + "deployments")
    history = result.get("deployments") if isinstance(result, dict) else None
    check(isinstance(history, list) and history and isinstance(history[0], dict), "DEPLOYMENTS_RESPONSE")
    versions = history[0].get("versions")
    check(isinstance(versions, list) and len(versions) == 1 and isinstance(versions[0], dict)
          and versions[0].get("percentage") == 100, "ROLLOUT")
    version = versions[0].get("version_id")
    check(isinstance(version, str) and re.fullmatch(r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}", version)
          and (deployment is None) == version.startswith("3f6ac0b0-"), "VERSION")
    entries = settings.get("bindings")
    check(isinstance(entries, list) and all(isinstance(b, dict) and isinstance(b.get("name"), str)
                                           for b in entries), "BINDINGS")
    bindings = {b["name"]: b for b in entries}
    expected = {"DB": "d1", "TEST_RECIPIENT": "secret_text", "OTP_HASH_SECRET": "secret_text",
                "BREVO_API_KEY": "secret_text", "EMAIL_FROM": "plain_text"}
    if deployment is not None:
        expected.update(OTP_MODE="plain_text", FIREBASE_PROJECT_ID="plain_text",
                        FIREBASE_WEB_API_KEY="secret_text", OTP_GOOGLE_PILOT="federated_credential",
                        OTP_PILOT_UNTIL="plain_text")
        if enroll:
            expected["OTP_PILOT_ENROLL_KEY"]="secret_text"
    check(len(bindings) == len(entries) and {k: b.get("type") for k, b in bindings.items()} == expected,
          "BINDINGS")
    db = bindings["DB"]
    check(db.get("database_id", db.get("id")) == database, "D1_BINDING")
    check(bindings["EMAIL_FROM"].get("text") == "no-reply@kharchasaathi.in", "SENDER")
    if deployment is not None:
        number, until = deployment
        check(bindings["OTP_PILOT_UNTIL"].get("text") == until, "PILOT_DEADLINE")
        check(bindings["OTP_MODE"].get("text") == "pilot", "PILOT_MODE")
        check(bindings["FIREBASE_PROJECT_ID"].get("text") == IAM["PROJECT"], "PROJECT")
        check_google(bindings["OTP_GOOGLE_PILOT"], number)
    return version


def prepare_access(home):
    check(sys.stdin.isatty() and sys.stdout.isatty() and sys.stderr.isatty()
          and not os.environ.get("CI"), "ACCESS_TERMINAL")
    try:
        runpy.run_path(str(ROOT / "owner-access.py"))["prepare"](home)
    except Exception:
        raise PilotStop("ACCESS_SETUP") from None


def run_shell(folder, args, *, account="", token="", interactive=False, access_home=None):
    # Never inherit deploy, proxy, debug, build, account or environment overrides.
    env = {"PATH": os.environ["PATH"], "HOME": str(folder), "CI": "true",
           "WRANGLER_SEND_METRICS": "false", "WRANGLER_LOG": "none",
           "WRANGLER_LOG_PATH": str(folder / "wrangler.log"), "CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV": "false"}
    if token:
        env.update(CLOUDFLARE_ACCOUNT_ID=account, CLOUDFLARE_API_TOKEN=token)
    client = args[:2] == ["node", ROOT / "pilot-shell.mjs"]
    browser = client and access_home is not None
    if browser:
        # Only a real owner TTY can use Wrangler's interactive Access flow.
        # The private session cache is shared across checks and removed on exit.
        check(sys.stdin.isatty() and sys.stdout.isatty() and sys.stderr.isatty()
              and not os.environ.get("CI"), "ACCESS_TERMINAL")
        del env["CI"]
        env.update(HOME=str(access_home), KS_OWNER_ACCESS="1",
                   PATH=str(access_home / "bin") + os.pathsep + env["PATH"])
    try:
        result = subprocess.run(args, cwd=folder, env=env, timeout=350 if interactive else (210 if browser else 100),
                                stdin=None if interactive or browser else subprocess.DEVNULL,
                                stdout=None if browser else subprocess.DEVNULL,
                                stderr=None if interactive else subprocess.DEVNULL)
    except subprocess.TimeoutExpired:
        raise PilotStop("CLIENT_TIMEOUT" if client else "WRANGLER_TIMEOUT") from None
    check(result.returncode == 0, CLIENT_FAILURES.get(result.returncode, "CLIENT_START") if client else "WRANGLER")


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
        folder = Path(tmp) / "worker"
        folder.mkdir()
        if action == "offline":
            make_config(folder, "a"*32, "123456789012", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                        pilot=True, until="1700000000000")
            build(folder)
            return
        check(action in ("check", "pilot", "enroll", "resume") and sys.stdin.isatty() and sys.stderr.isatty())
        warnings.simplefilter("error", getpass.GetPassWarning)
        print("Checking existing Google trust. No role, key or service will be created.")
        account, worker, number = google_session()
        access_home = Path(tmp) / "access"
        prepare_access(access_home)
        print("KS_ACCESS_SETUP_OK. Open Web Preview only if KS_ACCESS_LOGIN appears.", flush=True)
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
        print("KS_STAGING_METADATA_OK. Checking the private connection.", flush=True)
        credentials = {"account": account, "token": token, "access_home": access_home}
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
    except (Exception, KeyboardInterrupt) as error:
        print("KS_STOP_" + stop_code(error), flush=True)
        raise SystemExit("Stopped. No automatic retry.") from None
    finally:
        if action != "offline":
            print("KS_INPUT_CLOSED. Do not paste credentials at a shell prompt.")
            print("Revoke any temporary token. Never share it, private logs or test credentials.")
