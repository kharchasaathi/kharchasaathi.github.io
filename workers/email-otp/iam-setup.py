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


def main(apply=False):
    project = gcloud("projects", "describe", PROJECT)
    require(project["projectId"] == PROJECT and project["lifecycleState"] == "ACTIVE",
            "Stop. Expected an active KharchaSaathi project.")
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
    grants = bindings()
    check_role()
    require(len(grants) == 1 and grants[0].get("role") == ROLE_PATH
            and not grants[0].get("condition"), "Review project-level grants.")
    print("One direct project role verified. No key issued. Review inherited grants separately.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="create the new role, principal and binding")
    main(parser.parse_args().apply)
