"""Conversion and OCR services."""
from __future__ import annotations

from pathlib import Path

import fitz
from pdf2image import convert_from_path
from PIL import Image
import pytesseract

from app.utils import output_path, new_job_id
from app.config import get_settings


def pdf_to_images(path: Path, dpi: int = 150, fmt: str = "png") -> list[Path]:
    """Convert PDF pages to image files via pdf2image (poppler)."""
    settings = get_settings()
    images = convert_from_path(str(path), dpi=dpi)
    results: list[Path] = []
    for i, img in enumerate(images):
        out = settings.output_path / f"page_{i + 1}_{new_job_id()}.{fmt}"
        img.save(out, fmt.upper())
        results.append(out)
    return results


def pdf_to_images_fitz(path: Path, dpi: int = 150) -> list[Path]:
    """Fallback conversion using PyMuPDF (no poppler required)."""
    doc = fitz.open(path)
    results: list[Path] = []
    zoom = dpi / 72.0
    mat = fitz.Matrix(zoom, zoom)
    for i, page in enumerate(doc):
        pix = page.get_pixmap(matrix=mat, alpha=False)
        out = output_path(suffix="png", prefix=f"page_{i + 1}")
        pix.save(str(out))
        results.append(out)
    doc.close()
    return results


def images_to_pdf(image_paths: list[Path]) -> Path:
    """Convert images into a single PDF."""
    if not image_paths:
        raise ValueError("Aucune image fournie.")
    images = [Image.open(p).convert("RGB") for p in image_paths]
    out = output_path(prefix="from_images")
    first, rest = images[0], images[1:]
    first.save(out, save_all=True, append_images=rest)
    for img in images:
        img.close()
    return out


def ocr_pdf(
    path: Path,
    lang: str = "fra+eng",
    dpi: int = 200,
) -> dict:
    """
    Run OCR on each page and return text + searchable PDF path.
    Creates a text layer via PyMuPDF insertion of OCR text.
    """
    doc = fitz.open(path)
    pages_text: list[dict] = []
    full_text_parts: list[str] = []

    zoom = dpi / 72.0
    mat = fitz.Matrix(zoom, zoom)

    for i, page in enumerate(doc):
        pix = page.get_pixmap(matrix=mat, alpha=False)
        img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        try:
            text = pytesseract.image_to_string(img, lang=lang)
        except pytesseract.TesseractNotFoundError:
            text = "[Tesseract non installé — installez tesseract-ocr pour activer l'OCR]"
        except Exception as exc:  # noqa: BLE001
            text = f"[Erreur OCR: {exc}]"
        pages_text.append({"page": i + 1, "text": text.strip()})
        full_text_parts.append(f"--- Page {i + 1} ---\n{text.strip()}")
        img.close()

    # Build a simple text PDF with OCR results
    text_doc = fitz.open()
    for item in pages_text:
        tpage = text_doc.new_page(width=595, height=842)  # A4
        content = f"Page {item['page']}\n\n{item['text']}"
        tpage.insert_textbox(
            fitz.Rect(40, 40, 555, 800),
            content,
            fontsize=10,
            fontname="helv",
            align=fitz.TEXT_ALIGN_LEFT,
        )
    out = output_path(prefix="ocr")
    text_doc.save(out)
    text_doc.close()
    doc.close()

    txt_out = output_path(suffix="txt", prefix="ocr")
    txt_out.write_text("\n\n".join(full_text_parts), encoding="utf-8")

    return {
        "pages": pages_text,
        "full_text": "\n\n".join(full_text_parts),
        "pdf_path": out,
        "txt_path": txt_out,
    }
