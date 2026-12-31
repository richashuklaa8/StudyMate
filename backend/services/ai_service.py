from datetime import datetime, timezone
import json
import logging
import os
import re
from typing import Any
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"

logger = logging.getLogger("studymate.ai")

_SECRET_PATTERNS = (
    re.compile(r"AIza[0-9A-Za-z_-]{16,}"),
    re.compile(r"(?i)bearer\s+[^\s,;\"']+"),
    re.compile(r"(?i)(api[_-]?key|authorization)\s*[:=]\s*[^\s,;\"']+"),
)

_DEGRADING_CATEGORIES = {"auth_error", "model_unavailable", "upstream_unavailable"}


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def sanitize_diagnostic_message(raw_message: str, max_len: int = 240) -> str:
    """Strip secret-like tokens and bound diagnostic log length."""
    cleaned = " ".join((raw_message or "").split())
    for pattern in _SECRET_PATTERNS:
        cleaned = pattern.sub("[REDACTED]", cleaned)
    if len(cleaned) > max_len:
        return cleaned[: max_len - 3] + "..."
    return cleaned


class AiServiceError(Exception):
    """Domain-safe error raised for AI configuration, rate limit, or upstream errors."""

    def __init__(self, message: str, status_code: int = 502, category: str = "upstream_unavailable"):
        super().__init__(message)
        self.status_code = status_code
        self.category = category


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    """Parse JSON from model output, handling optional markdown fences."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)

    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if match:
        try:
            parsed = json.loads(match.group(0))
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass

    raise AiServiceError(
        "The AI response could not be formatted cleanly. Please try again.",
        status_code=502,
        category="invalid_response",
    )


def _format_summary_markdown(sections: dict[str, Any]) -> str:
    """Format structured summary sections into clean readable markdown for v1 compatibility."""
    parts = [
        f"1. 📌 Short Overview\n{sections.get('shortOverview', '')}",
        "2. 🧠 Key Concepts\n"
        + "\n".join(f"- {item}" for item in sections.get("keyConcepts", [])),
        "3. 📝 Important Points\n"
        + "\n".join(f"- {item}" for item in sections.get("importantPoints", [])),
        "4. 🎯 Exam/Revision Focus\n"
        + "\n".join(f"- {item}" for item in sections.get("examRevisionFocus", [])),
        f"5. 💡 Simple Explanation\n{sections.get('simpleExplanation', '')}",
    ]
    return "\n\n".join(parts).strip()


def _classify_gemini_exception(exc: Exception) -> tuple[int, str, str, int | None, str | None, str]:
    """Map an upstream Gemini SDK or transport exception to a safe HTTP status, category, and user message."""
    upstream_code: int | None = None
    upstream_status: str | None = None
    raw_detail = str(exc)

    if isinstance(exc, genai_errors.APIError):
        upstream_code = getattr(exc, "code", None)
        upstream_status = getattr(exc, "status", None)
        raw_detail = getattr(exc, "message", None) or str(exc)

    combined = f"{upstream_code or ''} {upstream_status or ''} {raw_detail}".lower()
    sanitized_detail = sanitize_diagnostic_message(raw_detail)

    # 1. Authentication / API key / permission failures
    if (
        upstream_code in (401, 403)
        or upstream_status in ("UNAUTHENTICATED", "PERMISSION_DENIED")
        or "api_key_invalid" in combined
        or "api key" in combined
        or "permission_denied" in combined
        or "permission" in combined
        or "unauthenticated" in combined
        or "unauthorized" in combined
    ):
        return (
            503,
            "auth_error",
            "AI study features are temporarily unavailable due to a service configuration issue.",
            upstream_code,
            upstream_status,
            sanitized_detail,
        )

    # 2. Quota / rate limits
    if (
        upstream_code == 429
        or upstream_status == "RESOURCE_EXHAUSTED"
        or "resource_exhausted" in combined
        or "quota" in combined
        or "rate limit" in combined
        or "too many requests" in combined
    ):
        return (
            429,
            "rate_limit",
            "StudyMate AI is receiving high traffic right now. Please wait a moment and try again.",
            upstream_code,
            upstream_status,
            sanitized_detail,
        )

    # 3. Unavailable / unsupported / retired model
    if (
        upstream_code == 404
        or upstream_status == "NOT_FOUND"
        or "not found" in combined
        or "not supported for generatecontent" in combined
        or ("model" in combined and any(w in combined for w in ("retired", "deprecated", "unavailable")))
    ):
        return (
            503,
            "model_unavailable",
            "The AI study model is currently unavailable. Please try again shortly.",
            upstream_code,
            upstream_status,
            sanitized_detail,
        )

    # 4. Invalid request / unsupported argument / precondition
    if (
        upstream_code == 400
        or upstream_status in ("INVALID_ARGUMENT", "FAILED_PRECONDITION")
        or "invalid_argument" in combined
    ):
        return (
            400,
            "invalid_request",
            "This study request could not be processed. Try shortening the document or rephrasing your question.",
            upstream_code,
            upstream_status,
            sanitized_detail,
        )

    # 5. Upstream timeout
    if (
        upstream_code == 504
        or upstream_status == "DEADLINE_EXCEEDED"
        or isinstance(exc, TimeoutError)
        or "timed out" in combined
        or "timeout" in combined
    ):
        return (
            504,
            "upstream_unavailable",
            "The AI service took too long to respond. Please try again.",
            upstream_code,
            upstream_status,
            sanitized_detail,
        )

    # 6. Temporary upstream / transport failures
    return (
        502,
        "upstream_unavailable",
        "The AI service is temporarily unavailable. Please try again in a few moments.",
        upstream_code,
        upstream_status,
        sanitized_detail,
    )


class StudyAiService:
    """Reusable Gemini AI service for StudyMate 2.0."""

    def __init__(self, api_key: str | None = None, model: str | None = None):
        self.api_key = (api_key if api_key is not None else os.getenv("GEMINI_API_KEY") or "").strip()
        self.model = (model if model is not None else os.getenv("GEMINI_MODEL") or DEFAULT_GEMINI_MODEL).strip()
        self._client = genai.Client(api_key=self.api_key) if self.api_key else None
        self.ai_verified: bool = False
        self.last_error_category: str | None = None
        self.last_checked_at: str | None = None

    @property
    def is_configured(self) -> bool:
        return self._client is not None

    @property
    def ai_status(self) -> str:
        if not self.is_configured:
            return "unconfigured"
        if self.last_error_category in _DEGRADING_CATEGORIES:
            return "degraded"
        if self.ai_verified:
            return "available"
        return "configured_unverified"

    def _build_generation_config(self) -> types.GenerateContentConfig:
        model_lower = self.model.lower()
        # Only Gemini 3 Flash-Lite models support thinking_level="minimal"; non-lite
        # Gemini 3 models (such as gemini-3.8-flash) reject "minimal".
        if model_lower.startswith("gemini-3") and "flash-lite" in model_lower:
            return types.GenerateContentConfig(
                response_mime_type="application/json",
                thinking_config=types.ThinkingConfig(thinking_level="minimal"),
            )
        return types.GenerateContentConfig(response_mime_type="application/json")

    def _generate_json(self, prompt: str) -> dict[str, Any]:
        if not self._client:
            raise AiServiceError(
                "AI study features are currently unavailable because service credentials are not configured.",
                status_code=503,
                category="unconfigured",
            )

        try:
            response = self._client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=self._build_generation_config(),
            )
        except Exception as exc:
            (
                http_status,
                category,
                user_message,
                upstream_code,
                upstream_status,
                sanitized_detail,
            ) = _classify_gemini_exception(exc)

            self.last_checked_at = _utc_now_iso()
            if category in _DEGRADING_CATEGORIES:
                self.ai_verified = False
                self.last_error_category = category

            logger.warning(
                "Gemini generation failed model=%s category=%s http_status=%s upstream_code=%s upstream_status=%s detail=%s",
                self.model,
                category,
                http_status,
                upstream_code,
                upstream_status,
                sanitized_detail,
            )
            raise AiServiceError(user_message, status_code=http_status, category=category) from exc

        text = (getattr(response, "text", None) or "").strip()
        if not text:
            self.last_checked_at = _utc_now_iso()
            logger.warning("Gemini returned an empty response model=%s", self.model)
            raise AiServiceError(
                "The AI service returned an empty response. Please try again.",
                status_code=502,
                category="invalid_response",
            )

        parsed = _extract_json_object(text)
        self.ai_verified = True
        self.last_error_category = None
        self.last_checked_at = _utc_now_iso()
        return parsed

    def summarize(self, text: str, title: str = "") -> tuple[dict[str, Any], str]:
        cleaned_text = text.strip()[:50_000]
        if not cleaned_text:
            raise AiServiceError("Study material text is required for summarization.", 400, "invalid_request")

        doc_label = f"Document Title: {title}\n" if title else ""
        prompt = f"""You are StudyMate, an expert academic tutor.
