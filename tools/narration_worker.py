"""Local worker for Vietnamese/English destination narration.

The worker intentionally keeps provider secrets out of the frontend. It reads a
Firestore queue, translates through the native Google Gemini API,
generates MP3 files with edge-tts, uploads them to signed Cloudinary storage,
and removes temporary files when each item finishes.

Run examples:
    python tools/narration_worker.py --once --limit 1
    python tools/narration_worker.py --retry-errors --limit 10
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import logging
import os
import re
import subprocess
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Iterable, TypeVar
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen


LOG = logging.getLogger("narration-worker")
TRANSIENT_HTTP = {408, 409, 425, 429, 500, 502, 503, 504}
TRUNCATED_STOP_REASONS = {"MAX_TOKENS", "max_tokens", "length"}
DEFAULT_USER_AGENT = "quang-ngai-go-narration-worker/1.0"
T = TypeVar("T")


class WorkerError(RuntimeError):
    """A safe, user-facing worker error without secrets."""


class GatewayError(WorkerError):
    def __init__(self, message: str, *, status: int | None = None, transient: bool = False):
        super().__init__(message)
        self.status = status
        self.transient = transient


def _text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


def _sha256(parts: Iterable[str]) -> str:
    # JSON encoding provides unambiguous separators and Unicode handling.
    payload = json.dumps(list(parts), ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def content_hash(vi_text: str, vi_voice: str, en_voice: str, gemini_model: str) -> str:
    """Hash the full narration configuration requested by the data contract."""
    return _sha256((_text(vi_text), _text(vi_voice), _text(en_voice), _text(gemini_model)))


def vi_audio_hash(vi_text: str, vi_voice: str) -> str:
    return _sha256((_text(vi_text), _text(vi_voice)))


def en_content_hash(en_text: str, en_voice: str) -> str:
    return _sha256((_text(en_text), _text(en_voice)))


def translation_hash(vi_text: str, gemini_model: str) -> str:
    return _sha256((_text(vi_text), _text(gemini_model)))


def normalize_place_data(data: dict[str, Any]) -> dict[str, Any]:
    """Return a copy with new narration fields populated from legacy aliases."""
    result = dict(data)
    result["vi_text"] = _text(result.get("vi_text")) or _text(result.get("transcript"))
    result["en_text"] = _text(result.get("en_text")) or _text(result.get("transcriptEn"))
    result["vi_audio"] = result.get("vi_audio") or result.get("audioUrl")
    result["en_audio"] = result.get("en_audio") or result.get("audioUrlEn")
    return result


def should_generate(current_hash: str, saved_hash: str, audio_url: Any) -> bool:
    return not (current_hash and current_hash == _text(saved_hash) and _text(audio_url))


def _clean_model_text(value: str) -> str:
    value = value.strip()
    value = re.sub(r"^```(?:text|markdown)?\s*", "", value, flags=re.IGNORECASE)
    value = re.sub(r"\s*```$", "", value)
    try:
        parsed = json.loads(value)
    except json.JSONDecodeError:
        return value.strip()
    if isinstance(parsed, str):
        return parsed.strip()
    if isinstance(parsed, dict):
        for key in ("translation", "en_text", "text", "output"):
            if isinstance(parsed.get(key), str) and parsed[key].strip():
                return parsed[key].strip()
    return value.strip()


@dataclass(frozen=True)
class Config:
    project_id: str
    collection: str
    gemini_key: str
    gemini_base_url: str
    gemini_model: str
    vi_voice: str
    en_voice: str
    audio_output_dir: Path
    cloudinary_folder: str
    max_retries: int
    retry_delay: float
    processing_timeout: int
    request_timeout: int

    @classmethod
    def from_env(cls) -> "Config":
        try:
            from dotenv import load_dotenv

            env_file = os.getenv("NARRATION_ENV_FILE", ".env.worker")
            if Path(env_file).is_file():
                load_dotenv(env_file, override=False)
            load_dotenv(override=False)
        except ImportError:
            pass
        base = os.getenv(
            "GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta"
        ).strip().rstrip("/")
        return cls(
            project_id=os.getenv("FIREBASE_PROJECT_ID", os.getenv("GCLOUD_PROJECT", "")).strip(),
            collection=os.getenv("NARRATION_COLLECTION", "places").strip() or "places",
            gemini_key=os.getenv("GEMINI_API_KEY", "").strip(),
            gemini_base_url=base,
            gemini_model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip(),
            vi_voice=os.getenv("EDGE_TTS_VI_VOICE", "vi-VN-HoaiMyNeural").strip(),
            en_voice=os.getenv("EDGE_TTS_EN_VOICE", "en-US-AriaNeural").strip(),
            audio_output_dir=Path(os.getenv("AUDIO_OUTPUT_DIR", ".tmp/narration-audio")),
            cloudinary_folder=os.getenv("CLOUDINARY_AUDIO_FOLDER", "quang-ngai-go/narration").strip(),
            max_retries=min(3, max(1, int(os.getenv("NARRATION_MAX_RETRIES", "3")))),
            retry_delay=max(0.0, float(os.getenv("NARRATION_RETRY_DELAY_SECONDS", "3"))),
            processing_timeout=max(60, int(os.getenv("NARRATION_PROCESSING_TIMEOUT_SECONDS", "900"))),
            request_timeout=max(5, int(os.getenv("GEMINI_REQUEST_TIMEOUT_SECONDS", "45"))),
        )

    def validate(self) -> None:
        missing = []
        for name, value in (
            ("FIREBASE_PROJECT_ID", self.project_id),
            ("GEMINI_API_KEY", self.gemini_key),
            ("GEMINI_MODEL", self.gemini_model),
            ("EDGE_TTS_VI_VOICE", self.vi_voice),
            ("EDGE_TTS_EN_VOICE", self.en_voice),
            ("CLOUDINARY_CLOUD_NAME", os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()),
            ("CLOUDINARY_API_KEY", os.getenv("CLOUDINARY_API_KEY", "").strip()),
            ("CLOUDINARY_API_SECRET", os.getenv("CLOUDINARY_API_SECRET", "").strip()),
        ):
            if not value:
                missing.append(name)
        if missing:
            raise WorkerError("Thiếu cấu hình worker: " + ", ".join(missing))


def _retry(operation: Callable[[], T], *, attempts: int, delay: float, label: str) -> T:
    last: Exception | None = None
    for attempt in range(1, attempts + 1):
        try:
            return operation()
        except Exception as exc:  # operation decides which errors are retryable
            last = exc
            retryable = isinstance(exc, GatewayError) and exc.transient
            retryable = retryable or isinstance(exc, (TimeoutError, URLError, ConnectionError))
            if not retryable or attempt >= attempts:
                raise
            wait = delay * (2 ** (attempt - 1))
            LOG.warning("%s lỗi lần %d/%d; thử lại sau %.1fs: %s", label, attempt, attempts, wait, exc)
            time.sleep(wait)
    assert last is not None
    raise last


def _gemini_url(config: Config, model: str) -> str:
    normalized_model = _text(model).removeprefix("models/")
    return f"{config.gemini_base_url}/models/{quote(normalized_model, safe='-._~')}:generateContent"


def translate_text(config: Config, vi_text: str, model: str | None = None) -> str:
    system_prompt = (
        "You are a careful Vietnamese-to-English travel audio-guide translator. "
        "Translate naturally for spoken narration: use clear, coherent sentences, "
        "comfortable pacing, commas and full stops. Preserve Vietnamese proper names, "
        "place names, people, landmarks, dishes, and local specialities. Add a short "
        "explanation only when a listener needs it. Do not invent facts. Return only "
        "the English narration, with no heading, quotation marks, markdown, or commentary."
    )
    user_prompt = "Translate this Vietnamese narration into natural spoken English:\n\n" + vi_text
    selected_model = _text(model) or config.gemini_model
    body = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {"maxOutputTokens": 4000, "temperature": 0.3},
    }

    def call() -> str:
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": DEFAULT_USER_AGENT,
            "x-goog-api-key": config.gemini_key,
        }
        request = Request(
            _gemini_url(config, selected_model),
            data=json.dumps(body).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        try:
            with urlopen(request, timeout=config.request_timeout) as response:
                raw = response.read().decode("utf-8", errors="replace")
        except HTTPError as exc:
            raw = exc.read().decode("utf-8", errors="replace")
            if config.gemini_key:
                raw = raw.replace(config.gemini_key, "[REDACTED]")
            raw = raw[:500]
            transient = exc.code in TRANSIENT_HTTP
            LOG.error("Gemini API HTTP %s: %s", exc.code, raw)
            if exc.code in {400, 401, 403}:
                detail = "Kiểm tra GEMINI_API_KEY, GEMINI_MODEL và quyền truy cập Gemini API trong .env.worker."
                if raw:
                    detail += f" Chi tiết: {raw}"
                raise GatewayError(f"Gemini API HTTP {exc.code}: {detail}", status=exc.code, transient=False) from exc
            raise GatewayError(f"Gemini API HTTP {exc.code}: {raw}", status=exc.code, transient=transient) from exc
        except (URLError, TimeoutError) as exc:
            raise GatewayError(f"Không kết nối được Gemini API: {exc}", transient=True) from exc
        try:
            result = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise GatewayError("Gemini API trả JSON không hợp lệ.", transient=False) from exc
        if not isinstance(result, dict):
            raise GatewayError("Gemini API trả cấu trúc phản hồi không hợp lệ.", transient=False)
        feedback = result.get("promptFeedback")
        if isinstance(feedback, dict) and feedback.get("blockReason"):
            raise GatewayError(f"Gemini API chặn yêu cầu dịch: {feedback['blockReason']}.", transient=False)
        candidates = result.get("candidates", [])
        candidate = candidates[0] if isinstance(candidates, list) and candidates and isinstance(candidates[0], dict) else {}
        stop_reason = _text(candidate.get("finishReason"))
        if stop_reason in TRUNCATED_STOP_REASONS:
            raise GatewayError("Gemini API trả bản dịch chưa hoàn chỉnh do vượt giới hạn token.", transient=False)
        if stop_reason and stop_reason != "STOP":
            raise GatewayError(f"Gemini API không hoàn tất bản dịch ({stop_reason}).", transient=False)
        content = candidate.get("content", {})
        parts = content.get("parts", []) if isinstance(content, dict) else []
        if not isinstance(parts, list):
            raise GatewayError("Gemini API trả cấu trúc nội dung không hợp lệ.", transient=False)
        value = "".join(
            p["text"] for p in parts
            if isinstance(p, dict) and isinstance(p.get("text"), str) and not p.get("thought")
        )
        text = _clean_model_text(value) if isinstance(value, str) else ""
        if not text:
            error = result.get("error", {})
            detail = error.get("message") if isinstance(error, dict) else ""
            reason = f" ({stop_reason})" if stop_reason else ""
            raise GatewayError(f"Gemini API không trả nội dung dịch{reason}{': ' + detail if detail else '.'}", transient=False)
        return text

    return _retry(call, attempts=config.max_retries, delay=config.retry_delay, label="Gemini API")


def generate_mp3(text: str, voice: str, output: Path, config: Config) -> None:
    if not text.strip():
        raise WorkerError("Không thể tạo audio từ nội dung trống.")
    output.parent.mkdir(parents=True, exist_ok=True)

    def call() -> None:
        try:
            import edge_tts

            asyncio.run(edge_tts.Communicate(text, voice).save(str(output)))
        except ImportError:
            command = [sys.executable, "-m", "edge_tts", "--voice", voice, "--text", text, "--write-media", str(output)]
            completed = subprocess.run(command, capture_output=True, text=True, timeout=config.request_timeout)
            if completed.returncode:
                raise WorkerError((completed.stderr or completed.stdout or "edge-tts failed")[-500:])
        except WorkerError:
            raise
        except Exception as exc:
            raise GatewayError(f"edge-tts lỗi tạm thời: {exc}", transient=True) from exc
        if not output.exists() or output.stat().st_size == 0:
            raise WorkerError("edge-tts không tạo được file MP3.")

    _retry(call, attempts=config.max_retries, delay=config.retry_delay, label=f"edge-tts {voice}")


def upload_cloudinary(path: Path, public_id: str, folder: str) -> str:
    try:
        import cloudinary
        import cloudinary.uploader
    except ImportError as exc:
        raise WorkerError("Thiếu package cloudinary. Hãy chạy pip install -r requirements.txt.") from exc
    cloudinary.config(
        cloud_name=os.environ["CLOUDINARY_CLOUD_NAME"].strip(),
        api_key=os.environ["CLOUDINARY_API_KEY"].strip(),
        api_secret=os.environ["CLOUDINARY_API_SECRET"].strip(),
        secure=True,
    )
    result = cloudinary.uploader.upload(
        str(path), resource_type="video", folder=folder, public_id=public_id, overwrite=True, type="upload"
    )
    url = result.get("secure_url")
    if not isinstance(url, str) or not url.startswith("https://"):
        raise WorkerError("Cloudinary không trả về secure_url hợp lệ.")
    return url


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _is_stale(value: Any, timeout: int) -> bool:
    if isinstance(value, datetime):
        started = value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return _now() - started > timedelta(seconds=timeout)
    return False


def claim_document(db: Any, ref: Any, *, retry_errors: bool, timeout: int) -> dict[str, Any] | None:
    from firebase_admin import firestore

    transaction = db.transaction()

    @firestore.transactional
    def claim(tx: Any) -> dict[str, Any] | None:
        snapshot = ref.get(transaction=tx)
        if not snapshot.exists:
            return None
        data = normalize_place_data(snapshot.to_dict() or {})
        status = data.get("narration_status", "pending" if data.get("vi_text") else "done")
        eligible = status == "pending" or (retry_errors and status == "error")
        if status == "processing" and _is_stale(data.get("processing_started_at"), timeout):
            eligible = True
        if not eligible:
            return None
        tx.update(ref, {"narration_status": "processing", "processing_started_at": _now(), "error_msg": ""})
        return data

    return claim(transaction)


def process_document(db: Any, ref: Any, data: dict[str, Any], config: Config) -> None:
    vi_text = _text(data.get("vi_text"))
    if not vi_text:
        raise WorkerError("vi_text đang trống.")
    en_text = _text(data.get("en_text"))
    vi_voice = _text(data.get("vi_voice")) or config.vi_voice
    en_voice = _text(data.get("en_voice")) or config.en_voice
    model = _text(data.get("gemini_model")) or config.gemini_model
    full_hash = content_hash(vi_text, vi_voice, en_voice, model)
    current_vi_hash = vi_audio_hash(vi_text, vi_voice)
    current_translation_hash = translation_hash(vi_text, model)
    source = _text(data.get("en_text_source")) or "manual"

    if not en_text or (source == "generated" and data.get("translation_hash") != current_translation_hash):
        translated = translate_text(config, vi_text, model=model)
        en_text = translated
        source = "generated"

    output_dir = config.audio_output_dir
    safe_id = re.sub(r"[^A-Za-z0-9_.-]", "_", ref.id)
    vi_path = output_dir / f"{safe_id}-vi.mp3"
    en_path = output_dir / f"{safe_id}-en.mp3"
    vi_url = data.get("vi_audio") or data.get("audioUrl")
    en_url = data.get("en_audio") or data.get("audioUrlEn")
    try:
        if should_generate(current_vi_hash, data.get("vi_audio_hash", ""), vi_url):
            generate_mp3(vi_text, vi_voice, vi_path, config)
            vi_url = upload_cloudinary(vi_path, f"{safe_id}-vi", config.cloudinary_folder)
        new_en_hash = en_content_hash(en_text, en_voice)
        if should_generate(new_en_hash, data.get("en_content_hash", ""), en_url):
            generate_mp3(en_text, en_voice, en_path, config)
            en_url = upload_cloudinary(en_path, f"{safe_id}-en", config.cloudinary_folder)
    finally:
        for path in (vi_path, en_path):
            try:
                path.unlink(missing_ok=True)
            except OSError:
                LOG.warning("Không xóa được file tạm %s", path)

    from firebase_admin import firestore

    db.collection(config.collection).document(ref.id).update({
        "vi_text": vi_text,
        "en_text": en_text,
        "vi_audio": vi_url,
        "en_audio": en_url,
        "transcript": vi_text,
        "transcriptEn": en_text,
        "audioUrl": vi_url,
        "audioUrlEn": en_url,
        "vi_voice": vi_voice,
        "en_voice": en_voice,
        "gemini_model": model,
        "content_hash": full_hash,
        "vi_audio_hash": current_vi_hash,
        "translation_hash": current_translation_hash,
        "en_content_hash": en_content_hash(en_text, en_voice),
        "en_text_source": source,
        "narration_status": "done",
        "error_msg": "",
        "processed_at": _now(),
        "processing_started_at": None,
        "attempt_count": int(data.get("attempt_count") or 0) + 1,
    })


def mark_error(db: Any, ref: Any, error: Exception, data: dict[str, Any], collection: str) -> None:
    message = str(error).strip() or error.__class__.__name__
    db.collection(collection).document(ref.id).update({
        "narration_status": "error",
        "error_msg": message[-1000:],
        "attempt_count": int(data.get("attempt_count") or 0) + 1,
        "processing_started_at": None,
    })


def get_firestore() -> Any:
    try:
        import firebase_admin
        from firebase_admin import firestore
    except ImportError as exc:
        raise WorkerError("Thiếu firebase-admin. Hãy chạy pip install -r requirements.txt.") from exc
    try:
        app = firebase_admin.get_app()
    except ValueError:
        project_id = os.getenv("FIREBASE_PROJECT_ID") or os.getenv("GCLOUD_PROJECT")
        options = {"projectId": project_id} if project_id else None
        app = firebase_admin.initialize_app(options=options)
    return firestore.client(app)


def run(config: Config, *, once: bool, limit: int, retry_errors: bool, poll_seconds: int) -> tuple[int, int]:
    config.validate()
    db = get_firestore()
    LOG.info("Worker bắt đầu: project=%s, collection=%s, model=%s, chế độ=%s",
             config.project_id, config.collection, config.gemini_model, "một lượt" if once else "liên tục")
    processed = 0
    failed = 0
    while True:
        for snapshot in db.collection(config.collection).stream():
            if limit and processed >= limit:
                return processed, failed
            data = snapshot.to_dict() or {}
            status = data.get("narration_status", "pending" if data.get("vi_text") or data.get("transcript") else "done")
            stale_processing = status == "processing" and _is_stale(data.get("processing_started_at"), config.processing_timeout)
            allowed = ({"pending", "error"} if retry_errors else {"pending"}) | ({"processing"} if stale_processing else set())
            if status not in allowed:
                continue
            ref = db.collection(config.collection).document(snapshot.id)
            claimed = claim_document(db, ref, retry_errors=retry_errors, timeout=config.processing_timeout)
            if claimed is None:
                continue
            try:
                LOG.info("Đang xử lý places/%s", snapshot.id)
                process_document(db, ref, claimed, config)
                LOG.info("Hoàn tất places/%s", snapshot.id)
            except Exception as exc:
                LOG.exception("Lỗi places/%s", snapshot.id)
                mark_error(db, ref, exc, claimed, config.collection)
                failed += 1
            processed += 1
        if once or (limit and processed >= limit):
            return processed, failed
        time.sleep(max(1, poll_seconds))


def main() -> int:
    parser = argparse.ArgumentParser(description="Process multilingual destination narration queue.")
    parser.add_argument("--once", action="store_true", help="Process the current queue once and exit.")
    parser.add_argument("--limit", type=int, default=0, help="Maximum number of records; 0 means no limit.")
    parser.add_argument("--retry-errors", action="store_true", help="Also claim records with narration_status=error.")
    parser.add_argument("--poll-seconds", type=int, default=15)
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    try:
        config = Config.from_env()
        processed, failed = run(
            config,
            once=args.once,
            limit=max(0, args.limit),
            retry_errors=args.retry_errors,
            poll_seconds=args.poll_seconds,
        )
        if failed:
            LOG.error("Worker xử lý %d mục, có %d mục lỗi.", processed, failed)
            return 1
        LOG.info("Worker xử lý thành công %d mục.", processed)
        return 0
    except Exception as exc:
        LOG.error("Worker dừng: %s", exc)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())