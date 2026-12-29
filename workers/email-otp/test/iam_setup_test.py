"""Simulated CLI checks for the owner helper. No Google requests."""
import runpy
import unittest
from pathlib import Path

module = runpy.run_path(str(Path(__file__).resolve().parents[1] / "iam-setup.py"))
main = module["main"]


class Preflight(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.created = False
        self.granted = False
        self.existing = False
        self.permissions = [module["PERMISSION"]]
        self.support = "SUPPORTED"
        self.old_key = False
        self.previous = main.__globals__["gcloud"]
        main.__globals__["gcloud"] = self.cli

    def tearDown(self):
        main.__globals__["gcloud"] = self.previous

    def cli(self, *args):
        self.calls.append(args)
        role = module["ROLE_PATH"]
        account = {"email":module["EMAIL"], "uniqueId":"test-only"}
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
        if args[:4] == ("iam","service-accounts","keys","list"):
            return [{}] if self.old_key else []
        if args[:2] == ("projects","get-iam-policy"):
            return {"bindings":[{"role":role,"members":[module["PRINCIPAL"]]}] if self.granted else []}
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


if __name__ == "__main__":
    unittest.main()
