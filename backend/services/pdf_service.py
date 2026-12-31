from dataclasses import dataclass
from io import BytesIO
from typing import BinaryIO
from pypdf import PdfReader
from pypdf.errors import PdfReadError

MAX_PDF_BYTES = 15 * 1024 * 1024  # 15 MB
MAX_EXTRACTED_CHARS = 50_000


class PdfValidationError(Exception):
    """Raised when an uploaded PDF fails validation or cannot be parsed."""


@dataclass
class ExtractedPdf:
    file_name: str
    page_count: int
    text: str
    char_count: int
    truncated: bool


def validate_and_extract_pdf(file_storage: BinaryIO, filename: str) -> ExtractedPdf:
    """Validate an uploaded PDF file and extract readable text safely."""
    safe_name = (filename or "").strip()
    if not safe_name:
        raise PdfValidationError("No file selected.")

    if not safe_name.lower().endswith(".pdf"):
        raise PdfValidationError("Only PDF (.pdf) files are supported.")

    raw_bytes = file_storage.read(MAX_PDF_BYTES + 1)
    if not raw_bytes:
        raise PdfValidationError("The uploaded PDF file is empty.")

    if len(raw_bytes) > MAX_PDF_BYTES:
        raise PdfValidationError("PDF exceeds the 15 MB server upload limit.")

    # Verify standard PDF magic header within first 1024 bytes
    if b"%PDF-" not in raw_bytes[:1024]:
        raise PdfValidationError("The uploaded file is not a valid PDF document.")

    try:
        reader = PdfReader(BytesIO(raw_bytes))
    except PdfReadError as exc:
        raise PdfValidationError("This PDF appears corrupted or unreadable.") from exc
    except Exception as exc:
        raise PdfValidationError("Unable to open the uploaded PDF file.") from exc

    if getattr(reader, "is_encrypted", False):
        try:
            decrypt_result = reader.decrypt("")
            if decrypt_result == 0:
                raise PdfValidationError(
                    "This PDF is password-protected. Please upload an unlocked PDF."
                )
        except PdfValidationError:
            raise
        except Exception as exc:
            raise PdfValidationError(
                "This PDF is encrypted and cannot be read without a password."
            ) from exc

    pages_text: list[str] = []
    try:
        for page in reader.pages:
            page_text = page.extract_text() or ""
            if page_text.strip():
                pages_text.append(page_text.strip())
    except Exception as exc:
        raise PdfValidationError("Could not extract text from this PDF.") from exc

    combined = "\n\n".join(pages_text).strip()
    if not combined:
        raise PdfValidationError(
            "No selectable text was found in this PDF (it may contain only scanned images)."
        )

    truncated = len(combined) > MAX_EXTRACTED_CHARS
    trimmed_text = combined[:MAX_EXTRACTED_CHARS]

    return ExtractedPdf(
        file_name=safe_name,
        page_count=len(reader.pages),
        text=trimmed_text,
        char_count=len(trimmed_text),
        truncated=truncated,
    )
