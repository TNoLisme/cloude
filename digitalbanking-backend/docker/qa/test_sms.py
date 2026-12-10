"""Isolated HTTP tests for the synthetic QA SMS mailbox."""
import importlib.util
import json
from pathlib import Path
import threading
import unittest
from unittest.mock import patch
import urllib.error
import urllib.request


class QaSmsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with patch.dict("os.environ", {"QA_SMS_TOKEN": "synthetic-test-mailbox-token"}):
            spec = importlib.util.spec_from_file_location("qa_sms_test_target", Path(__file__).with_name("sms.py"))
            cls.sms = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(cls.sms)
        cls.server = cls.sms.http.server.ThreadingHTTPServer(("127.0.0.1", 0), cls.sms.Mailbox)
        cls.worker = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.worker.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.worker.join(timeout=5)

    def test_third_customer_receives_otp_only_through_authenticated_mailbox(self):
        request = urllib.request.Request(self.base + "/messages", method="POST",
            headers={"Content-Type": "application/json", "Idempotency-Key": "third-customer-fixture"},
            data=json.dumps({"type": "OTP", "destination": "0900000013", "otp": "111111"}).encode())
        with urllib.request.urlopen(request) as response:
            self.assertEqual(response.status, 204)
        request = urllib.request.Request(self.base + "/messages?destination=0900000013",
            headers={"X-QA-SMS-Token": "synthetic-test-mailbox-token"})
        with urllib.request.urlopen(request) as response:
            self.assertEqual(len(json.load(response)), 1)
        with self.assertRaises(urllib.error.HTTPError) as failure:
            urllib.request.urlopen(self.base + "/messages?destination=0900000013")
        self.assertEqual(failure.exception.code, 403)

    def test_non_fixture_destination_is_rejected(self):
        request = urllib.request.Request(self.base + "/messages", method="POST",
            headers={"Content-Type": "application/json"},
            data=json.dumps({"type": "OTP", "destination": "0909999999", "otp": "111111"}).encode())
        with self.assertRaises(urllib.error.HTTPError) as failure:
            urllib.request.urlopen(request)
        self.assertEqual(failure.exception.code, 400)


if __name__ == "__main__":
    unittest.main()
