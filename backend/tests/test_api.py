"""Integration & authorization tests for the HTTP JSON API."""

import json
import os
import tempfile
import threading
import time
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from backend.server import create_server


class TestCodeJudgeApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp_dir = tempfile.TemporaryDirectory(prefix="cj_api_test_")
        cls.server = create_server(
            host="127.0.0.1",
            port=0,
            data_dir=cls.tmp_dir.name,
            queue_delay_sec=0.02,
        )
        cls.port = cls.server.server_address[1]
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.tmp_dir.cleanup()

    def _request(self, method, path, body=None, token=None):
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        data = json.dumps(body).encode("utf-8") if body is not None else None
        req = Request(f"{self.base_url}{path}", data=data, headers=headers, method=method)
        try:
            with urlopen(req, timeout=5) as resp:
                return resp.status, json.loads(resp.read().decode("utf-8"))
        except HTTPError as err:
            return err.code, json.loads(err.read().decode("utf-8"))

    def _login(self, role, user_id=None):
        payload = {"role": role}
        if user_id:
            payload["user_id"] = user_id
        status, data = self._request("POST", "/api/auth/select-role", payload)
        self.assertEqual(status, 200)
        return data["token"], data["user"]

    def test_unauthenticated_requests_rejected(self):
        status, _ = self._request("GET", "/api/problems")
        self.assertEqual(status, 401)
        status, _ = self._request("POST", "/api/submissions", {"problem_id": "prob_two_sum", "code": "pass"})
        self.assertEqual(status, 401)

    def test_student_permissions_and_hidden_test_protection(self):
        stud_token, stud_user = self._login("STUDENT", "stud_1")
        self.assertEqual(stud_user["role"], "STUDENT")

        # Student can list published problems without hidden_tests
        status, data = self._request("GET", "/api/problems", token=stud_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(data["problems"]), 8)
        for prob in data["problems"]:
            self.assertTrue(prob["published"])
            self.assertNotIn("hidden_tests", prob)
            self.assertGreater(prob["hidden_test_count"], 0)

        # Student can read problem details without hidden_tests
        status, detail = self._request("GET", "/api/problems/prob_two_sum", token=stud_token)
        self.assertEqual(status, 200)
        self.assertNotIn("hidden_tests", detail["problem"])
        self.assertGreater(len(detail["problem"]["sample_tests"]), 0)

        # Student cannot directly request hidden tests
        status, _ = self._request("GET", "/api/problems/prob_two_sum/tests?type=hidden", token=stud_token)
        self.assertEqual(status, 403)

        # Student cannot create, edit, or delete problems
        status, _ = self._request(
            "POST",
            "/api/problems",
            {
                "title": "Unauthorized",
                "description": "Desc",
                "markdown_statement": "MD",
                "difficulty": "Easy",
                "function_name": "foo",
            },
            token=stud_token,
        )
        self.assertEqual(status, 403)

        status, _ = self._request(
            "PUT",
            "/api/problems/prob_two_sum",
            {"title": "Hacked"},
            token=stud_token,
        )
        self.assertEqual(status, 403)

        status, _ = self._request("DELETE", "/api/problems/prob_two_sum", token=stud_token)
        self.assertEqual(status, 403)

        # Student cannot read another student's private submission
        status, _ = self._request("GET", "/api/submissions/sub_demo_stud2", token=stud_token)
        self.assertEqual(status, 403)

        # Student cannot access instructor dashboard
        status, _ = self._request("GET", "/api/dashboard/instructor", token=stud_token)
        self.assertEqual(status, 403)

    def test_student_submission_execution_and_hidden_redaction(self):
        stud_token, _ = self._login("STUDENT", "stud_1")

        # Submit solution that passes sample tests but fails hidden test (e.g. duplicate values)
        wrong_for_hidden = (
            "def two_sum(nums, target):\n"
            "    for i in range(len(nums)):\n"
            "        for j in range(len(nums)):\n"
            "            if nums[i] + nums[j] == target and i < j:\n"
            "                if nums[i] == nums[j]:\n"
            "                    return [0, 0]  # deliberately wrong on duplicate hidden case\n"
            "                return [i, j]\n"
        )
        status, created = self._request(
            "POST",
            "/api/submissions",
            {"problem_id": "prob_two_sum", "code": wrong_for_hidden},
            token=stud_token,
        )
        self.assertEqual(status, 201)
        sub_id = created["submission"]["id"]

        # Poll until final verdict
        final_data = None
        for _ in range(40):
            s_code, poll = self._request(
                "GET", f"/api/submissions/{sub_id}/status", token=stud_token
            )
            self.assertEqual(s_code, 200)
            if poll["is_final"]:
                final_data = poll
                break
            time.sleep(0.1)

        self.assertIsNotNone(final_data)
        self.assertEqual(final_data["verdict"], "Wrong Answer")

        # Verify hidden test inputs/expected outputs are NEVER exposed to student
        s_code, sub_detail = self._request(
            "GET", f"/api/submissions/{sub_id}", token=stud_token
        )
        self.assertEqual(s_code, 200)
        for tr in sub_detail["submission"]["test_results"]:
            if tr["test_type"] == "hidden":
                self.assertNotIn("input_args", tr)
                self.assertNotIn("expected_output", tr)
                self.assertNotIn("actual_output", tr)
        self.assertNotIn("[[3, 3], 6]", json.dumps(sub_detail))

    def test_instructor_crud_and_submission_review(self):
        inst_token, inst_user = self._login("INSTRUCTOR", "inst_1")
        stud_token, _ = self._login("STUDENT", "stud_2")
        self.assertEqual(inst_user["role"], "INSTRUCTOR")

        # Instructor creates a new unpublished problem with sample + hidden tests
        new_prob = {
            "title": "Square Number",
            "description": "Return n squared.",
            "markdown_statement": "Given integer `n`, return `n * n`.",
            "difficulty": "Easy",
            "tags": ["Math"],
            "function_name": "square",
            "function_signature": "def square(n):",
            "starter_code": "def square(n):\n    pass\n",
            "time_limit": 2.0,
            "published": False,
            "sample_tests": [
                {"input_args": [4], "expected_output": 16, "description": "4^2"}
            ],
            "hidden_tests": [
                {"input_args": [-5], "expected_output": 25, "description": "negative"}
            ],
        }
        status, created = self._request("POST", "/api/problems", new_prob, token=inst_token)
        self.assertEqual(status, 201)
        pid = created["problem"]["id"]

        # Unpublished problem is hidden from students
        status, _ = self._request("GET", f"/api/problems/{pid}", token=stud_token)
        self.assertEqual(status, 404)

        # Publish problem -> visible to students
        status, _ = self._request("POST", f"/api/problems/{pid}/publish", {}, token=inst_token)
        self.assertEqual(status, 200)
        status, stud_prob = self._request("GET", f"/api/problems/{pid}", token=stud_token)
        self.assertEqual(status, 200)
        self.assertEqual(stud_prob["problem"]["title"], "Square Number")

        # Instructor can edit problem
        status, upd = self._request(
            "PUT", f"/api/problems/{pid}", {"title": "Square Integer"}, token=inst_token
        )
        self.assertEqual(status, 200)
        self.assertEqual(upd["problem"]["title"], "Square Integer")

        # Instructor can review all submissions including detailed hidden results
        status, subs_resp = self._request("GET", "/api/submissions", token=inst_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(subs_resp["submissions"]), 5)

        status, dash = self._request("GET", "/api/dashboard/instructor", token=inst_token)
        self.assertEqual(status, 200)
        self.assertIn("stats", dash)

        # Cleanup created problem via DELETE
        status, del_resp = self._request("DELETE", f"/api/problems/{pid}", token=inst_token)
        self.assertEqual(status, 200)
        self.assertTrue(del_resp["deleted"])

    def test_vercel_rewrite_normalization_and_handler(self):
        from http.server import ThreadingHTTPServer
        from api.index import handler as vercel_handler, normalize_vercel_path

        self.assertEqual(
            normalize_vercel_path("/api/index?__cj_path=auth/roles"),
            ("/api/auth/roles", ""),
        )
        self.assertEqual(
            normalize_vercel_path("/api/index?__cj_path=problems&difficulty=Easy"),
            ("/api/problems", "difficulty=Easy"),
        )
        self.assertEqual(
            normalize_vercel_path("/api/auth/roles"),
            ("/api/auth/roles", ""),
        )
        self.assertEqual(
            normalize_vercel_path("/api"),
            ("/api/health", ""),
        )

        srv = ThreadingHTTPServer(("127.0.0.1", 0), vercel_handler)
        port = srv.server_address[1]
        t = threading.Thread(target=srv.serve_forever, daemon=True)
        t.start()
        try:
            with urlopen(f"http://127.0.0.1:{port}/api/index?__cj_path=auth/roles", timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                data = json.loads(resp.read().decode("utf-8"))
                self.assertGreaterEqual(len(data["users"]), 3)
        finally:
            srv.shutdown()
            srv.server_close()

    def test_stateless_signed_token_across_cold_storage_instances(self):
        from backend.auth.auth_manager import AuthManager
        from backend.storage.json_store import JsonStorage

        secret = b"test_shared_deployment_secret_32b"
        with tempfile.TemporaryDirectory() as d1, tempfile.TemporaryDirectory() as d2:
            auth1 = AuthManager(JsonStorage(d1), secret=secret)
            auth2 = AuthManager(JsonStorage(d2), secret=secret)
            login = auth1.select_role("STUDENT", "stud_1")
            user = auth2.authenticate({"Authorization": f"Bearer {login['token']}"})
            self.assertEqual(user["id"], "stud_1")
            self.assertEqual(user["role"], "STUDENT")


if __name__ == "__main__":
    unittest.main()
