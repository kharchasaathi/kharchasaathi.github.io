"""Owner-side Google Cloud Shell preflight. No key generation or secrets."""
import argparse
import json
import re
import subprocess
import time
from pathlib import Path

PROJECT = "kharchasaathi-main"
NAME = "ks-otp-verifier"
ROLE = "ksEmailVerification"
PERMISSION = "firebaseauth.users.sendEmail"
EMAIL = f"{NAME}@{PROJECT}.iam.gserviceaccount.com"
PRINCIPAL = f"serviceAccount:{EMAIL}"
ROLE_PATH = f"projects/{PROJECT}/roles/{ROLE}"
POOL = "ks-otp-staging"
PROVIDER = "cloudflare-otp"
WORKLOAD_ROLE = "roles/iam.workloadIdentityUser"
APIS = {"iam.googleapis.com", "iamcredentials.googleapis.com",
        "sts.googleapis.com", "cloudresourcemanager.googleapis.com"}


def gcloud(*args):
    # Do not alter the active account/project or enable services automatically.
    raw = subprocess.check_output(
        ["gcloud", *args, "--project=" + PROJECT, "--format=json"],
        text=True, stdin=subprocess.DEVNULL,
        # The private runner reports fixed failure codes instead of CLI details.
        stderr=None if __name__ == "__main__" else subprocess.PIPE)
    return json.loads(raw) if raw.strip() else None


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def check_worker_config(filename, account, number, database, *, pilot=False, until=None):
    """Compare a private TOML to independent identifiers. No CLI or network access."""
    import tomllib
    require(re.fullmatch(r"[a-f0-9]{32}", account)
            and re.fullmatch(r"[1-9][0-9]{5,19}", number)
            and re.fullmatch(r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}", database),
            "Stop. Check the independently verified account, project number and D1 ID.")
    try:
        config = tomllib.loads(Path(filename).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        raise SystemExit("Stop. Could not read private Worker TOML.") from None
    expected = {
        "name": "kharchasaathi-email-otp-staging", "account_id": account,
        "main": "src/staging.js", "compatibility_date": "2026-12-08",
        "workers_dev": False, "preview_urls": False, "observability": {"enabled": False},
        "vars": {"OTP_MODE": "pilot" if pilot else "off", "FIREBASE_PROJECT_ID": PROJECT,
                 "EMAIL_FROM": "no-reply@kharchasaathi.in"},
        "d1_databases": [{"binding": "DB", "database_name": "ks-email-otp-isolated",
                          "database_id": database}],
        "federated_credentials": [{
            "binding": "OTP_GOOGLE_PILOT", "provider": "gcp",
            "workload_identity_provider": (f"projects/{number}/locations/global/"
                                           f"workloadIdentityPools/{POOL}/providers/{PROVIDER}"),
            "service_account": EMAIL, "scopes": ["https://www.googleapis.com/auth/identitytoolkit"]
        }]
    }
    if until is not None:
        require(pilot and re.fullmatch(r"[1-9][0-9]{12}", until), "Stop. Invalid pilot deadline.")
        expected["vars"]["OTP_PILOT_UNTIL"] = until
    # Compare the complete configuration including value types. No extra
    # routes, environments, storage bindings, commands or plaintext secrets.
    try:
        matches = json.dumps(config, sort_keys=True) == json.dumps(expected, sort_keys=True)
    except TypeError:
        matches = False
    require(matches, "Stop. Worker configuration differs from the private staging template.")
    print("Private Worker TOML matches the supplied IDs. No deployment or remote check performed.")


def bindings(pool_path=None):
    policy = gcloud("projects", "get-iam-policy", PROJECT)
    if pool_path:
        require(not any(f"/{pool_path}/" in member or member.endswith("/" + pool_path)
                        for b in policy.get("bindings", []) for member in b["members"]),
                "Stop. The pilot pool must not have project-level access.")
    return [b for b in policy.get("bindings", []) if PRINCIPAL in b["members"]]


def check_role():
    role = gcloud("iam", "roles", "describe", ROLE)
    require(role.get("name") == ROLE_PATH and role.get("includedPermissions") == [PERMISSION]
            and role.get("stage") == "GA" and not role.get("deleted"),
            "Stop. The existing role is different or disabled.")


def check_grant(pool_path=None):
    grants = bindings(pool_path)
    require(len(grants) == 1 and grants[0].get("role") == ROLE_PATH
            and "condition" not in grants[0], "Review project-level grants.")


def verify_existing(pool_path=None, worker=None):
    """Inspect the manual console setup without creating or repairing resources."""
    check_role()
    account = gcloud("iam", "service-accounts", "describe", EMAIL)
    require(account.get("projectId") == PROJECT and account.get("email") == EMAIL
            and account.get("uniqueId") and account.get("disabled", False) is False,
            "Stop. Review the project, service account and enabled status.")
    check_grant(pool_path)
    policy = gcloud("iam", "service-accounts", "get-iam-policy", EMAIL)
    expected = []
    if worker:
        expected = [{"role": WORKLOAD_ROLE, "members": [
            f"principal://iam.googleapis.com/{pool_path}/subject/worker:{worker}"]}]
    require(isinstance(policy, dict) and policy.get("bindings", []) == expected,
            "Stop. Review direct grants on the service account.")
    keys = gcloud("iam", "service-accounts", "keys", "list",
                  "--iam-account=" + EMAIL, "--managed-by=user")
    require(keys == [], "Stop. Review user-managed keys before proceeding.")
    print("Checked the enabled service account and its single direct project role.")
    print("Only the expected Worker delegate found." if worker else "No direct delegates found.")
    print("No user-managed keys found.")
    print("Review inherited access and group membership separately. No changes made.")


def check_services():
    services = gcloud("services", "list", "--enabled")
    require(isinstance(services, list), "Stop. Could not read enabled services.")
    missing = APIS - {s.get("config", {}).get("name") for s in services}
    require(not missing, "Stop. Missing services: " + ", ".join(sorted(missing)))
    print("Required Google APIs enabled. Pricing and Cloudflare access still need separate checks.")


def check_federation(project, ids, *, before_grant=False):
    """Check the dedicated pool before creation, before delegation or after delegation."""
    number = str(project.get("projectNumber", ""))
    require(re.fullmatch(r"[1-9][0-9]{5,19}", number), "Stop. Invalid Google project number.")
    path = f"projects/{number}/locations/global/workloadIdentityPools/{POOL}"
    if ids:
        account, worker = ids
        require(account != worker and all(re.fullmatch(r"[a-f0-9]{32}", x) for x in ids),
                "Stop. Use the account ID and the permanent staging Worker ID.")
    check_services()
    pools = gcloud("iam", "workload-identity-pools", "list", "--location=global", "--show-deleted")
    require(isinstance(pools, list), "Stop. Could not list workload pools.")
    matches = [item for item in pools if item["name"] == path]
    if not ids:
        require(not matches, "Stop. The pilot pool name already exists. Inspect it before continuing.")
        verify_existing(path)
        print("Dedicated pool name available. No federation created.")
        return
    require(len(matches) == 1 and matches[0].get("state") == "ACTIVE"
            and matches[0].get("disabled", False) is False
            and matches[0].get("mode", "MODE_UNSPECIFIED") in ("MODE_UNSPECIFIED", "FEDERATION_ONLY"),
            "Stop. Expected an active, dedicated federation pool.")
    providers = gcloud("iam", "workload-identity-pools", "providers", "list",
                       "--location=global", "--workload-identity-pool=" + POOL, "--show-deleted")
    require(isinstance(providers, list) and len(providers) == 1,
            "Stop. Expected exactly one provider, including disabled or deleted entries.")
    provider = providers[0]
    condition = f"assertion.sub == 'worker:{worker}' && assertion.execution == 'deployed'"
    oidc = provider.get("oidc")
    require(provider.get("name") == f"{path}/providers/{PROVIDER}" and provider.get("state") == "ACTIVE"
            and provider.get("disabled", False) is False and not provider.get("actorProviders")
            and provider.get("attributeMapping") == {"google.subject": "assertion.sub"}
            and provider.get("attributeCondition") == condition
            and isinstance(oidc, dict)
            and oidc.get("issuerUri") == f"https://oidc.cloudflare.com/accounts/{account}/federated"
            and oidc.get("allowedAudiences", []) == []
            and not oidc.get("jwksJson") and not oidc.get("discoveryUri"),
            "Stop. Check the provider identity, issuer, audience, mapping and deployed Worker condition.")
    if before_grant:
        verify_existing(path)
        print("Provider matches the supplied IDs. No delegation granted.")
        return
    verify_existing(path, worker)
    print("Google trust matches the supplied IDs. Cloudflare binding and token exchange remain untested.")


def main(apply=False, verify=False, preflight=False, federation=None, provider=None):
    require(sum((apply, verify, preflight, federation is not None, provider is not None)) <= 1,
            "Choose one mode only.")
    project = gcloud("projects", "describe", PROJECT)
    require(project["projectId"] == PROJECT and project["lifecycleState"] == "ACTIVE",
            "Stop. Expected an active KharchaSaathi project.")
    if verify:
        return verify_existing()
    if provider is not None:
        return check_federation(project, provider, before_grant=True)
    if preflight or federation is not None:
        return check_federation(project, federation)
    perms = gcloud("iam", "list-testable-permissions",
                   "//cloudresourcemanager.googleapis.com/projects/" + PROJECT,
                   "--filter=name=" + PERMISSION)
    require(len(perms) == 1 and perms[0]["name"] == PERMISSION
            and perms[0].get("customRolesSupportLevel", "SUPPORTED") == "SUPPORTED",
            "Stop. Do not substitute a broader role.")
    accounts = gcloud("iam", "service-accounts", "list")
    roles = gcloud("iam", "roles", "list", "--show-deleted")
    require(not any(a.get("email") == EMAIL for a in accounts or [])
            and not any(r.get("name") == ROLE_PATH for r in roles or [])
            and not bindings(), "Stop. Review existing names and grants before continuing.")
    print("Target", PROJECT, EMAIL, PERMISSION)
    if not apply:
        print("Preflight passed. No changes made.")
        return
    # Only new, dedicated resources are eligible. Stop on a name collision.
    gcloud("iam", "roles", "create", ROLE, "--title=KS email verification",
           "--permissions=" + PERMISSION, "--stage=GA")
    check_role()
    account = gcloud("iam", "service-accounts", "create", NAME,
                     "--display-name=KS email verification")
    require(account.get("email") == EMAIL and account.get("uniqueId"), "Stop. Unexpected account.")
    for attempt in range(6):
        try:
            current = gcloud("iam", "service-accounts", "describe", EMAIL)
            break
        except subprocess.CalledProcessError:
            if attempt == 5:
                raise
            time.sleep(5)
    require(current.get("uniqueId") == account["uniqueId"] and not current.get("disabled")
            and not bindings() and not gcloud("iam", "service-accounts", "keys", "list",
                "--iam-account=" + EMAIL, "--managed-by=user"), "Stop. Unexpected access or keys.")
    check_role()
    gcloud("projects", "add-iam-policy-binding", PROJECT, "--member=" + PRINCIPAL,
           "--role=" + ROLE_PATH, "--condition=None")
    check_role()
    check_grant()
    print("One direct project role verified. No key issued. Review inherited grants separately.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--apply", action="store_true", help="create the new role, principal and binding")
    modes.add_argument("--verify", action="store_true",
                       help="read-only check of the service account before federation")
    modes.add_argument("--check-services", action="store_true",
                       help="read-only checks of APIs, pool name and pre-federation service account")
    modes.add_argument("--check-provider", nargs=2, metavar=("ACCOUNT_ID", "WORKER_ID"),
                       help="verify the provider before granting impersonation, without changing IAM")
    modes.add_argument("--verify-federation", nargs=2, metavar=("ACCOUNT_ID", "WORKER_ID"),
                       help="read-only check of the exact Google trust after federation")
    modes.add_argument("--check-worker-config", nargs=4,
                       metavar=("FILE", "ACCOUNT_ID", "PROJECT_NUMBER", "D1_ID"),
                       help="offline check of the closed staging TOML against independently verified IDs")
    parser.add_argument("--expect-pilot", action="store_true",
                        help="expect pilot instead of off in the offline comparison only")
    args = parser.parse_args()
    if args.check_worker_config:
        check_worker_config(*args.check_worker_config, pilot=args.expect_pilot)
    elif args.expect_pilot:
        parser.error("--expect-pilot requires --check-worker-config")
    else:
        main(apply=args.apply, verify=args.verify, preflight=args.check_services,
             federation=args.verify_federation, provider=args.check_provider)
