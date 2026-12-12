import unittest
from contextlib import nullcontext
from unittest.mock import MagicMock, patch

from app import run_one


class TestProcessing(unittest.TestCase):
    def setUp(self):
        self.conn = MagicMock()
        self.conn.transaction.return_value = nullcontext()
        self.conn.execute.return_value.fetchone.return_value = {"id": "demo"}

    @patch("app.process", return_value=[])
    def test_empty_run_completes(self, process):
        self.assertTrue(run_one(self.conn, None))
        self.assertIn("completed", self.conn.execute.call_args.args[0])

    @patch("app.process", return_value=[{"recording_id": "demo"}])
    def test_insert_before_completion(self, process):
        run_one(self.conn, None)
        calls = self.conn.execute.call_args_list
        self.assertIn("INSERT INTO detections", calls[1].args[0])
        self.assertEqual(calls[1].args[1]["recording_id"], "demo")
        self.assertIn("completed", calls[2].args[0])

    @patch("app.process", side_effect=ValueError("bad GPS"))
    def test_failure(self, process):
        with self.assertLogs(level="ERROR"):
            run_one(self.conn, None)
        self.assertIn("failed", self.conn.execute.call_args.args[0])
