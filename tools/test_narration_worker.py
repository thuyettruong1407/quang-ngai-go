import json
import io
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parent))
from narration_worker import (
    Config,
    GatewayError,
    content_hash,
    en_content_hash,
    process_document,
    run,
    translate_text,
    vi_audio_hash,
)


class FakeResponse:
    def __init__(self, payload=None):
        self.payload = payload if payload is not None else {
            "candidates": [{
                "content": {"parts": [{"text": "Lý Sơn rises from the sea."}]},
                "finishReason": "STOP",
            }],
        }

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def read(self):
        return json.dumps(self.payload).encode("utf-8")


def config() -> Config:
    return Config(
        project_id="demo",
        collection="places",
        gemini_key="AIza-test",
        gemini_base_url="https://generativelanguage.googleapis.com/v1beta",
        gemini_model="gemini-3.5-flash-lite",
        vi_voice="vi-VN-HoaiMyNeural",
        en_voice="en-US-AriaNeural",
        audio_output_dir=Path(os.path.abspath(".tmp/test-audio")),
        cloudinary_folder="test",
        max_retries=3,
        retry_delay=0,
        processing_timeout=900,
        request_timeout=5,
    )


class NarrationWorkerTest(unittest.TestCase):
    def test_hashes_are_deterministic_and_sensitive(self):
        first = content_hash("Xin chào", "vi-VN-HoaiMyNeural", "en-US-AriaNeural", "gemini-3.5-flash-lite")
        self.assertEqual(first, content_hash("Xin chào", "vi-VN-HoaiMyNeural", "en-US-AriaNeural", "gemini-3.5-flash-lite"))
        self.assertNotEqual(first, content_hash("Xin chào.", "vi-VN-HoaiMyNeural", "en-US-AriaNeural", "gemini-3.5-flash-lite"))
        self.assertNotEqual(en_content_hash("Hello", "en-US-AriaNeural"), en_content_hash("Hello", "en-GB-SoniaNeural"))

    @patch("narration_worker.urlopen", return_value=FakeResponse())
    def test_gemini_api_contract(self, urlopen):
        result = translate_text(config(), "Lý Sơn nổi lên giữa biển.")
        self.assertEqual(result, "Lý Sơn rises from the sea.")
        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent")
        self.assertEqual(request.get_header("X-goog-api-key"), "AIza-test")
        self.assertNotIn(config().gemini_key, request.full_url)
        self.assertIsNone(request.get_header("Anthropic-version"))
        self.assertIsNone(request.get_header("X-api-key"))
        self.assertEqual(request.get_header("User-agent"), "quang-ngai-go-narration-worker/1.0")
        payload = json.loads(request.data)
        self.assertEqual(payload["generationConfig"]["maxOutputTokens"], 4000)
        self.assertEqual(payload["contents"][0]["role"], "user")
        self.assertIn("Lý Sơn", payload["contents"][0]["parts"][0]["text"])

    @patch("narration_worker.urlopen", return_value=FakeResponse())
    def test_document_model_overrides_config_model(self, urlopen):
        translate_text(config(), "Lý Sơn nổi lên giữa biển.", model="document-model")
        self.assertEqual(urlopen.call_args.args[0].full_url, "https://generativelanguage.googleapis.com/v1beta/models/document-model:generateContent")

    @patch("narration_worker.urlopen", return_value=FakeResponse())
    def test_model_resource_prefix_is_normalized(self, urlopen):
        translate_text(config(), "Lý Sơn.", model="models/gemini-3.5-flash-lite")
        self.assertEqual(urlopen.call_args.args[0].full_url,
                         "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent")

    @patch("narration_worker.urlopen", return_value=FakeResponse())
    def test_blank_model_falls_back_to_config(self, urlopen):
        translate_text(config(), "Lý Sơn nổi lên giữa biển.", model="  ")
        self.assertEqual(urlopen.call_args.args[0].full_url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent")

    def test_truncated_gemini_response_is_rejected(self):
        for stop_reason in ("MAX_TOKENS", "max_tokens", "length"):
            with self.subTest(stop_reason=stop_reason), patch(
                "narration_worker.urlopen",
                return_value=FakeResponse({
                    "candidates": [{
                        "content": {"parts": [{"text": "Lý Sơn rises"}]},
                        "finishReason": stop_reason,
                    }],
                }),
            ) as urlopen:
                with self.assertRaisesRegex(GatewayError, "chưa hoàn chỉnh") as caught:
                    translate_text(config(), "Lý Sơn nổi lên giữa biển.")
                self.assertFalse(caught.exception.transient)
                urlopen.assert_called_once()

    @patch("narration_worker.urlopen")
    def test_invalid_api_key_has_actionable_error(self, urlopen):
        response = FakeResponse({"error": "Invalid API key"})
        urlopen.side_effect = HTTPError(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
            400,
            "Unauthorized",
            {},
            response,
        )
        with self.assertRaisesRegex(GatewayError, "GEMINI_API_KEY") as caught:
            translate_text(config(), "Lý Sơn nổi lên giữa biển.")
        self.assertEqual(caught.exception.status, 400)
        self.assertFalse(caught.exception.transient)

    @patch("narration_worker.urlopen", return_value=FakeResponse({
        "candidates": [{
            "content": {"parts": [{"text": "Lý Sơn rises from the sea."}]},
            "finishReason": "STOP",
        }],
    }))
    def test_complete_gemini_response_is_accepted(self, _urlopen):
        self.assertEqual(translate_text(config(), "Lý Sơn nổi lên giữa biển."), "Lý Sơn rises from the sea.")

    def test_process_document_uses_and_saves_document_model(self):
        worker_config = config()
        db = Mock()
        ref = Mock(id="test-place")
        data = {
            "vi_text": "Lý Sơn nổi lên giữa biển.",
            "en_text": "",
            "gemini_model": "document-model",
            "vi_audio": "https://example.invalid/vi.mp3",
            "en_audio": "https://example.invalid/en.mp3",
            "vi_audio_hash": vi_audio_hash("Lý Sơn nổi lên giữa biển.", worker_config.vi_voice),
            "en_content_hash": en_content_hash("Lý Sơn rises from the sea.", worker_config.en_voice),
        }
        with patch("narration_worker.urlopen", return_value=FakeResponse()) as urlopen, patch(
            "narration_worker.generate_mp3"
        ) as generate, patch("narration_worker.upload_cloudinary") as upload, patch.object(
            Path, "unlink"
        ), patch.dict(sys.modules, {"firebase_admin": Mock()}):
            process_document(db, ref, data, worker_config)
        request = urlopen.call_args.args[0]
        saved = db.collection.return_value.document.return_value.update.call_args.args[0]
        self.assertEqual(request.full_url, "https://generativelanguage.googleapis.com/v1beta/models/document-model:generateContent")
        self.assertEqual(saved["gemini_model"], "document-model")
        self.assertEqual(saved["narration_status"], "done")
        generate.assert_not_called()
        upload.assert_not_called()

    def test_truncated_translation_does_not_generate_audio_or_save(self):
        db = Mock()
        with patch("narration_worker.urlopen", return_value=FakeResponse({
            "candidates": [{
                "content": {"parts": [{"text": "Lý Sơn rises"}]},
                "finishReason": "MAX_TOKENS",
            }],
        })), patch("narration_worker.generate_mp3") as generate, patch(
            "narration_worker.upload_cloudinary"
        ) as upload:
            with self.assertRaises(GatewayError):
                process_document(db, Mock(id="test-place"), {"vi_text": "Lý Sơn."}, config())
        generate.assert_not_called()
        upload.assert_not_called()
        db.collection.assert_not_called()

    def test_blocked_and_malformed_responses_are_rejected(self):
        payloads = [
            [], {}, {"candidates": []},
            {"promptFeedback": {"blockReason": "SAFETY"}},
            {"candidates": [{"finishReason": "SAFETY", "content": {"parts": [{"text": "Partial"}]}}]},
            {"candidates": [{"finishReason": "STOP", "content": {"parts": None}}]},
        ]
        for payload in payloads:
            with self.subTest(payload=payload), patch(
                "narration_worker.urlopen", return_value=FakeResponse(payload)
            ):
                with self.assertRaises(GatewayError):
                    translate_text(config(), "Lý Sơn.")

    @patch("narration_worker.urlopen", return_value=FakeResponse({
        "candidates": [{"finishReason": "STOP", "content": {"parts": [
            {"text": "Internal reasoning", "thought": True},
            {"text": "Lý Sơn rises "}, {"text": "from the sea."},
        ]}}],
    }))
    def test_only_translation_text_parts_are_used(self, _urlopen):
        self.assertEqual(translate_text(config(), "Lý Sơn."), "Lý Sơn rises from the sea.")

    @patch("narration_worker.time.sleep")
    @patch("narration_worker.urlopen")
    def test_rate_limit_retries_then_succeeds(self, urlopen, sleep):
        urlopen.side_effect = [HTTPError("https://example.invalid", 429, "Too Many Requests", {},
                                        io.BytesIO(b'{"error":{"status":"RESOURCE_EXHAUSTED"}}')),
                              FakeResponse()]
        self.assertEqual(translate_text(config(), "Lý Sơn."), "Lý Sơn rises from the sea.")
        self.assertEqual(urlopen.call_count, 2)
        sleep.assert_called_once()

    @patch("narration_worker.urlopen")
    def test_http_errors_redact_key(self, urlopen):
        urlopen.side_effect = HTTPError("https://example.invalid", 403, "Forbidden", {},
                                       io.BytesIO(f'API key {config().gemini_key} rejected'.encode()))
        with self.assertLogs("narration-worker", level="ERROR") as logs:
            with self.assertRaises(GatewayError) as caught:
                translate_text(config(), "Lý Sơn.")
        self.assertNotIn(config().gemini_key, str(caught.exception))
        self.assertNotIn(config().gemini_key, " ".join(logs.output))
        self.assertIn("[REDACTED]", str(caught.exception))

    def test_worker_keeps_polling_when_queue_is_empty(self):
        class StopPolling(Exception):
            pass

        db = Mock()
        db.collection.return_value.stream.return_value = []
        worker_config = config()
        with patch("narration_worker.get_firestore", return_value=db), patch.object(
            Config, "validate"
        ), patch("narration_worker.time.sleep", side_effect=StopPolling) as sleep:
            with self.assertRaises(StopPolling):
                run(worker_config, once=False, limit=0, retry_errors=False, poll_seconds=7)
        sleep.assert_called_once_with(7)

    def test_once_exits_without_sleep_when_queue_is_empty(self):
        db = Mock()
        db.collection.return_value.stream.return_value = []
        with patch("narration_worker.get_firestore", return_value=db), patch.object(
            Config, "validate"
        ), patch("narration_worker.time.sleep") as sleep:
            self.assertEqual(run(config(), once=True, limit=0, retry_errors=False, poll_seconds=7), (0, 0))
        sleep.assert_not_called()

    def test_worker_processes_item_added_after_empty_poll_and_stops_at_limit(self):
        db = Mock()
        snapshot = Mock(id="test-place")
        data = {"vi_text": "Lý Sơn.", "narration_status": "pending"}
        snapshot.to_dict.return_value = data
        db.collection.return_value.stream.side_effect = [[], [snapshot]]
        worker_config = config()
        with patch("narration_worker.get_firestore", return_value=db), patch.object(
            Config, "validate"
        ), patch("narration_worker.time.sleep") as sleep, patch(
            "narration_worker.claim_document", return_value=data
        ), patch("narration_worker.process_document") as process:
            result = run(worker_config, once=False, limit=1, retry_errors=False, poll_seconds=7)
        self.assertEqual(result, (1, 0))
        self.assertEqual(db.collection.return_value.stream.call_count, 2)
        sleep.assert_called_once_with(7)
        process.assert_called_once_with(db, db.collection.return_value.document.return_value, data, worker_config)


if __name__ == "__main__":
    unittest.main()