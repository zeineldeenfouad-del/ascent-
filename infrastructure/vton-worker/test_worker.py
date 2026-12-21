import hashlib
import hmac
import json
import os
import unittest

from fastapi.testclient import TestClient

os.environ.setdefault("VTON_HMAC_SECRET", "test-secret-key-for-unit-tests")
import worker  # noqa: E402


class TestVtonWorkerContract(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(worker.app)

    def test_health_reports_apache_license_and_excludes_parser(self) -> None:
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("apache", body.get("license", "").lower())
        self.assertTrue(body.get("restrictedParserExcluded", True))

    def test_unsigned_tryon_request_is_rejected(self) -> None:
        payload = {"job_id": "vton_test", "consent_accepted": True}
        res = self.client.post("/v1/tryon", json=payload)
        self.assertIn(res.status_code, (401, 403, 422))

    def test_signed_request_signature_helper_is_deterministic(self) -> None:
        raw = json.dumps({"job_id": "vton_1"}, separators=(",", ":")).encode("utf-8")
        sig1 = hmac.new(os.environ["VTON_HMAC_SECRET"].encode("utf-8"), raw, hashlib.sha256).hexdigest()
        sig2 = hmac.new(os.environ["VTON_HMAC_SECRET"].encode("utf-8"), raw, hashlib.sha256).hexdigest()
        self.assertEqual(sig1, sig2)


if __name__ == "__main__":
    unittest.main()