Summarize the following study material clearly for a student using ONLY facts present in the material.

Return valid JSON with exactly these keys:
{{
  "shortOverview": "2-4 concise sentences summarizing the scope and core thesis.",
  "keyConcepts": ["4 to 7 clear concept explanations (Term: concise definition)"],
  "importantPoints": ["5 to 8 high-yield factual takeaways"],
  "examRevisionFocus": ["4 to 6 likely exam topics, definitions, comparisons, or formulas to memorize"],
  "simpleExplanation": "A clear, intuitive explanation in plain language suitable for quick revision."
}}

{doc_label}Study Material:
{cleaned_text}
"""
        data = self._generate_json(prompt)

        sections = {
            "shortOverview": str(data.get("shortOverview", "")).strip(),
            "keyConcepts": [str(x).strip() for x in data.get("keyConcepts", []) if str(x).strip()],
            "importantPoints": [
                str(x).strip() for x in data.get("importantPoints", []) if str(x).strip()
            ],
            "examRevisionFocus": [
                str(x).strip() for x in data.get("examRevisionFocus", []) if str(x).strip()
            ],
            "simpleExplanation": str(data.get("simpleExplanation", "")).strip(),
        }
        return sections, _format_summary_markdown(sections)

    def ask_document(
        self, text: str, question: str, mode: str = "qa", title: str = ""
    ) -> dict[str, Any]:
        cleaned_text = text.strip()[:50_000]
        cleaned_question = question.strip()
        if not cleaned_text:
            raise AiServiceError("Document text is required to answer questions.", 400, "invalid_request")
        if not cleaned_question:
            raise AiServiceError("Please enter a question or concept to explore.", 400, "invalid_request")

        mode_instruction = {
            "qa": "Answer the student's question accurately using ONLY the provided document.",
            "explain": "Explain the requested concept from the document in simple, step-by-step language with an intuitive analogy if helpful, staying strictly faithful to the document's meaning.",
            "revision": "Extract targeted exam-ready revision points, definitions, and practice prompts from the document related to the student's request.",
        }.get(mode, "Answer the student's question accurately using ONLY the provided document.")

        doc_label = f"Document Title: {title}\n" if title else ""
        prompt = f"""You are StudyMate, a grounded academic study assistant.
{mode_instruction}

