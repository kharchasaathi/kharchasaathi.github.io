"""Simulated CLI checks for the owner helper. No Google requests."""
import runpy
import getpass
import warnings
import tomllib
import unittest
from pathlib import Path
from unittest.mock import patch
from tempfile import TemporaryDirectory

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
        self.project_number = "123456789012"
        self.ids = ["1" * 32, "2" * 32]
        self.path = f"projects/{self.project_number}/locations/global/workloadIdentityPools/ks-otp-staging"
        self.services = [{"config": {"name": name}} for name in (
            "iam.googleapis.com", "iamcredentials.googleapis.com",
            "sts.googleapis.com", "cloudresourcemanager.googleapis.com")]
        self.pools = [{"name": self.path.replace("ks-otp-staging", "unrelated"), "state": "ACTIVE"}]
        self.providers = []
        self.previous = main.__globals__["gcloud"]
        main.__globals__["gcloud"] = self.cli

    def tearDown(self):
        main.__globals__["gcloud"] = self.previous

    def cli(self, *args):
        self.calls.append(args)
        role = module["ROLE_PATH"]
        account = self.account
        if args[:2] == ("projects","describe"):
            return {"projectId":module["PROJECT"],"lifecycleState":"ACTIVE","projectNumber":self.project_number}
        if args == ("services", "list", "--enabled"):
            return self.services
        if args == ("iam", "workload-identity-pools", "list", "--location=global", "--show-deleted"):
            return self.pools
        if args == ("iam", "workload-identity-pools", "providers", "list", "--location=global",
                    "--workload-identity-pool=ks-otp-staging", "--show-deleted"):
            return self.providers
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
        with self.assertRaises(SystemExit):
            main(apply=True, federation=self.ids)
        with self.assertRaises(SystemExit):
            main(preflight=True, federation=self.ids)
        with self.assertRaises(SystemExit):
            main(apply=True, provider=self.ids)
        self.assertEqual(self.calls, [])

    def configure_trust(self):
        self.granted = True
        self.pools.append({"name": self.path, "state": "ACTIVE", "mode": "FEDERATION_ONLY"})
        self.providers.append({
            "name": self.path + "/providers/cloudflare-otp", "state": "ACTIVE",
            "oidc": {"issuerUri": "https://oidc.cloudflare.com/accounts/" + self.ids[0] + "/federated"},
            "attributeMapping": {"google.subject": "assertion.sub"},
            "attributeCondition": f"assertion.sub == 'worker:{self.ids[1]}' && assertion.execution == 'deployed'"
        })
        self.delegation = {"bindings": [{"role": "roles/iam.workloadIdentityUser", "members": [
            f"principal://iam.googleapis.com/{self.path}/subject/worker:{self.ids[1]}"]}]}

    def test_federation_preflight_is_read_only(self):
        self.granted = True
        main(preflight=True)
        self.assertFalse(any("create" in c or "enable" in c or "add-iam-policy-binding" in c for c in self.calls))
        self.pools.append({"name": self.path, "state": "DELETED"})
        with self.assertRaises(SystemExit):
            main(preflight=True)

    def test_preflight_no_implicit_api_activation(self):
        self.granted = True
        self.services.pop(2)
        with self.assertRaisesRegex(SystemExit, "sts.googleapis.com"):
            main(preflight=True)
        self.assertFalse(any("enable" in call for call in self.calls))

    def test_exact_federated_identity_read_only(self):
        self.configure_trust()
        main(federation=self.ids)
        self.assertFalse(any("create" in c or "enable" in c or "add-iam-policy-binding" in c for c in self.calls))
        with self.assertRaises(SystemExit):
            main(verify=True)
        self.old_key = True
        with self.assertRaises(SystemExit):
            main(federation=self.ids)

    def test_provider_check_requires_undelegated_account_and_exact_trust(self):
        self.configure_trust()
        with self.assertRaises(SystemExit):
            main(provider=self.ids)
        self.delegation = {}
        main(provider=self.ids)
        with self.assertRaises(SystemExit):
            main(federation=self.ids)
        with patch.dict(self.providers[0], {"attributeCondition": "true"}), self.assertRaises(SystemExit):
            main(provider=self.ids)
        self.assertFalse(any("create" in c or "enable" in c or "add-iam-policy-binding" in c for c in self.calls))

    def test_reject_unrelated_or_bad_identifiers(self):
        self.configure_trust()
        for ids in [self.ids[::-1], [self.ids[0]] * 2, [self.ids[0], "kharchasaathi-email-otp-staging"],
                    ["3" * 32, self.ids[1]], [self.ids[0], "4" * 32], [self.ids[0], "*"]]:
            with self.subTest(ids=ids), self.assertRaises(SystemExit):
                main(federation=ids)
        self.project_number = module["PROJECT"]
        with self.assertRaises(SystemExit):
            main(federation=self.ids)

    def test_reject_unsafe_pool_and_other_providers(self):
        self.configure_trust()
        for drift in [{"state": "DELETED"}, {"disabled": True}, {"mode": "TRUST_DOMAIN"}]:
            with patch.dict(self.pools[-1], drift), self.assertRaises(SystemExit):
                main(federation=self.ids)
        self.providers.append({"state": "DELETED"})
        with self.assertRaises(SystemExit):
            main(federation=self.ids)
        self.providers = []
        with self.assertRaises(SystemExit):
            main(federation=self.ids)

    def test_reject_alternate_issuer_trust_and_previews(self):
        self.configure_trust()
        provider = self.providers[0]
        for drift in [
            {"state": "DELETED"}, {"disabled": True}, {"name": self.path + "/providers/unrelated"},
            {"attributeCondition": "true"}, {"actorProviders": ["other"]},
            {"attributeCondition": provider["attributeCondition"].replace("deployed", "preview")},
            {"attributeMapping": {"google.subject": "assertion.other"}}
        ]:
            with self.subTest(drift=drift), patch.dict(provider, drift), self.assertRaises(SystemExit):
                main(federation=self.ids)
        oidc = provider["oidc"]
        for drift in [{"issuerUri": oidc["issuerUri"].removesuffix("/federated")},
                      {"allowedAudiences": ["unrelated"]}, {"jwksJson": "{}"},
                      {"discoveryUri": "https://example.test"}]:
            with self.subTest(drift=drift), patch.dict(oidc, drift), self.assertRaises(SystemExit):
                main(federation=self.ids)

    def test_reject_project_and_broad_impersonation_grants(self):
        self.configure_trust()
        binding = self.delegation["bindings"][0]
        wildcard = f"principalSet://iam.googleapis.com/{self.path}/*"
        for drift in [{"role": "roles/iam.serviceAccountTokenCreator"}, {"members": [wildcard]},
                      {"members": binding["members"] + ["user:other@example.test"]},
                      {"condition": {"expression": "true"}}]:
            with self.subTest(drift=drift), patch.dict(binding, drift), self.assertRaises(SystemExit):
                main(federation=self.ids)
        self.extra_bindings = [{"role": "roles/viewer", "members": [wildcard]}]
        with self.assertRaises(SystemExit):
            main(federation=self.ids)

    def test_default_config_is_closed_and_example_is_scoped(self):
        config = (Path(__file__).resolve().parents[1] / "wrangler.toml").read_text()
        defaults = tomllib.loads(config)
        self.assertEqual(defaults["name"], "kharchasaathi-email-otp-staging")
        self.assertFalse(defaults["workers_dev"] or defaults["preview_urls"])
        self.assertEqual(defaults["vars"]["OTP_MODE"], "off")
        self.assertFalse({"federated_credentials", "oidc_tokens", "route", "routes", "triggers"} & defaults.keys())
        example = config[config.index("# [[federated_credentials]]"):]
        parsed = tomllib.loads("\n".join(line.removeprefix("# ") for line in example.splitlines()))
        self.assertEqual(parsed["federated_credentials"], [{
            "binding": "OTP_GOOGLE_PILOT", "provider": "gcp",
            "workload_identity_provider": self.path.replace(self.project_number, "PROJECT_NUMBER") + "/providers/cloudflare-otp",
            "service_account": module["EMAIL"], "scopes": ["https://www.googleapis.com/auth/identitytoolkit"]
        }])


