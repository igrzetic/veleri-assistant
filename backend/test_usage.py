import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from backend import chatbot, usage


class UsageTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        database = patch.object(usage, "DATABASE", Path(directory.name) / "usage.db")
        database.start()
        self.addCleanup(database.stop)

    def test_failed_answer_not_counted(self):
        result = {
            "choices": [{"message": {"content": None}, "finish_reason": "length"}],
            "usage": {"total_tokens": 28909, "neurons": 562.85},
        }
        with patch.object(chatbot.requests, "post") as post:
            post.return_value.json.return_value = {"success": True, "result": result}
            with self.assertRaises(chatbot.MissingAnswer):
                chatbot.ask_model("Test")
        totals = usage.daily_usage(chatbot.ACCOUNT_ID)
        self.assertEqual((totals["tokens"], totals["neurons"]), (0, 0))

    def test_partial_answer_retries_with_more_output_space(self):
        partial = {"response": "An unfinished", "finish_reason": "length",
                   "usage": {"total_tokens": 10, "neurons": 1}}
        complete = {"response": "A complete answer.",
                    "usage": {"total_tokens": 30, "neurons": 2}}
        with patch.object(chatbot.requests, "post") as post:
            post.return_value.json.side_effect = [
                {"success": True, "result": partial},
                {"success": True, "result": complete},
            ]
            answer = chatbot.ask_model("Test")
        first, retry = post.call_args_list
        self.assertGreater(retry.kwargs["json"]["max_tokens"], first.kwargs["json"]["max_tokens"])
        self.assertEqual((answer["answer"], answer["api_calls"]), ("A complete answer.", 2))
        self.assertFalse(answer["truncated"])
        totals = usage.daily_usage(chatbot.ACCOUNT_ID)
        self.assertEqual((totals["tokens"], totals["neurons"]), (40, 3))

    def test_two_calls_counted_only_on_success(self):
        first = {"usage": {"total_tokens": 10, "neurons": 1}}
        last = {"usage": {"total_tokens": 30, "neurons": 2}}
        success = {**last, "response": "Answer"}
        with patch.object(chatbot, "request_model", side_effect=[first, last, first, success]), \
             patch.object(chatbot, "parse_calls", return_value=(["doc"], None)), \
             patch.object(chatbot, "read_document", return_value="sample"):
            with self.assertRaises(chatbot.MissingAnswer):
                chatbot.ask_model("Test")
            chatbot.ask_model("Test")
        totals = usage.daily_usage(chatbot.ACCOUNT_ID)
        self.assertEqual((totals["tokens"], totals["neurons"]), (40, 3))

    def test_invalid_neurons_are_not_counted(self):
        for value in (None, True, "2", -1, float("nan"), float("inf")):
            with self.subTest(value=value):
                totals = usage.daily_usage(
                    chatbot.ACCOUNT_ID, {"total_tokens": 0, "neurons": value}
                )
                self.assertEqual(totals["neurons"], 0)
                self.assertTrue(totals["incomplete"])

    def test_limit_status(self):
        import requests
        from backend import main

        response = requests.Response()
        response.status_code = 429
        usage.daily_usage(chatbot.ACCOUNT_ID, {"total_tokens": 25, "neurons": 3})
        with patch.object(chatbot.requests, "post", return_value=response):
            for code, exhausted in [(3040, False), (3036, True)]:
                with patch.object(response, "json", return_value={"errors": [{"code": code}]}):
                    with self.assertRaises(main.HTTPException) as raised:
                        main.chat(main.Question(question="Test"))
                self.assertEqual(raised.exception.status_code, 429)
                self.assertEqual(isinstance(raised.exception.detail, dict), exhausted)
                totals = usage.daily_usage(chatbot.ACCOUNT_ID)
                self.assertEqual(totals["exhausted"], exhausted)
                self.assertEqual((totals["tokens"], totals["neurons"]), (25, 3))

    def test_legacy_allocation_message(self):
        self.assertTrue(chatbot.daily_limit_error({"errors": [{
            "message": "You have used up your daily free allocation of 10,000 neurons."
        }]}))

    def test_limit_blocks_model_before_request(self):
        from backend import main

        totals = usage.daily_usage(chatbot.ACCOUNT_ID, exhausted=True)
        with patch.object(chatbot.requests, "post") as post:
            with self.assertRaises(main.HTTPException) as raised:
                main.chat(main.Question(question="Blocked"))
            post.assert_not_called()
        self.assertEqual(raised.exception.status_code, 429)
        detail = raised.exception.detail
        assert isinstance(detail, dict)
        self.assertEqual(detail, {"code": "daily_limit", "usage": {**totals, "source": "local"}})

    def test_analytics_limit_survives_analytics_outage(self):
        with patch.object(usage, "cloudflare_usage", return_value=(100, 10000)):
            usage.account_usage(chatbot.ACCOUNT_ID, "test")
        self.assertTrue(usage.daily_usage(chatbot.ACCOUNT_ID)["exhausted"])