CRITICAL GROUNDING RULE:
- Rely ONLY on the provided study material.
- If the study material does NOT contain enough information to answer the question reliably, set "insufficientContext": true and clearly explain what is missing in "answer". Do NOT invent facts or fill gaps from outside the document.

Return valid JSON with exactly these keys:
{{
  "answer": "Clear, well-organized markdown/plain text response.",
  "grounded": true,
  "insufficientContext": false
}}

{doc_label}Study Material:
{cleaned_text}

Student Request:
{cleaned_question}
"""
        data = self._generate_json(prompt)
        insufficient = bool(data.get("insufficientContext", False))
        return {
            "answer": str(data.get("answer", "")).strip(),
            "grounded": not insufficient,
            "insufficientContext": insufficient,
        }

    def generate_flashcards(
        self, text: str, title: str = "", count: int = 8
    ) -> list[dict[str, str]]:
        cleaned_text = text.strip()[:50_000]
        if not cleaned_text:
            raise AiServiceError("Document text is required to generate flashcards.", 400, "invalid_request")

        bounded_count = max(3, min(int(count), 16))
        doc_label = f"Document Title: {title}\n" if title else ""
        prompt = f"""You are StudyMate. Create {bounded_count} high-quality active-recall flashcards based ONLY on the study material below.