class WorkerConfig(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.file = Path(folder.name) / "private.toml"
        self.account = "a" * 32
        self.number = "123456789012"
        self.db = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
        raw = (Path(__file__).resolve().parents[1] / "wrangler.toml").read_text()
        defaults, example = raw.split("# [[federated_credentials]]")
        self.config = (f'account_id = "{self.account}"\n' +
                       defaults.replace("REPLACE_WITH_APPROVED_ISOLATED_DATABASE_ID", self.db) +
                       "[[federated_credentials]]" + example.replace("\n# ", "\n")
                       .replace("PROJECT_NUMBER", self.number) + "\n[observability]\nenabled = false\n")

    def check(self, text, **kwargs):
        self.file.write_text(text)
        with patch("subprocess.check_output", side_effect=AssertionError("must be offline")), \
                patch("builtins.print") as output:
            module["check_worker_config"](self.file, self.account, self.number, self.db, **kwargs)
            self.assertNotIn(self.account, str(output.call_args_list))

    def test_closed_template_and_explicit_pilot_are_different(self):
        self.check(self.config)
        pilot = self.config.replace('"off"', '"pilot"')
        self.check(pilot, pilot=True)
        for text, expected in [(pilot, False), (self.config, True),
                               (pilot.replace('"pilot"', '"live"'), True)]:
            with self.assertRaises(SystemExit):
                self.check(text, pilot=expected)

    def test_no_extra_bindings_routes_or_commands(self):
        for value in ['route = "example.test/*"', 'routes = []', '[triggers]\ncrons = ["* * * * *"]',
                      '[[r2_buckets]]\nbinding = "FILES"', '[build]\ncommand = "echo example"',
                      '[[kv_namespaces]]\nbinding = "KV"', '[env.alt]\nworkers_dev = true',
                      '[[services]]\nbinding = "OTHER"', '[[oidc_tokens]]\nbinding = "TOKEN"']:
            with self.subTest(value=value), self.assertRaises(SystemExit):
                # Insert complete tables after the reviewed configuration.
                self.check(self.config + value if value.startswith("[") else value + "\n" + self.config)

    def test_reject_target_trust_origin_logging_and_secret_drift(self):
        for old, new in [(self.account, "b"*32), (self.number, "111111111111"), (self.db, self.db[:-1]+"b"),
                         ("-staging", "-live"), ("ks-email-otp-isolated", "other"),
                         ("src/staging.js", "src/probe.js"), ("identitytoolkit", "cloud-platform"),
                         ("ks-otp-verifier", "other"), ("OTP_GOOGLE_PILOT", "OTP_GOOGLE_LIVE"),
                         ("workers_dev = false", "workers_dev = true"),
                         ("preview_urls = false", "preview_urls = 0"), ("enabled = false", "enabled = true"),
                         ("[vars]", '[vars]\nBREVO_API_KEY = "dummy"')]:
            with self.subTest(old=old), self.assertRaises(SystemExit):
                self.check(self.config.replace(old, new))

    def test_malformed_input_does_not_echo_file_contents(self):
        with self.assertRaises(SystemExit) as failure:
            self.check('invalid = "test-only-marker')
        self.assertNotIn("test-only-marker", str(failure.exception))


stage = runpy.run_path(str(Path(__file__).resolve().parents[1] / "private-stage.py"))


access = runpy.run_path(str(stage["ROOT"] / "owner-access.py"))


class AccessLogin(unittest.TestCase):
    def setUp(self):
        from hashlib import sha256
        from urllib.parse import urlencode
        host = "staging.example.invalid"
        self.origin = "https://" + host
        self.values = {"token": "private-test", "aud": "example", "cf_workers_preview_token": "local+only"}
        self.fields = dict(self.values, send_org_token="true", edge_token_transfer="true",
                           redirect_url=self.origin + "?" + urlencode(self.values))
        self.prefix = self.origin + "/cdn-cgi/access/cli?"
        self.url = self.prefix + urlencode(self.fields)
        fake = patch.dict(access["login_url"].__globals__, {"STAGING_HOST_SHA256":sha256(host.encode()).hexdigest()})
        fake.start()
        self.addCleanup(fake.stop)

    def test_browser_destination_fixed_to_one_staging_login(self):
        from urllib.parse import urlencode
        check = access["login_url"]
        self.assertEqual(check(self.url), self.url)
        self.assertEqual(check(self.url + "&close_interstitial=true"), self.url + "&close_interstitial=true")
        for bad in [self.url.replace("https://", "http://"), self.url.replace(".invalid/", ".invalid.test/"),
                    self.url.replace(".invalid/", ".invalid@other.invalid/"), self.url.replace("/cli?", "/?"),
                    self.url+"#fragment", self.url+"\r\n", self.url+"&aud=second", self.url+"&untrusted=1"]:
            with self.assertRaises((ValueError, KeyError)):
                check(bad)
        for fields in [dict(self.fields, token="changed"),dict(self.fields, send_org_token="false"),
                       dict(self.fields,redirect_url="https://other.invalid/"),
                       dict(self.fields,redirect_url=self.origin+"/elsewhere?"+urlencode(self.values)),
                       dict(self.fields,redirect_url=self.origin+"?"+urlencode(self.values)+"&next=unexpected")]:
            with self.assertRaises((ValueError, KeyError)):
                check(self.prefix + urlencode(fields))

    def test_cloud_shell_page_does_not_forward_or_display_private_values(self):
        from http.client import HTTPConnection
        from threading import Thread
        import re
        with access["Opener"](("127.0.0.1", 0), access["Page"]) as server:
            server.once = "test-only"
            server.host = "8080-example.cloudshell.dev"
            server.destination = self.url
            server.timeout = 2
            def call(method, path, host=server.host, data=None):
                task = Thread(target=server.handle_request)
                task.start()
                connection = HTTPConnection(*server.server_address, timeout=2)
                try:
                    connection.request(method, path, data, headers={"Host":host})
                    response=connection.getresponse()
                    self.assertEqual(response.getheader("Cache-Control"), "no-store")
                    self.assertEqual(response.getheader("Referrer-Policy"), "no-referrer")
                    return response.status, response.read().decode(), response.getheader("Location")
                finally:
                    connection.close()
                    task.join(3)
            with patch("sys.stderr.write") as err:
                self.assertEqual(call("GET", "/", "bad.invalid")[0],404)
                self.assertEqual(call("GET", "/?url=fixture")[0],404)
                status, body, location = call("GET","/")
                self.assertEqual(status,200)
                self.assertIsNone(location)
                self.assertNotIn("private-test",body)
                self.assertNotIn("https://",body)
                path = re.search('action="([^"]+)"',body)[1]
                self.assertEqual(call("POST","/wrong")[0],403)
                self.assertEqual(call("POST",path,data=b"unexpected")[0],403)
                self.assertFalse(server.sent)
                self.assertEqual(call("POST",path),(303,"",self.url))
                self.assertTrue(server.sent)
                self.assertEqual(call("POST",path)[0],403)
                err.assert_not_called()

    def test_pinned_binary_checked_before_execution(self):
        import hashlib, os
        from unittest.mock import MagicMock
        prepare = access["prepare"]
        data = b"synthetic binary"
        fixture = {"x86_64": ("amd64",len(data),hashlib.sha256(data).hexdigest())}
        opened = MagicMock()
        with TemporaryDirectory() as tmp, patch.dict(os.environ,{"WEB_HOST":"example.cloudshell.dev"}), \
                patch.dict(prepare.__globals__,{"urlopen":opened,"BUILDS":fixture}), \
                patch("platform.machine", return_value="x86_64"), patch("subprocess.run") as run:
            for i, value in enumerate([b"synthetic change", data+b"x", data]):
                home=Path(tmp)/str(i)
                opened.return_value.__enter__.return_value.read.return_value=value
                if value != data:
                    with self.assertRaises(ValueError):
                        prepare(home)
                    run.assert_not_called()
                    self.assertFalse((home/"bin").exists())
                else:
                    prepare(home)
                    self.assertEqual(run.call_args.args[0],[home/"bin/cloudflared","--version"])
                    self.assertEqual((home/"bin/xdg-open").stat().st_mode & 0o777,0o700)
                    self.assertEqual(set(run.call_args.kwargs["env"]),{"HOME","PATH"})
                self.assertTrue(opened.call_args.args[0].startswith("https://github.com/cloudflare/cloudflared/releases/download/"))

    def test_no_browser_for_ci_deploy_or_redirected_input(self):
        import os, subprocess
        command = ["node",stage["ROOT"]/"pilot-shell.mjs","closed"]
        with TemporaryDirectory() as tmp, patch("subprocess.run") as run, \
                patch("sys.stdin.isatty",return_value=True), patch("sys.stdout.isatty",return_value=True), \
                patch("sys.stderr.isatty",return_value=True), patch.dict(os.environ,{"CI":"true"}):
            run.return_value.returncode = 0
            home = Path(tmp)/"private"
            def start(args):
                stage["run_shell"](Path(tmp),args,token="fixture",access_home=home)
            with self.assertRaisesRegex(stage["PilotStop"], "ACCESS_TERMINAL"):
                start(command)
            del os.environ["CI"]
            with patch("sys.stdout.isatty",return_value=False), \
                    self.assertRaisesRegex(stage["PilotStop"], "ACCESS_TERMINAL"):
                start(command)
            run.assert_not_called()
            start(command)
            kwargs=run.call_args.kwargs
            self.assertIsNone(kwargs["stdin"])
            self.assertIsNone(kwargs["stdout"])
            self.assertEqual(kwargs["stderr"],subprocess.DEVNULL)
            self.assertNotIn("CI",kwargs["env"])
            self.assertEqual(kwargs["env"]["HOME"],str(home))
            self.assertTrue(kwargs["env"]["PATH"].startswith(str(home/"bin")+os.pathsep))
            for op in ("deploy", "rollback"):
                start([stage["WRANGLER"],op])
                kwargs=run.call_args.kwargs
                self.assertEqual(kwargs["env"]["CI"],"true")
                self.assertNotIn("KS_OWNER_ACCESS",kwargs["env"])
                self.assertEqual(kwargs["env"]["HOME"],tmp)
                self.assertEqual(kwargs["stdout"],subprocess.DEVNULL)


class GoogleSession(unittest.TestCase):
    def setUp(self):
        import subprocess
        self.command = ["gcloud", "projects", "describe", module["PROJECT"]]
        self.missing = subprocess.CalledProcessError(1, self.command, stderr=(
            "ERROR: (gcloud.projects.describe) You do not currently have an active account selected.\n"
            "private provider details"))
        self.select = stage["google_session"]
        self.setting = "CLOUDSDK_CORE_ACCOUNT"
        self.account = "owner@example.test"

    def test_success_keeps_native_account_without_extra_prompt(self):
        with patch.dict(self.select.__globals__, {"google_ids": lambda: ("worker","account","number")}), \
                patch("getpass.getpass") as ask:
            self.assertEqual(self.select(), ("worker","account","number"))
            ask.assert_not_called()

    def test_missing_account_selects_only_typed_signed_in_email_for_google_reads(self):
        import os, subprocess
        first = stage["IAM"]["gcloud"]
        for orig in (None, "prior@example.test"):
            with self.subTest(previous=orig), patch.dict(os.environ), patch("builtins.print") as output, \
                    patch("sys.stdin.isatty",return_value=True), patch("sys.stderr.isatty",return_value=True), \
                    patch("getpass.getpass",return_value=self.account) as ask, \
                    patch("subprocess.check_output",side_effect=[
                        self.missing, '[{"account":"other@example.test"},{"account":"owner@example.test"}]',
                        '{"projectId":"kharchasaathi-main"}']) as run:
                if orig is None:
                    os.environ.pop(self.setting,None)
                else:
                    os.environ[self.setting] = orig
                observed = []
                def request():
                    observed.append(os.environ.get(self.setting))
                    return first("projects","describe",module["PROJECT"])
                with patch.dict(self.select.__globals__, {"google_ids": request}):
                    self.assertEqual(self.select()["projectId"],module["PROJECT"])
                self.assertEqual(observed,[orig,self.account])
                self.assertEqual(os.environ.get(self.setting),orig)
                self.assertEqual([c.args[0][1:3] for c in run.call_args_list],
                                 [["projects","describe"],["auth","list"],["projects","describe"]])
                for c in run.call_args_list:
                    self.assertEqual(c.kwargs["stderr"],subprocess.PIPE)
                    self.assertEqual(c.kwargs["stdin"],subprocess.DEVNULL)
                self.assertIn("KS_GOOGLE_ACCOUNT",ask.call_args.args[0])
                self.assertNotIn(self.account,str(output.call_args_list))
                self.assertNotIn("private provider details",str(output.call_args_list))

    def test_unavailable_or_unknown_account_cannot_reach_cloudflare(self):
        import os
        from unittest.mock import Mock
        runner=stage["main"]
        for entries,reply,reason in [
                ("[]","","GOOGLE_AUTHORIZE"), ("bad-json","","GOOGLE_ACCOUNT_LIST"),
                ('[{"account":"owner@example.test"}]',"","GOOGLE_ACCOUNT"),
                ('[{"account":"owner@example.test"}]',"unknown@example.test","GOOGLE_ACCOUNT")]:
            before=os.umask(0o077)
            blockers = {k:Mock() for k in ("prepare_access","hidden_value","build","reader","temporary_pilot")}
            try:
                with patch.dict(runner.__globals__,dict(blockers,WRANGLER=Path(__file__))), \
                        patch("sys.stdin.isatty",return_value=True), patch("sys.stderr.isatty",return_value=True), \
                        patch("builtins.print") as out, patch("getpass.getpass",return_value=reply) as ask, \
                        patch("subprocess.check_output",side_effect=[self.missing,entries]) as run, \
                        warnings.catch_warnings(), self.assertRaisesRegex(stage["PilotStop"],reason):
                    runner("enroll")
            finally:
                os.umask(before)
            self.assertEqual(run.call_count,2)
            self.assertEqual(ask.call_count,int(reason=="GOOGLE_ACCOUNT"))
            self.assertNotIn(self.account,str(out.call_args_list))
            for call in blockers.values():
                call.assert_not_called()

    def test_read_denial_cannot_switch_accounts_or_retry(self):
        import subprocess
        from unittest.mock import Mock
        denied = subprocess.CalledProcessError(1, self.command,stderr="PERMISSION_DENIED")
        late = subprocess.CalledProcessError(1, ["gcloud","iam","roles","describe"],stderr=self.missing.stderr)
        for exc in (denied,late):
            ids, choose = Mock(side_effect=exc), Mock()
            with patch.dict(self.select.__globals__, {"google_ids": ids, "choose_google_account":choose}), \
                    self.assertRaisesRegex(stage["PilotStop"],"GOOGLE_READ"):
                self.select()
            ids.assert_called_once()
            choose.assert_not_called()

    def test_failed_second_read_restores_settings_without_another_prompt(self):
        import os
        from unittest.mock import Mock
        ids, choose=Mock(side_effect=self.missing), Mock(return_value=self.account)
        with patch.dict(os.environ,{self.setting:"previous@example.test"}), \
                patch.dict(self.select.__globals__, {"google_ids":ids,"choose_google_account":choose}), \
                self.assertRaisesRegex(stage["PilotStop"],"GOOGLE_READ"):
            try:
                self.select()
            finally:
                self.assertEqual(os.environ[self.setting],"previous@example.test")
        choose.assert_called_once()
        self.assertEqual(ids.call_count,2)


class PrivatePaste(unittest.TestCase):
    def setUp(self):
        self.value = stage["hidden_value"]
        self.db = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
        self.token = "cfat_" + "x" * 46
        for stream in ("stdin", "stderr"):
            mock = patch("sys." + stream + ".isatty", return_value=True)
            mock.start()
            self.addCleanup(mock.stop)

    def test_blank_and_wrong_pastes_redisplay_only_the_hidden_prompt(self):
        url = "https://example.invalid/settings/api-tokens"
        for kind, right, wrong in (("D1", self.db, self.token), ("TOKEN", self.token, self.db)):
            entries = ["", "  ", url, wrong, "cfat_short", "Bearer " + self.token,
                       "cfut_" + "x"*46, self.token + " extra", right]
            with self.subTest(kind=kind), patch("getpass.getpass", side_effect=entries) as read, \
                    patch("builtins.print") as output:
                self.assertEqual(self.value(kind), right)
                self.assertEqual(read.call_count, len(entries))
                for args in read.call_args_list:
                    self.assertIn("KS_" + kind + "_READY", args.args[0])
                    self.assertIn("(hidden)", args.args[0])
                self.assertEqual(output.call_count, 7)
                for pasted in entries[2:]:
                    self.assertNotIn(pasted, str(output.call_args_list))
                    self.assertNotIn(pasted, str(read.call_args_list))

    def test_reject_noninteractive_input_and_never_fall_back_to_echo(self):
        with patch("sys.stdin.isatty", return_value=False), patch("getpass.getpass") as read:
            with self.assertRaises(ValueError):
                self.value("TOKEN")
            read.assert_not_called()
        def unsafe(_prompt):
            warnings.warn("Cannot disable echo", getpass.GetPassWarning)
        with patch("getpass.getpass", side_effect=unsafe), patch("builtins.print"):
            with self.assertRaises(getpass.GetPassWarning):
                self.value("TOKEN")

    def test_cancellation_and_disconnect_do_not_read_again(self):
        for error in (KeyboardInterrupt, EOFError):
            with patch("getpass.getpass", side_effect=["", error]) as read, patch("builtins.print"):
                with self.assertRaises(error):
                    self.value("TOKEN")
                self.assertEqual(read.call_count, 2)


class PrivateDiagnostic(unittest.TestCase):
    def test_terminal_and_unexpected_errors_never_use_error_text(self):
        for error, expected in [(KeyboardInterrupt(), "CANCELLED"), (EOFError(), "TERMINAL"),
                                (getpass.GetPassWarning(), "TERMINAL"), (ValueError("private"), "UNEXPECTED"),
                                (KeyError("private"), "UNEXPECTED")]:
            self.assertEqual(stage["stop_code"](error), expected)

    def test_reader_reports_only_request_kind_and_status(self):
        get = stage["reader"]("a"*32, "private-fixture")
        with patch("http.client.HTTPSConnection") as connect:
            connection = connect.return_value
            response = connection.getresponse.return_value
            response.status = 403
            for path, code in stage["READS"].items():
                with self.assertRaises(stage["PilotStop"]) as caught:
                    get(path)
                self.assertEqual(stage["stop_code"](caught.exception), code + "_HTTP_403")
            response.read.assert_not_called()
            self.assertEqual(connection.close.call_count, 4)
            with self.assertRaises(stage["PilotStop"]):
                get("workers/other")
            self.assertEqual(connect.call_count, 4)

    def test_reader_does_not_print_malformed_payload_or_connection_error(self):
        get = stage["reader"]("a"*32, "private-fixture")
        with patch("http.client.HTTPSConnection") as connect, patch("builtins.print") as output:
            response = connect.return_value.getresponse.return_value
            response.status = 200
            response.read.side_effect = [b"private", b'{"success":false,"errors":["private"]}',
                                         TimeoutError("private")]
            for code in ["WORKER_RESPONSE", "WORKER_RESPONSE", "WORKER_CONNECTION"]:
                with self.assertRaises(stage["PilotStop"]) as caught:
                    get("workers/" + stage["TARGET"])
                self.assertEqual(stage["stop_code"](caught.exception), code)
            output.assert_not_called()

    def test_client_failures_are_distinct_and_private(self):
        import subprocess
        command = ["node", stage["ROOT"] / "pilot-shell.mjs", "closed"]
        with patch("subprocess.run") as run:
            for result, code in [(22, "REMOTE_SESSION"), (24, "SERVICE_FETCH"), (25, "CLOSED_RESPONSE"),
                                 (29, "REMOTE_AUTH"), (99, "CLIENT_START")]:
                run.return_value.returncode = result
                with self.assertRaises(stage["PilotStop"]) as caught:
                    stage["run_shell"](Path("."), command, token="private-fixture")
                self.assertEqual(stage["stop_code"](caught.exception), code)
                self.assertEqual(run.call_args.kwargs["stderr"], subprocess.DEVNULL)
                self.assertEqual(run.call_args.kwargs["stdout"], subprocess.DEVNULL)
                self.assertNotIn("CLOUDFLARE_API_BASE_URL", run.call_args.kwargs["env"])
            run.side_effect = subprocess.TimeoutExpired("private", 100)
            with self.assertRaises(stage["PilotStop"]) as caught:
                stage["run_shell"](Path("."), command)
            self.assertEqual(stage["stop_code"](caught.exception), "CLIENT_TIMEOUT")


class IsolatedDeployment(unittest.TestCase):
    def setUp(self):
        self.worker = "b"*32
        self.db = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
        self.target = stage["TARGET"]
        self.url = {"enabled": False, "previews_enabled": False}
        self.meta = {"name": self.target, "id": self.worker, "subdomain": self.url}
        self.original = "3f6ac0b0-1111-4444-aaaa-111111111111"
        self.active = "ab123456-1111-4444-aaaa-111111111111"
        self.version = {"percentage": 100, "version_id": self.original}
        self.deployment = ("123456789012", "1700000900000")
        self.bindings = [{"type": "d1", "name": "DB", "database_id": self.db},
                         {"type": "plain_text", "name": "EMAIL_FROM", "text": "no-reply@kharchasaathi.in"}]
        self.bindings.extend({"type": "secret_text", "name": n}
                             for n in ("OTP_HASH_SECRET", "TEST_RECIPIENT", "BREVO_API_KEY"))
        self.settings = {"bindings": self.bindings, "observability": {"enabled": False}}
        self.schedules = {"schedules": []}
        self.data = {"workers/" + self.target: self.meta, "scripts/" + self.target + "/settings": self.settings,
                     "scripts/" + self.target + "/schedules": self.schedules,
                     "scripts/" + self.target + "/deployments": {"deployments": [{"versions": [self.version]}]}}

    def review(self, deployed=False):
        return stage["review"](self.data.__getitem__, self.worker, self.db,
                               deployment=self.deployment if deployed else None)

    def test_distinguish_rollout_and_binding_problems_without_disclosing_values(self):
        result = self.data["scripts/" + self.target + "/deployments"]
        for obj, delta, code in [(result, {"deployments":[]}, "DEPLOYMENTS_RESPONSE"),
                                 (self.version, {"percentage":50}, "ROLLOUT"),
                                 (self.version, {"version_id":"private"}, "VERSION"),
                                 (self.settings, {"bindings":None}, "BINDINGS"),
                                 (self.bindings[0], {"database_id":"private"}, "D1_BINDING"),
                                 (self.bindings[1], {"text":"private"}, "SENDER"),
                                 (self.meta, {"subdomain":{}}, "PUBLIC_URLS")]:
            with patch.dict(obj,delta), self.assertRaises(stage["PilotStop"]) as caught:
                self.review()
            self.assertEqual(stage["stop_code"](caught.exception), code)

    def test_metadata_pass_then_remote_denial_cannot_reach_pilot(self):
        import os
        from unittest.mock import Mock
        runner = stage["main"]
        deploy = Mock()
        mocks = {"WRANGLER": Path(__file__), "reader": lambda *a: self.data.__getitem__,
                 "build": Mock(), "temporary_pilot": deploy,
                 "run_shell": Mock(side_effect=stage["PilotStop"]("REMOTE_AUTH")),
                 "prepare_access": Mock(), "google_ids": lambda: ("a"*32, self.worker, "123456789012")}
        old_mask = os.umask(0o077)
        try:
            with patch.dict(runner.__globals__, mocks), patch("sys.stdin.isatty", return_value=True), \
                    patch("sys.stderr.isatty", return_value=True), patch("builtins.print") as out, \
                    patch("getpass.getpass", side_effect=[self.db, "cfat_"+"x"*46]) as read, \
                    warnings.catch_warnings(), self.assertRaises(stage["PilotStop"]) as caught:
                runner("enroll")
        finally:
            os.umask(old_mask)
        self.assertEqual(stage["stop_code"](caught.exception), "REMOTE_AUTH")
        self.assertEqual(read.call_count, 2)
        self.assertIn("KS_STAGING_METADATA_OK", str(out.call_args_list))
        self.assertNotIn("KS_CLOSED_STAGING_READY", str(out.call_args_list))
        deploy.assert_not_called()

    def test_only_explicit_pilot_starts_the_deployment_clock(self):
        from unittest.mock import Mock
        import datetime
        import os
        class TestDateTime(datetime.datetime):
            @classmethod
            def now(cls, tz=None):
                return cls(2026, 12, 31, tzinfo=tz)
        runner = stage["main"]
        for consent in ("", "PILOT"):
            clock = Mock(return_value=1800000000)
            deploy, run, reader, build = Mock(), Mock(), Mock(return_value=self.data.__getitem__), Mock()
            times = []
            def dry_run(folder):
                cfg = tomllib.loads((folder/"wrangler.toml").read_text())
                self.assertFalse(cfg["workers_dev"] or cfg["preview_urls"])
                times.append(cfg["vars"]["OTP_PILOT_UNTIL"])
            build.side_effect = dry_run
            def paste(prompt):
                if "D1_READY" in prompt:
                    return self.db
                if "TOKEN_READY" in prompt:
                    reader.assert_not_called()
                    return next(pastes)
                self.assertIn("PILOT", prompt)
                clock.assert_not_called()
                return consent
            pastes = iter(["https://example.invalid/", "", "cfat_" + "x"*46])
            mocks = {"WRANGLER": Path(__file__), "reader": reader, "build": build,
                     "time": Mock(time=clock), "temporary_pilot": deploy, "run_shell": run,
                     "prepare_access": Mock(), "google_ids": lambda: ("a"*32, self.worker, "123456789012")}
            old_mask = os.umask(0o077)
            try:
                with patch.dict(runner.__globals__, mocks), patch("sys.stdin.isatty", return_value=True), \
                        patch("sys.stderr.isatty", return_value=True), patch("getpass.getpass", side_effect=paste), \
                        patch("datetime.datetime", TestDateTime), patch("builtins.print"), warnings.catch_warnings():
                    runner("enroll")
            finally:
                os.umask(old_mask)
            reader.assert_called_once()
            run.assert_called_once()
            self.assertEqual(run.call_args.args[1][-1], "closed")
            self.assertEqual(times[0], "1700000000000")
            if consent:
                clock.assert_called_once()
                deploy.assert_called_once()
                self.assertEqual(times, ["1700000000000", "1800000900000"])
                self.assertEqual(deploy.call_args.args[4][1], times[1])
            else:
                clock.assert_not_called()
                deploy.assert_not_called()
                self.assertEqual(len(times), 1)

    def test_existing_worker_only_and_no_credential_echo(self):
        self.assertEqual(self.review(), self.original)
        for obj, delta in [(self.meta, {"name": "wrong"}), (self.meta, {"id": "c"*32}),
                           (self.meta, {"tail_consumers": [{}]}), (self.settings, {"logpush": True}),
                           (self.settings, {"observability": {"logs": {"enabled": True}}}),
                           (self.url, {"enabled": True}), (self.url, {"previews_enabled": True}),
                           (self.version, {"percentage": 10}), (self.version, {"version_id":"other"}),
                           (self.schedules, {"schedules": [{}]}), (self.bindings[0], {"database_id":"other"}),
                           (self.bindings[1], {"text":"other"}), (self.bindings[2], {"type":"plain_text"})]:
            with self.subTest(delta=delta), patch.dict(obj,delta), self.assertRaises(ValueError):
                self.review()
        self.bindings.append({"type":"r2_bucket","name":"EXTRA"})
        with self.assertRaises(ValueError):
            self.review()

    def activate(self):
        self.provider = ("projects/123456789012/locations/global/workloadIdentityPools/"
                         "ks-otp-staging/providers/cloudflare-otp")
        self.google = {"type":"federated_credential","name":"OTP_GOOGLE_PILOT","provider":"gcp",
                       "workload_identity_provider": self.provider, "service_account": module["EMAIL"],
                       "scopes":["https://www.googleapis.com/auth/identitytoolkit"]}
        self.bindings.extend([
            {"type":"plain_text","name":"FIREBASE_PROJECT_ID","text":"kharchasaathi-main"},
            {"type":"secret_text","name":"FIREBASE_WEB_API_KEY"},
            self.google, {"type":"plain_text","name":"OTP_PILOT_UNTIL","text":self.deployment[1]},
            {"type":"plain_text","name":"OTP_MODE","text":"pilot"}])
        self.version["version_id"]=self.active

    def test_post_deploy_binding_and_mode(self):
        with self.assertRaises(ValueError):
            self.review(True)
        self.activate()
        self.assertEqual(self.review(True), self.active)
        with patch.dict(self.google, {"audience": "https://iam.googleapis.com/" + self.provider}):
            self.assertEqual(self.review(True), self.active)
        for value in ["live","off"]:
            with patch.dict(self.bindings[-1],{"text":value}), self.assertRaises(ValueError):
                self.review(True)
        with patch.dict(self.bindings[-2], {"text":"1700000900001"}), self.assertRaises(ValueError):
            self.review(True)
        for delta in [{"service_account":"other"}, {"audience":"other"}, {"target_url":"other"},
                      {"workload_identity_provider":self.provider+"x"}, {"subject":"other"},
                      {"scopes":[]}, {"scopes":["https://www.googleapis.com/auth/cloud-platform"]}]:
            with self.subTest(delta=delta), patch.dict(self.google,delta), self.assertRaises(ValueError):
                self.review(True)

    def simulate(self, failure="", resume=False, enroll=False):
        self.commands=[]
        def shell(_folder,args,**opts):
            self.commands.append(args)
            if args[1]=="deploy":
                self.activate()
                if enroll:
                    self.bindings.append({"type":"secret_text","name":"OTP_PILOT_ENROLL_KEY"})
                if failure=="unknown":
                    self.google["subject"]="unapproved"
            elif args[1]=="rollback":
                self.assertEqual(args[2:5],[self.original,"--name",self.target])
                self.version["version_id"]=self.original
                del self.bindings[5:]
            elif args[-1] in ("resume","verify","enroll"):
                if failure=="interrupt":
                    raise KeyboardInterrupt
                if failure=="drift":
                    self.version["version_id"]="fa111111-1111-4444-aaaa-111111111111"
                if failure=="cron":
                    self.schedules["schedules"]=[{}]
        helper = stage["temporary_pilot"]
        with patch.dict(helper.__globals__, {"run_shell":shell}), patch("time.time",return_value=1700000000), \
                patch("builtins.print"):
            helper(None,(self.data.__getitem__,self.worker,self.db),{},self.original,self.deployment,
                   "fixture",resume=resume,enroll=enroll)

    def test_enrollment_uses_one_separate_private_session_then_restores(self):
        self.simulate(enroll=True)
        self.assertEqual(self.commands[2][-1],"enroll")
        self.assertEqual(self.review(),self.original)
        with self.assertRaises(ValueError):
            self.simulate(enroll=True,resume=True)
        self.assertEqual(self.commands,[])

    def test_enrollment_requires_an_exclusive_encrypted_binding(self):
        self.activate()
        def enrolling():
            return stage["review"](self.data.__getitem__, self.worker, self.db,
                                   deployment=self.deployment,enroll=True)
        with self.assertRaises(ValueError):
            enrolling()
        self.bindings.append({"type":"plain_text","name":"OTP_PILOT_ENROLL_KEY"})
        with self.assertRaises(ValueError):
            enrolling()
        self.bindings[-1]["type"]="secret_text"
        self.assertEqual(enrolling(),self.active)
        with self.assertRaises(ValueError):
            self.review(True)

    def test_private_session_restores_the_original_and_confirms_default_denial(self):
        self.simulate()
        self.assertEqual([x[1] if x[0]==stage["WRANGLER"] else x[-1] for x in self.commands],
                         ["deploy","ready","verify","rollback","closed"])
        self.assertEqual(self.review(),self.original)

    def test_recovery_can_only_invoke_no_send_client(self):
        self.simulate(resume=True)
        self.assertEqual(self.commands[2][-1],"resume")
        self.assertEqual(self.review(),self.original)

    def test_terminal_interruption_closes_the_session(self):
        with self.assertRaises(KeyboardInterrupt):
            self.simulate("interrupt")
        self.assertEqual(self.commands[-1][-1],"closed")
        self.assertEqual(self.review(),self.original)

    def test_stop_before_overwriting_external_deployment_or_schedule(self):
        for failure in ["unknown","drift","cron"]:
            with self.subTest(failure=failure), self.assertRaises(ValueError):
                self.setUp()
                self.simulate(failure)
            self.assertFalse(any("rollback" in cmd for cmd in self.commands))

    def test_short_remaining_window_cannot_deploy(self):
        self.deployment = (self.deployment[0], "1700000300000")
        with self.assertRaises(ValueError):
            self.simulate()
        self.assertEqual(self.commands,[])

    def test_private_build_copies_only_the_staging_dependencies(self):
        with TemporaryDirectory() as tmp, patch("builtins.print"):
            stage["make_config"](Path(tmp),"a"*32,"123456789012",self.db,pilot=True)
            self.assertEqual({p.name for p in (Path(tmp)/"src").iterdir()},
                             {"challenges.js","index.js","staging.js"})
            current=tomllib.loads((Path(tmp)/"wrangler.toml").read_text())
            self.assertEqual(current["main"],"src/staging.js")
            self.assertEqual(current["vars"]["OTP_MODE"],"pilot")
            self.assertFalse(current["observability"]["enabled"])
            self.assertFalse({"route","routes","triggers"} & current.keys())


if __name__ == "__main__":
    unittest.main()
