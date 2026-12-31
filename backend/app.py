from collections import defaultdict, deque
import logging
import os
import threading
import time
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge

from services.ai_service import AiServiceError, StudyAiService
from services.pdf_service import MAX_PDF_BYTES, PdfValidationError, validate_and_extract_pdf

# Load environment variables from backend/.env
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

if not logging.getLogger().handlers:
    logging.basicConfig(
        level=getattr(logging, os.getenv("LOG_LEVEL", "INFO").upper(), logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )


class SlidingWindowRateLimiter:
    """Lightweight per-IP rate limiter to protect AI routes from bursts."""

    def __init__(self, max_requests: int, window_seconds: int = 60):
        self.max_requests = max(1, max_requests)
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            queue = self._hits[key]
            while queue and queue[0] < cutoff:
                queue.popleft()
            if len(queue) >= self.max_requests:
                return False
            queue.append(now)
            return True


def create_app(ai_service: StudyAiService | None = None) -> Flask:
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = MAX_PDF_BYTES + (256 * 1024)

    raw_origins = os.getenv("CORS_ORIGINS", "*").strip()
    origins: str | list[str] = (
        "*"
        if raw_origins == "*" or not raw_origins
        else [o.strip() for o in raw_origins.split(",") if o.strip()]
    )
    CORS(app, resources={r"/*": {"origins": origins}})

    service = ai_service or StudyAiService()
    rate_limit = int(os.getenv("RATE_LIMIT_PER_MINUTE", "30"))
    limiter = SlidingWindowRateLimiter(max_requests=rate_limit, window_seconds=60)

    def _client_key() -> str:
        forwarded = request.headers.get("X-Forwarded-For", "")
        if forwarded:
            return forwarded.split(",")[0].strip()
        return request.remote_addr or "local"

    def _enforce_rate_limit():
        if not limiter.allow(_client_key()):
            return (
                jsonify(
                    {
                        "error": "Too many requests. Please pause briefly before sending another AI request."
                    }
                ),
                429,
            )
        return None

    @app.errorhandler(RequestEntityTooLarge)
    def handle_file_too_large(_error):
        return jsonify({"error": "Uploaded file exceeds the 15 MB limit."}), 413

    @app.errorhandler(404)
    def handle_not_found(_error):
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(500)
    def handle_internal_error(_error):
        return jsonify({"error": "An unexpected server error occurred."}), 500

    @app.route("/", methods=["GET"])
    def home():
        return jsonify({"message": "StudyMate backend is running! 🎓"})

    @app.route("/health", methods=["GET"])
    def health():
        status_messages = {
            "unconfigured": "StudyMate 2.0 backend is running, but AI credentials are not configured.",
            "configured_unverified": "StudyMate 2.0 backend is running. AI credentials are configured; live generation is not yet verified.",
            "available": "StudyMate 2.0 backend is running and AI generation is verified.",
            "degraded": "StudyMate 2.0 backend is running, but recent AI requests encountered an upstream issue.",
        }
        ai_status = service.ai_status
        return jsonify(
            {
                "status": "ok",
                "version": "2.0",
                "ai_configured": service.is_configured,
                "ai_verified": service.ai_verified,
                "ai_status": ai_status,
                "last_ai_error_category": service.last_error_category,
                "model": service.model,
                "message": status_messages.get(ai_status, "StudyMate 2.0 backend is running."),
            }
        )

    @app.route("/extract", methods=["POST"])
    def extract():
        if "file" not in request.files:
            return jsonify({"error": "Please upload a PDF file."}), 400

        file = request.files["file"]
        try:
            extracted = validate_and_extract_pdf(file.stream, file.filename or "")
            return jsonify(
                {
                    "success": True,
                    "fileName": extracted.file_name,
                    "pageCount": extracted.page_count,
                    "charCount": extracted.char_count,
                    "truncated": extracted.truncated,
                    "text": extracted.text,
                }
            )
        except PdfValidationError as exc:
            return jsonify({"error": str(exc)}), 400

    @app.route("/summarize", methods=["POST"])
    def summarize():
        limited = _enforce_rate_limit()
        if limited:
            return limited

        extracted_text = ""
        page_count = 0
        truncated = False
        title = ""

        if "file" in request.files:
            file = request.files["file"]
            title = (request.form.get("title") or file.filename or "").strip()
            try:
                extracted = validate_and_extract_pdf(file.stream, file.filename or "")
                extracted_text = extracted.text
                page_count = extracted.page_count
                truncated = extracted.truncated
            except PdfValidationError as exc:
                return jsonify({"error": str(exc)}), 400
        elif request.is_json:
            payload = request.get_json(silent=True) or {}
            extracted_text = str(payload.get("text") or "").strip()
            title = str(payload.get("title") or "").strip()
            if not extracted_text:
                return jsonify({"error": "Please provide a PDF file or study text."}), 400
            truncated = len(extracted_text) > 50_000
            extracted_text = extracted_text[:50_000]
        else:
            return jsonify({"error": "Please upload a PDF file."}), 400

        try:
            sections, raw_summary = service.summarize(extracted_text, title=title)
            return jsonify(
                {
                    "success": True,
                    "summary": raw_summary,
                    "sections": sections,
                    "extractedText": extracted_text,
                    "pageCount": page_count,
                    "truncated": truncated,
                }
            )
        except AiServiceError as exc:
            return jsonify({"error": str(exc)}), exc.status_code

    @app.route("/ask", methods=["POST"])
    def ask():
        limited = _enforce_rate_limit()
        if limited:
            return limited

        payload = request.get_json(silent=True) or {}
        text = str(payload.get("text") or "")
        question = str(payload.get("question") or "")
        mode = str(payload.get("mode") or "qa")
        title = str(payload.get("title") or "")

        try:
            result = service.ask_document(text=text, question=question, mode=mode, title=title)
            return jsonify({"success": True, **result})
        except AiServiceError as exc:
            return jsonify({"error": str(exc)}), exc.status_code

    @app.route("/generate-flashcards", methods=["POST"])
    def generate_flashcards():
        limited = _enforce_rate_limit()
        if limited:
            return limited

        payload = request.get_json(silent=True) or {}
        text = str(payload.get("text") or "")
        title = str(payload.get("title") or "")
        try:
            count = int(payload.get("count", 8))
        except (TypeError, ValueError):
            count = 8

        try:
            cards = service.generate_flashcards(text=text, title=title, count=count)
            return jsonify({"success": True, "flashcards": cards})
        except AiServiceError as exc:
            return jsonify({"error": str(exc)}), exc.status_code

    @app.route("/generate-quiz", methods=["POST"])
    def generate_quiz():
        limited = _enforce_rate_limit()
        if limited:
            return limited

        payload = request.get_json(silent=True) or {}
        text = str(payload.get("text") or "")
        topic = str(payload.get("topic") or "")
        title = str(payload.get("title") or "")
        try:
            count = int(payload.get("count", 5))
        except (TypeError, ValueError):
            count = 5

        try:
            questions = service.generate_quiz(text=text, topic=topic, title=title, count=count)
            return jsonify({"success": True, "questions": questions})
        except AiServiceError as exc:
            return jsonify({"error": str(exc)}), exc.status_code

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=os.getenv("FLASK_DEBUG", "false").lower() == "true")
