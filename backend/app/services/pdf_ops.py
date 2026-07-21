"""PDF processing services using PyMuPDF / pypdf."""
from __future__ import annotations

from pathlib import Path
from typing import Sequence

import fitz  # PyMuPDF
from pypdf import PdfReader, PdfWriter

from app.utils import output_path


def merge_pdfs(paths: Sequence[Path]) -> Path:
    writer = PdfWriter()
    for path in paths:
        reader = PdfReader(str(path))
        for page in reader.pages:
            writer.add_page(page)
    out = output_path(prefix="merged")
    with out.open("wb") as f:
        writer.write(f)
    return out


def split_pdf(path: Path, pages: Sequence[int]) -> Path:
    """Extract selected 0-based pages into a new PDF."""
    doc = fitz.open(path)
    out_doc = fitz.open()
    for i in pages:
        if 0 <= i < doc.page_count:
            out_doc.insert_pdf(doc, from_page=i, to_page=i)
    out = output_path(prefix="split")
    out_doc.save(out)
    out_doc.close()
    doc.close()
    return out


def split_into_singles(path: Path) -> list[Path]:
    """Split every page into its own PDF."""
    doc = fitz.open(path)
    results: list[Path] = []
    for i in range(doc.page_count):
        out_doc = fitz.open()
        out_doc.insert_pdf(doc, from_page=i, to_page=i)
        out = output_path(prefix=f"page_{i + 1}")
        out_doc.save(out)
        out_doc.close()
        results.append(out)
    doc.close()
    return results


def reorder_pages(path: Path, order: Sequence[int]) -> Path:
    """Reorder pages; order is 0-based indices."""
    doc = fitz.open(path)
    out_doc = fitz.open()
    for i in order:
        if 0 <= i < doc.page_count:
            out_doc.insert_pdf(doc, from_page=i, to_page=i)
    out = output_path(prefix="reordered")
    out_doc.save(out)
    out_doc.close()
    doc.close()
    return out


def rotate_pages(path: Path, pages: Sequence[int] | None, angle: int) -> Path:
    """Rotate pages by angle (90, 180, 270). pages=None means all pages."""
    if angle not in (90, 180, 270, -90, -180, -270):
        raise ValueError("Angle doit être 90, 180 ou 270.")
    angle = angle % 360

    doc = fitz.open(path)
    targets = set(pages) if pages is not None else set(range(doc.page_count))
    for i in targets:
        if 0 <= i < doc.page_count:
            page = doc[i]
            page.set_rotation((page.rotation + angle) % 360)
    out = output_path(prefix="rotated")
    doc.save(out)
    doc.close()
    return out


def delete_pages(path: Path, pages: Sequence[int]) -> Path:
    """Delete selected 0-based pages."""
    doc = fitz.open(path)
    # delete from highest index to lowest
    for i in sorted(set(pages), reverse=True):
        if 0 <= i < doc.page_count:
            doc.delete_page(i)
    if doc.page_count == 0:
        doc.close()
        raise ValueError("Impossible de supprimer toutes les pages.")
    out = output_path(prefix="edited")
    doc.save(out)
    doc.close()
    return out


def get_pdf_info(path: Path) -> dict:
    doc = fitz.open(path)
    info = {
        "page_count": doc.page_count,
        "metadata": doc.metadata or {},
        "pages": [],
    }
    for i, page in enumerate(doc):
        rect = page.rect
        info["pages"].append(
            {
                "index": i,
                "number": i + 1,
                "width": round(rect.width, 2),
                "height": round(rect.height, 2),
                "rotation": page.rotation,
            }
        )
    doc.close()
    return info


def render_page_preview(path: Path, page_index: int, dpi: int = 120) -> bytes:
    """Render a single page as PNG bytes."""
    doc = fitz.open(path)
    if page_index < 0 or page_index >= doc.page_count:
        doc.close()
        raise IndexError("Page hors limites.")
    page = doc[page_index]
    zoom = dpi / 72.0
    mat = fitz.Matrix(zoom, zoom)
    pix = page.get_pixmap(matrix=mat, alpha=False)
    data = pix.tobytes("png")
    doc.close()
    return data


def redact_regions(
    path: Path,
    redactions: list[dict],
    fill_color: tuple[float, float, float] = (0, 0, 0),
) -> Path:
    """
    Apply secure redaction.
    Each redaction: {page: int (0-based), x0, y0, x1, y1} in PDF points,
    or {page, x, y, width, height} with normalized 0-1 coords relative to page.
    """
    doc = fitz.open(path)
    for item in redactions:
        page_idx = int(item["page"])
        if page_idx < 0 or page_idx >= doc.page_count:
            continue
        page = doc[page_idx]
        rect = page.rect

        if "x0" in item:
            r = fitz.Rect(item["x0"], item["y0"], item["x1"], item["y1"])
        else:
            # normalized coordinates (0-1)
            x = float(item["x"]) * rect.width
            y = float(item["y"]) * rect.height
            w = float(item["width"]) * rect.width
            h = float(item["height"]) * rect.height
            r = fitz.Rect(x, y, x + w, y + h)

        page.add_redact_annot(r, fill=fill_color)

    for page in doc:
        page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_PIXELS)

    out = output_path(prefix="redacted")
    doc.save(out, garbage=4, deflate=True)
    doc.close()
    return out


def search_and_redact(
    path: Path,
    texts: Sequence[str],
    fill_color: tuple[float, float, float] = (0, 0, 0),
) -> Path:
    """Find text occurrences and redact them securely."""
    doc = fitz.open(path)
    for page in doc:
        for text in texts:
            if not text or not text.strip():
                continue
            for rect in page.search_for(text.strip()):
                page.add_redact_annot(rect, fill=fill_color)
        page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_PIXELS)

    out = output_path(prefix="redacted")
    doc.save(out, garbage=4, deflate=True)
    doc.close()
    return out
