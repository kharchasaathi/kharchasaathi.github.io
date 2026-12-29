"""Owner-side Google Cloud Shell preflight. No key generation or secrets."""
import argparse
import json
import subprocess
import time

PROJECT = "kharchasaathi-main"
NAME = "ks-otp-verifier"
ROLE = "ksEmailVerification"
PERMISSION = "firebaseauth.users.sendEmail"
EMAIL = f"{NAME}@{PROJECT}.iam.gserviceaccount.com"
PRINCIPAL = f"serviceAccount:{EMAIL}"
ROLE_PATH = f"projects/{PROJECT}/roles/{ROLE}"


def gcloud(*args):
    # Do not alter the active account/project or enable services automatically.
    raw = subprocess.check_output(
        ["gcloud", *args, "--project=" + PROJECT, "--format=json"],
        text=True, stdin=subprocess.DEVNULL)
    return json.loads(raw) if raw.strip() else None


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def bindings():
    policy = gcloud("projects", "get-iam-policy", PROJECT)
    return [b for b in policy.get("bindings", []) if PRINCIPAL in b["members"]]


def check_role():
    role = gcloud("iam", "roles", "describe", ROLE)
    require(role.get("name") == ROLE_PATH and role.get("includedPermissions") == [PERMISSION]
            and role.get("stage") == "GA" and not role.get("deleted"),
            "Stop. The existing role is different or disabled.")


def check_grant():
    grants = bindings()
    require(len(grants) == 1 and grants[0].get("role") == ROLE_PATH
            and "condition" not in grants[0], "Review project-level grants.")


def verify_existing():
    """Inspect the manual console setup without creating or repairing resources."""
    check_role()
    account = gcloud("iam", "service-accounts", "describe", EMAIL)
    require(account.get("projectId") == PROJECT and account.get("email") == EMAIL
            and account.get("uniqueId") and account.get("disabled", False) is False,
            "Stop. Review the project, service account and enabled status.")
    check_grant()
    policy = gcloud("iam", "service-accounts", "get-iam-policy", EMAIL)
    require(isinstance(policy, dict) and policy.get("bindings", []) == [],
            "Stop. Review direct grants on the service account.")
    keys = gcloud("iam", "service-accounts", "keys", "list",
                  "--iam-account=" + EMAIL, "--managed-by=user")
    require(keys == [], "Stop. Review user-managed keys before proceeding.")
    print("Checked the enabled service account and its single direct project role.")
    print("No direct service account policy grants or user-managed keys found.")
    print("Review inherited access and group membership separately. No changes made.")


def main(apply=False, verify=False):
    require(not (apply and verify), "Choose verification or creation, never both.")
    project = gcloud("projects", "describe", PROJECT)
    require(project["projectId"] == PROJECT and project["lifecycleState"] == "ACTIVE",
            "Stop. Expected an active KharchaSaathi project.")
    if verify:
        return verify_existing()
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
                       help="read-only check of the existing setup before any key is issued")
    args = parser.parse_args()
    main(apply=args.apply, verify=args.verify)
