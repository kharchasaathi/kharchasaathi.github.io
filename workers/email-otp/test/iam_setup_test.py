"""Simulated CLI checks for the owner helper. No Google requests."""
import runpy
import unittest
from pathlib import Path
from unittest.mock import patch

module = runpy.run_path(str(Path(__file__).resolve().parents[1] / "iam-setup.py"))
main = module["main"]


class Preflight(unittest.TestCase):
    def setUp(self):
        # A simulated success must not appear as a live IAM result in CI.
        quiet = patch("builtins.print")
        quiet.start()
        self.addCleanup(quiet.stop)
        self.calls = []
        self.created = False
        self.granted = False
        self.existing = False
        self.permissions = [module["PERMISSION"]]
        self.support = "SUPPORTED"
        self.old_key = False
        self.account = {"email": module["EMAIL"], "projectId": module["PROJECT"], "uniqueId": "test-only"}
        self.delegation = {}
        self.extra_bindings = []
        self.grant_options = {}
        self.previous = main.__globals__["gcloud"]
        main.__globals__["gcloud"] = self.cli

    def tearDown(self):
        main.__globals__["gcloud"] = self.previous

    def cli(self, *args):
        self.calls.append(args)
        role = module["ROLE_PATH"]
        account = self.account
        if args[:2] == ("projects","describe"):
            return {"projectId":module["PROJECT"],"lifecycleState":"ACTIVE"}
        if args[:2] == ("iam","list-testable-permissions"):
            return [{"name":module["PERMISSION"],"customRolesSupportLevel":self.support}]
        if args[:3] == ("iam","roles","list"):
            return []
        if args[:3] == ("iam","service-accounts","list"):
            return [account] if self.existing else []
        if args[:3] == ("iam","roles","create"):
            self.assertIn("--permissions="+module["PERMISSION"],args)
            return {}
        if args[:3] == ("iam","roles","describe"):
            return {"name":role, "stage":"GA","includedPermissions":self.permissions}
        if args[:3] == ("iam","service-accounts","create"):
            self.created = True
            return account
        if args[:3] == ("iam","service-accounts","describe"):
            return account
        if args[:3] == ("iam","service-accounts","get-iam-policy"):
            self.assertEqual(args[3], module["EMAIL"])
            return self.delegation
        if args[:4] == ("iam","service-accounts","keys","list"):
            self.assertIn("--managed-by=user", args)
            self.assertIn("--iam-account=" + module["EMAIL"], args)
            return [{}] if self.old_key else []
        if args[:2] == ("projects","get-iam-policy"):
            grant = {"role": role, "members": [module["PRINCIPAL"]], **self.grant_options}
            return {"bindings": ([grant] if self.granted else []) + self.extra_bindings}
        if args[:2] == ("projects","add-iam-policy-binding"):
            self.assertIn("--role="+role,args)
            self.assertIn("--member="+module["PRINCIPAL"],args)
            self.granted=True
            return {}
        self.fail("Unexpected command")

    def test_no_changes_by_default(self):
        main()
        self.assertFalse(any("create" in call or "add-iam-policy-binding" in call for call in self.calls))

    def test_approved_scope(self):
        main(True)
        self.assertTrue(self.created and self.granted)

    def test_block_unsupported(self):
        self.support = "NOT_SUPPORTED"
        with self.assertRaises(SystemExit):
            main(True)
        self.assertFalse(self.created or self.granted)

    def test_block_existing_identity(self):
        self.existing = True
        with self.assertRaises(SystemExit):
            main(True)
        self.assertFalse(self.created or self.granted)

    def test_block_broader_permissions(self):
        self.permissions.append("firebaseauth.users.update")
        with self.assertRaises(SystemExit):
            main(True)
        self.assertFalse(self.created or self.granted)

    def test_block_existing_keys(self):
        self.old_key = True
        with self.assertRaises(SystemExit):
            main(True)
        self.assertFalse(self.granted)

    def test_verify_manual_setup_read_only(self):
        self.granted = True
        self.extra_bindings = [{"role": "roles/viewer", "members": ["user:unrelated@example.test"]}]
        main(verify=True)
        self.assertEqual(self.calls, [
            ("projects", "describe", module["PROJECT"]),
            ("iam", "roles", "describe", module["ROLE"]),
            ("iam", "service-accounts", "describe", module["EMAIL"]),
            ("projects", "get-iam-policy", module["PROJECT"]),
            ("iam", "service-accounts", "get-iam-policy", module["EMAIL"]),
            ("iam", "service-accounts", "keys", "list",
             "--iam-account=" + module["EMAIL"], "--managed-by=user"),
        ])

    def test_verify_without_grant_does_not_repair(self):
        with self.assertRaises(SystemExit):
            main(verify=True)
        self.assertFalse(self.created or self.granted)

    def test_verify_rejects_other_or_conditional_grants(self):
        self.granted = True
        for options in [{"role": "roles/editor"}, {"condition": {"expression": "true"}}]:
            with self.subTest(options=options), self.assertRaises(SystemExit):
                self.grant_options = options
                main(verify=True)
        self.grant_options = {}
        self.extra_bindings = [{"role": "roles/viewer", "members": [module["PRINCIPAL"]]}]
        with self.assertRaises(SystemExit):
            main(verify=True)

    def test_verify_rejects_role_drift(self):
        self.granted = True
        self.permissions.append("firebaseauth.users.update")
        with self.assertRaises(SystemExit):
            main(verify=True)

    def test_verify_rejects_wrong_or_disabled_account(self):
        self.granted = True
        for field, value in [("disabled", True), ("email", "wrong@example.test"),
                             ("projectId", "unexpected"), ("uniqueId", "")]:
            original = self.account.copy()
            self.account[field] = value
            with self.subTest(field=field), self.assertRaises(SystemExit):
                main(verify=True)
            self.account = original

    def test_verify_rejects_account_policy_grant(self):
        self.granted = True
        self.delegation = {"bindings": [{"role": "roles/iam.serviceAccountUser",
                                         "members": ["user:other@example.test"]}]}
        with self.assertRaises(SystemExit):
            main(verify=True)

    def test_verify_rejects_existing_key(self):
        self.granted = self.old_key = True
        with self.assertRaises(SystemExit):
            main(verify=True)

    def test_no_combined_mode(self):
        with self.assertRaises(SystemExit):
            main(apply=True, verify=True)
        self.assertEqual(self.calls, [])


if __name__ == "__main__":
    unittest.main()