Return valid JSON with this structure:
{{
  "flashcards": [
    {{
      "front": "Clear question or term prompt",
      "back": "Concise, accurate answer grounded in the document",
      "hint": "Optional short memory cue"
    }}
  ]
}}

{doc_label}Study Material:
{cleaned_text}
"""
        data = self._generate_json(prompt)
        raw_cards = data.get("flashcards", [])
        cards: list[dict[str, str]] = []
        for item in raw_cards:
            if not isinstance(item, dict):
                continue
            front = str(item.get("front", "")).strip()
            back = str(item.get("back", "")).strip()
            hint = str(item.get("hint", "")).strip()
            if front and back:
                cards.append({"front": front, "back": back, "hint": hint})
        if not cards:
            raise AiServiceError("Could not generate valid flashcards from this material.", 502, "invalid_response")
        return cards

    def generate_quiz(
        self, text: str = "", topic: str = "", title: str = "", count: int = 5
    ) -> list[dict[str, Any]]:
        cleaned_text = text.strip()[:50_000]
        cleaned_topic = topic.strip()
        if not cleaned_text and not cleaned_topic:
            raise AiServiceError("Provide either document text or a study topic.", 400, "invalid_request")

        bounded_count = max(3, min(int(count), 12))

        if cleaned_text:
            grounding = (
                "Generate multiple-choice questions strictly supported by the provided study material. "
                "Never fabricate facts unsupported by the document. Include a brief sourceNote citing the concept from the material."
            )
            source_block = f"Document Title: {title}\nStudy Material:\n{cleaned_text}"
        else:
            grounding = (
                "Generate foundational multiple-choice practice questions on the requested academic topic."
            )
            source_block = f"Study Topic: {cleaned_topic}"

        prompt = f"""You are StudyMate. Create {bounded_count} multiple-choice questions.
{grounding}

Each question MUST have exactly 4 distinct options and 1 correctIndex (integer 0..3).

Return valid JSON with this structure:
{{
  "questions": [
    {{
      "prompt": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Why the correct answer is right and others are not.",
      "sourceNote": "Relevant section or concept"
    }}
  ]
}}

{source_block}
"""
        data = self._generate_json(prompt)
        raw_questions = data.get("questions", [])
        questions: list[dict[str, Any]] = []
        for q in raw_questions:
            if not isinstance(q, dict):
                continue
            prompt_text = str(q.get("prompt", "")).strip()
            options = [str(o).strip() for o in q.get("options", []) if str(o).strip()]
            try:
                correct_idx = int(q.get("correctIndex", 0))
            except (TypeError, ValueError):
                correct_idx = 0
            explanation = str(q.get("explanation", "")).strip()
            source_note = str(q.get("sourceNote", "")).strip()

            if prompt_text and len(options) >= 2:
                options = options[:4]
                if correct_idx < 0 or correct_idx >= len(options):
                    correct_idx = 0
                questions.append(
                    {
                        "prompt": prompt_text,
                        "options": options,
                        "correctIndex": correct_idx,
                        "explanation": explanation or "Review the source material for details.",
                        "sourceNote": source_note,
                    }
                )

        if not questions:
            raise AiServiceError("Could not generate valid quiz questions.", 502, "invalid_response")
        return questions
