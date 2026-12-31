import json
import os
import re
from typing import Any
from google import genai
from google.genai import types

DEFAULT_GEMINI_MODEL = "gemini-2.5-flash"


class AiServiceError(Exception):
    """Domain-safe error raised for AI configuration, rate limit, or upstream errors."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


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

    raise AiServiceError("AI returned an unexpected response format. Please retry.", 502)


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


class StudyAiService:
    """Reusable Gemini AI service for StudyMate 2.0."""

    def __init__(self, api_key: str | None = None, model: str | None = None):
        self.api_key = (api_key or os.getenv("GEMINI_API_KEY") or "").strip()
        self.model = (model or os.getenv("GEMINI_MODEL") or DEFAULT_GEMINI_MODEL).strip()
        self._client = genai.Client(api_key=self.api_key) if self.api_key else None

    @property
    def is_configured(self) -> bool:
        return self._client is not None

    def _generate_json(self, prompt: str, temperature: float = 0.3) -> dict[str, Any]:
        if not self._client:
            raise AiServiceError(
                "Gemini AI is not configured on the server (GEMINI_API_KEY missing).",
                status_code=503,
            )

        try:
            response = self._client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=temperature,
                    response_mime_type="application/json",
                ),
            )
        except Exception as exc:
            msg = str(exc).lower()
            if "429" in msg or "quota" in msg or "rate" in msg or "resource_exhausted" in msg:
                raise AiServiceError(
                    "AI rate limit reached. Please wait a moment and try again.",
                    status_code=429,
                ) from exc
            if "api key" in msg or "permission" in msg or "unauthorized" in msg:
                raise AiServiceError(
                    "AI service authentication failed. Check the server API key.",
                    status_code=503,
                ) from exc
            raise AiServiceError(
                "The AI service encountered an error while processing your request.",
                status_code=502,
            ) from exc

        text = (getattr(response, "text", None) or "").strip()
        if not text:
            raise AiServiceError("AI returned an empty response. Please try again.", 502)

        return _extract_json_object(text)

    def summarize(self, text: str, title: str = "") -> tuple[dict[str, Any], str]:
        cleaned_text = text.strip()[:50_000]
        if not cleaned_text:
            raise AiServiceError("Study material text is required for summarization.", 400)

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
        data = self._generate_json(prompt, temperature=0.25)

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
            raise AiServiceError("Document text is required to answer questions.", 400)
        if not cleaned_question:
            raise AiServiceError("Please enter a question or concept to explore.", 400)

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
        data = self._generate_json(prompt, temperature=0.2)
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
            raise AiServiceError("Document text is required to generate flashcards.", 400)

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
        data = self._generate_json(prompt, temperature=0.3)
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
            raise AiServiceError("Could not generate valid flashcards from this material.", 502)
        return cards

    def generate_quiz(
        self, text: str = "", topic: str = "", title: str = "", count: int = 5
    ) -> list[dict[str, Any]]:
        cleaned_text = text.strip()[:50_000]
        cleaned_topic = topic.strip()
        if not cleaned_text and not cleaned_topic:
            raise AiServiceError("Provide either document text or a study topic.", 400)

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
        data = self._generate_json(prompt, temperature=0.3)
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
            raise AiServiceError("Could not generate valid quiz questions.", 502)
        return questions
