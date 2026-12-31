from io import BytesIO
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app
from services.ai_service import AiServiceError, StudyAiService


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
        super().__init__(api_key="test-key" if configured else "", model="gemini-2.5-flash")
        self._configured = configured

    @property
    def is_configured(self) -> bool:
        return self._configured

    def summarize(self, text: str, title: str = ""):
        if not self._configured:
            raise AiServiceError("Gemini AI is not configured on the server.", 503)
        sections = {
            "shortOverview": f"Overview for {title or 'material'} ({len(text)} chars).",
            "keyConcepts": ["Concept A: Core definition"],
            "importantPoints": ["Point 1: Main takeaway"],
            "examRevisionFocus": ["Focus 1: Know key terms"],
            "simpleExplanation": "Simple explanation of the topic.",
        }
        return sections, "1. 📌 Short Overview\nOverview..."

    def ask_document(self, text: str, question: str, mode: str = "qa", title: str = ""):
        if not question.strip():
            raise AiServiceError("Please enter a question or concept to explore.", 400)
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
        return [
            {"front": "What is StudyMate?", "back": "An AI learning workspace.", "hint": "App"}
            for _ in range(min(count, 3))
        ]

    def generate_quiz(self, text: str = "", topic: str = "", title: str = "", count: int = 5):
        return [
            {
                "prompt": "Which concept was covered?",
                "options": ["Option A", "Option B", "Option C", "Option D"],
                "correctIndex": 0,
                "explanation": "Option A matches the material.",
                "sourceNote": title or topic,
            }
        ]


def test_health_endpoints():
    app = create_app(ai_service=FakeAiService(configured=False))
    client = app.test_client()

    root = client.get("/")
    assert root.status_code == 200
    assert "StudyMate backend is running" in root.get_json()["message"]

    health = client.get("/health")
    assert health.status_code == 200
    body = health.get_json()
    assert body["version"] == "2.0"
    assert body["ai_configured"] is False
    assert body["model"] == "gemini-2.5-flash"


def test_extract_pdf_validation_and_success():
    app = create_app(ai_service=FakeAiService())
    client = app.test_client()

    # Missing file
    assert client.post("/extract").status_code == 400

    # Non-PDF extension
    resp = client.post(
        "/extract",
        data={"file": (BytesIO(b"hello"), "notes.txt")},
        content_type="multipart/form-data",
    )
    assert resp.status_code == 400

    # Fake PDF header
    resp = client.post(
        "/extract",
        data={"file": (BytesIO(b"not really a pdf"), "fake.pdf")},
        content_type="multipart/form-data",
    )
    assert resp.status_code == 400

    # Corrupted PDF with header
    resp = client.post(
        "/extract",
        data={"file": (BytesIO(b"%PDF-1.4\ncorrupted"), "broken.pdf")},
        content_type="multipart/form-data",
    )
    assert resp.status_code == 400

    # Valid minimal PDF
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
    # Configured AI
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

    # JSON text mode
    resp_json = client.post(
        "/summarize",
        json={"text": "Mitochondria generate ATP via oxidative phosphorylation.", "title": "Bio"},
    )
    assert resp_json.status_code == 200
    assert resp_json.get_json()["sections"]["keyConcepts"]

    # Missing API key returns safe 503
    unconfigured = create_app(ai_service=FakeAiService(configured=False)).test_client()
    resp_503 = unconfigured.post("/summarize", json={"text": "Sample text"})
    assert resp_503.status_code == 503
    assert "GEMINI_API_KEY" not in resp_503.get_json()["error"] or "not configured" in resp_503.get_json()["error"]


def test_ask_flashcards_and_quiz_endpoints():
    app = create_app(ai_service=FakeAiService(configured=True))
    client = app.test_client()

    # Grounded Q&A
    ask_ok = client.post(
        "/ask",
        json={"text": "Photosynthesis converts light into chemical energy.", "question": "What does photosynthesis do?", "mode": "qa"},
    )
    assert ask_ok.status_code == 200
    assert ask_ok.get_json()["grounded"] is True
    assert ask_ok.get_json()["insufficientContext"] is False

    # Insufficient context
    ask_missing = client.post(
        "/ask",
        json={"text": "Photosynthesis converts light into chemical energy.", "question": "Explain unrelated topic"},
    )
    assert ask_missing.status_code == 200
    assert ask_missing.get_json()["insufficientContext"] is True

    # Flashcards
    fc_resp = client.post("/generate-flashcards", json={"text": "Cell biology notes", "count": 3})
    assert fc_resp.status_code == 200
    assert len(fc_resp.get_json()["flashcards"]) == 3

    # Quiz
    qz_resp = client.post("/generate-quiz", json={"topic": "Linear Algebra", "count": 4})
    assert qz_resp.status_code == 200
    questions = qz_resp.get_json()["questions"]
    assert len(questions) == 1
    assert len(questions[0]["options"]) == 4


def test_rate_limiter_protects_ai_routes(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "2")
    app = create_app(ai_service=FakeAiService(configured=True))
    client = app.test_client()

    assert client.post("/ask", json={"text": "A", "question": "Q1"}).status_code == 200
    assert client.post("/ask", json={"text": "A", "question": "Q2"}).status_code == 200
    resp_429 = client.post("/ask", json={"text": "A", "question": "Q3"})
    assert resp_429.status_code == 429
    assert "Too many requests" in resp_429.get_json()["error"]
