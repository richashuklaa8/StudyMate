from io import BytesIO
import json
import logging
import os
import sys
from types import SimpleNamespace

from google.genai import errors as genai_errors

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app
from services.ai_service import (
    DEFAULT_GEMINI_MODEL,
    AiServiceError,
    StudyAiService,
    sanitize_diagnostic_message,
)


def _build_minimal_pdf_bytes(text: str = "StudyMate Sample Lecture Notes") -> bytes:
    """Create a valid minimal single-page PDF with selectable text."""
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET".encode("latin-1")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode("latin-1")
        + stream
        + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]

    buf = BytesIO()
    buf.write(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(buf.tell())
        buf.write(obj)

    xref_pos = buf.tell()
    buf.write(f"xref\n0 {len(offsets)}\n".encode("latin-1"))
    buf.write(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        buf.write(f"{offset:010d} 00000 n \n".encode("latin-1"))

    buf.write(
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "latin-1"
        )
    )
    return buf.getvalue()


class FakeAiService(StudyAiService):
    def __init__(self, configured: bool = True):
        super().__init__(api_key="test-key" if configured else "", model="gemini-3.5-flash-lite")
        self._configured = configured

    @property
    def is_configured(self) -> bool:
        return self._configured

    def summarize(self, text: str, title: str = ""):
        if not self._configured:
            raise AiServiceError("AI study features are unavailable.", 503, "unconfigured")
        sections = {
            "shortOverview": f"Overview for {title or 'material'} ({len(text)} chars).",
            "keyConcepts": ["Concept A: Core definition"],
            "importantPoints": ["Point 1: Main takeaway"],
            "examRevisionFocus": ["Focus 1: Know key terms"],
            "simpleExplanation": "Simple explanation of the topic.",
        }
        self.ai_verified = True
        return sections, "1. 📌 Short Overview\nOverview..."

    def ask_document(self, text: str, question: str, mode: str = "qa", title: str = ""):
        if not question.strip():
            raise AiServiceError("Please enter a question or concept to explore.", 400, "invalid_request")
        self.ai_verified = True
        if "unrelated" in question.lower():
            return {
                "answer": "The document does not contain enough information about this topic.",
                "grounded": False,
                "insufficientContext": True,
            }
        return {
            "answer": f"Grounded answer ({mode}) based on {len(text)} chars.",
            "grounded": True,
            "insufficientContext": False,
        }

    def generate_flashcards(self, text: str, title: str = "", count: int = 8):
        self.ai_verified = True
        return [
            {"front": "What is StudyMate?", "back": "An AI learning workspace.", "hint": "App"}
            for _ in range(min(count, 3))
        ]

    def generate_quiz(self, text: str = "", topic: str = "", title: str = "", count: int = 5):
        self.ai_verified = True
        return [
            {
                "prompt": "Which concept was covered?",
                "options": ["Option A", "Option B", "Option C", "Option D"],
                "correctIndex": 0,
                "explanation": "Option A matches the material.",
                "sourceNote": title or topic,
            }
        ]


def test_health_distinguishes_configuration_from_verified_availability():
    unconfigured = create_app(ai_service=StudyAiService(api_key="")).test_client()
    root = unconfigured.get("/")
    assert root.status_code == 200
    assert "StudyMate backend is running" in root.get_json()["message"]

    health_unconf = unconfigured.get("/health").get_json()
    assert health_unconf["version"] == "2.0"
    assert health_unconf["ai_configured"] is False
    assert health_unconf["ai_verified"] is False
    assert health_unconf["ai_status"] == "unconfigured"
    assert health_unconf["model"] == DEFAULT_GEMINI_MODEL == "gemini-3.5-flash-lite"

    # Key present, before any generation has been verified
    service = StudyAiService(api_key="fake-key-for-unit-test")
    app = create_app(ai_service=service)
    client = app.test_client()

    health_initial = client.get("/health").get_json()
    assert health_initial["ai_configured"] is True
    assert health_initial["ai_verified"] is False
    assert health_initial["ai_status"] == "configured_unverified"


def test_extract_pdf_validation_and_success():
    app = create_app(ai_service=FakeAiService())
    client = app.test_client()

    assert client.post("/extract").status_code == 400

    resp = client.post(
        "/extract",
        data={"file": (BytesIO(b"hello"), "notes.txt")},
        content_type="multipart/form-data",
    )
    assert resp.status_code == 400

    resp = client.post(
        "/extract",
        data={"file": (BytesIO(b"not really a pdf"), "fake.pdf")},
        content_type="multipart/form-data",
    )
    assert resp.status_code == 400

    resp = client.post(
        "/extract",
        data={"file": (BytesIO(b"%PDF-1.4\ncorrupted"), "broken.pdf")},
        content_type="multipart/form-data",
    )
    assert resp.status_code == 400

    pdf_bytes = _build_minimal_pdf_bytes("Quantum Mechanics Lecture 1")
    resp = client.post(
        "/extract",
        data={"file": (BytesIO(pdf_bytes), "lecture1.pdf")},
        content_type="multipart/form-data",
    )
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["success"] is True
    assert data["pageCount"] == 1
    assert "Quantum Mechanics Lecture 1" in data["text"]


def test_summarize_pdf_and_json_and_missing_key():
    app = create_app(ai_service=FakeAiService(configured=True))
    client = app.test_client()

    pdf_bytes = _build_minimal_pdf_bytes("Thermodynamics First Law")
    resp = client.post(
        "/summarize",
        data={"file": (BytesIO(pdf_bytes), "thermo.pdf")},
        content_type="multipart/form-data",
    )
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["success"] is True
    assert "summary" in data
    assert data["sections"]["shortOverview"].startswith("Overview for")
    assert "Thermodynamics First Law" in data["extractedText"]

    resp_json = client.post(
        "/summarize",
        json={"text": "Mitochondria generate ATP via oxidative phosphorylation.", "title": "Bio"},
    )
    assert resp_json.status_code == 200
    assert resp_json.get_json()["sections"]["keyConcepts"]

    unconfigured = create_app(ai_service=FakeAiService(configured=False)).test_client()
    resp_503 = unconfigured.post("/summarize", json={"text": "Sample text"})
    assert resp_503.status_code == 503
    assert "GEMINI_API_KEY" not in resp_503.get_json()["error"]


def test_ask_flashcards_and_quiz_endpoints():
    app = create_app(ai_service=FakeAiService(configured=True))
    client = app.test_client()

    ask_ok = client.post(
        "/ask",
        json={
            "text": "Photosynthesis converts light into chemical energy.",
            "question": "What does photosynthesis do?",
            "mode": "qa",
        },
    )
    assert ask_ok.status_code == 200
    assert ask_ok.get_json()["grounded"] is True
    assert ask_ok.get_json()["insufficientContext"] is False

    ask_missing = client.post(
        "/ask",
        json={
            "text": "Photosynthesis converts light into chemical energy.",
            "question": "Explain unrelated topic",
        },
    )
    assert ask_missing.status_code == 200
    assert ask_missing.get_json()["insufficientContext"] is True

    fc_resp = client.post("/generate-flashcards", json={"text": "Cell biology notes", "count": 3})
    assert fc_resp.status_code == 200
    assert len(fc_resp.get_json()["flashcards"]) == 3

    qz_resp = client.post("/generate-quiz", json={"topic": "Linear Algebra", "count": 4})
    assert qz_resp.status_code == 200
    questions = qz_resp.get_json()["questions"]
    assert len(questions) == 1
    assert len(questions[0]["options"]) == 4


def test_ai_service_mocked_success_across_all_features_and_health():
    captured_calls = []

    class MockModels:
        def generate_content(self, *, model, contents, config):
            captured_calls.append({"model": model, "contents": contents, "config": config})
            if '"flashcards"' in contents:
                payload = {"flashcards": [{"front": "Q1", "back": "A1", "hint": "H1"}]}
            elif '"questions"' in contents:
                payload = {
                    "questions": [
                        {
                            "prompt": "P1",
                            "options": ["A", "B", "C", "D"],
                            "correctIndex": 1,
                            "explanation": "B is right.",
                            "sourceNote": "Sec 1",
                        }
                    ]
                }
            elif '"insufficientContext"' in contents:
                payload = {"answer": "Grounded reply", "grounded": True, "insufficientContext": False}
            else:
                payload = {
                    "shortOverview": "Short overview.",
                    "keyConcepts": ["C1: Def"],
                    "importantPoints": ["P1"],
                    "examRevisionFocus": ["F1"],
                    "simpleExplanation": "Simple.",
                }
            return SimpleNamespace(text=json.dumps(payload))

    service = StudyAiService(api_key="AIzaFakeKey123456789012345")
    service._client = SimpleNamespace(models=MockModels())
    client = create_app(ai_service=service).test_client()

    # Before call: configured_unverified
    assert client.get("/health").get_json()["ai_status"] == "configured_unverified"

    assert client.post("/summarize", json={"text": "Sample study text"}).status_code == 200
    assert client.post("/ask", json={"text": "Sample", "question": "What?"}).status_code == 200
    assert client.post("/generate-flashcards", json={"text": "Sample", "count": 3}).status_code == 200
    assert client.post("/generate-quiz", json={"text": "Sample", "count": 3}).status_code == 200

    # Verify default model and Gemini 3.x Flash-Lite config (no unsupported temperature)
    assert all(call["model"] == "gemini-3.5-flash-lite" for call in captured_calls)
    assert all(call["config"].temperature is None for call in captured_calls)
    assert all(call["config"].response_mime_type == "application/json" for call in captured_calls)
    assert all(call["config"].thinking_config.thinking_level.value == "MINIMAL" for call in captured_calls)

    # After successful generation: verified & available
    health = client.get("/health").get_json()
    assert health["ai_configured"] is True
    assert health["ai_verified"] is True
    assert health["ai_status"] == "available"


def test_generation_config_supports_non_lite_gemini3_override():
    default_service = StudyAiService(api_key="test-key", model="gemini-3.5-flash-lite")
    default_cfg = default_service._build_generation_config()
    assert default_cfg.response_mime_type == "application/json"
    assert default_cfg.temperature is None
    assert default_cfg.thinking_config is not None
    assert default_cfg.thinking_config.thinking_level.value == "MINIMAL"

    non_lite_service = StudyAiService(api_key="test-key", model="gemini-3.8-flash")
    non_lite_cfg = non_lite_service._build_generation_config()
    assert non_lite_cfg.response_mime_type == "application/json"
    assert non_lite_cfg.temperature is None
    assert non_lite_cfg.thinking_config is None


def test_ai_error_classification_logging_and_redaction(caplog):
    secret_key = "AIzaSySecretTokenValue1234567890"
    private_doc = "CONFIDENTIAL_STUDENT_DOCUMENT_TEXT"

    def make_service_raising(exc: Exception) -> StudyAiService:
        service = StudyAiService(api_key=secret_key, model="gemini-3.5-flash-lite")

        def fail(**_kwargs):
            raise exc

        service._client = SimpleNamespace(models=SimpleNamespace(generate_content=fail))
        return service

    cases = [
        (
            genai_errors.ClientError(
                400,
                {"error": {"code": 400, "status": "INVALID_ARGUMENT", "message": f"API_KEY_INVALID for key={secret_key}"}},
            ),
            503,
            "auth_error",
            "degraded",
        ),
        (
            genai_errors.ClientError(
                403,
                {"error": {"code": 403, "status": "PERMISSION_DENIED", "message": "Permission denied"}},
            ),
            503,
            "auth_error",
            "degraded",
        ),
        (
            genai_errors.ClientError(
                404,
                {"error": {"code": 404, "status": "NOT_FOUND", "message": "models/gemini-2.5-flash is not found"}},
            ),
            503,
            "model_unavailable",
            "degraded",
        ),
        (
            genai_errors.ClientError(
                429,
                {"error": {"code": 429, "status": "RESOURCE_EXHAUSTED", "message": "Quota exceeded"}},
            ),
            429,
            "rate_limit",
            "configured_unverified",
        ),
        (
            genai_errors.ClientError(
                400,
                {"error": {"code": 400, "status": "INVALID_ARGUMENT", "message": "Request payload too large"}},
            ),
            400,
            "invalid_request",
            "configured_unverified",
        ),
        (
            genai_errors.ServerError(
                503,
                {"error": {"code": 503, "status": "UNAVAILABLE", "message": "Backend overloaded"}},
            ),
            502,
            "upstream_unavailable",
            "degraded",
        ),
        (
            TimeoutError("Connection timed out"),
            504,
            "upstream_unavailable",
            "degraded",
        ),
    ]

    with caplog.at_level(logging.WARNING, logger="studymate.ai"):
        for exc, expected_http, expected_category, expected_health_status in cases:
            caplog.clear()
            svc = make_service_raising(exc)
            client = create_app(ai_service=svc).test_client()

            resp = client.post("/ask", json={"text": private_doc, "question": "Summarize this"})
            assert resp.status_code == expected_http
            body = resp.get_json()
            assert "error" in body
            assert secret_key not in body["error"]
            assert private_doc not in body["error"]
            assert "gemini-" not in body["error"].lower()

            health = client.get("/health").get_json()
            assert health["ai_status"] == expected_health_status
            assert health["ai_verified"] is False

            # Check structured server log
            assert len(caplog.records) == 1
            log_text = caplog.records[0].getMessage()
            assert f"category={expected_category}" in log_text
            assert f"http_status={expected_http}" in log_text
            assert secret_key not in log_text
            assert private_doc not in log_text


def test_sanitize_diagnostic_message_redacts_secrets():
    raw = "Error calling API with AIzaSyAbcdefghijklmnop12345 and Bearer secret-token-xyz"
    cleaned = sanitize_diagnostic_message(raw)
    assert "AIza" not in cleaned
    assert "secret-token-xyz" not in cleaned
    assert "[REDACTED]" in cleaned


def test_rate_limiter_protects_ai_routes(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "2")
    app = create_app(ai_service=FakeAiService(configured=True))
    client = app.test_client()

    assert client.post("/ask", json={"text": "A", "question": "Q1"}).status_code == 200
    assert client.post("/ask", json={"text": "A", "question": "Q2"}).status_code == 200
    resp_429 = client.post("/ask", json={"text": "A", "question": "Q3"})
    assert resp_429.status_code == 429
    assert "Too many requests" in resp_429.get_json()["error"]
