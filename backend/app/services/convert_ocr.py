"""Conversion and OCR services."""
from __future__ import annotations

import io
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


A4_PORTRAIT = (595.28, 841.89)  # PDF points
A4_LANDSCAPE = (841.89, 595.28)


def _pil_to_rgb(img: Image.Image) -> Image.Image:
    """Flatten transparency onto white, then convert to RGB."""
    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        rgba = img.convert("RGBA")
        background = Image.new("RGB", rgba.size, (255, 255, 255))
        background.paste(rgba, mask=rgba.split()[-1])
        return background
    return img.convert("RGB")


def images_to_pdf(image_paths: list[Path], page_format: str = "a4") -> Path:
    """Convert images into a single PDF (one image per page, order preserved)."""
    if not image_paths:
        raise ValueError("Aucune image fournie.")

    fmt = (page_format or "a4").strip().lower()
    if fmt not in ("a4", "original"):
        raise ValueError("Format de page invalide (a4 ou original).")

    doc = fitz.open()
    try:
        for path in image_paths:
            img = Image.open(path)
            try:
                rgb = _pil_to_rgb(img)
                w_px, h_px = rgb.size
                if w_px < 1 or h_px < 1:
                    raise ValueError(f"Image invalide: {path.name}")

                if fmt == "original":
                    dpi = 150.0
                    info_dpi = img.info.get("dpi")
                    if info_dpi and info_dpi[0]:
                        dpi = float(info_dpi[0])
                    dpi = min(max(dpi, 72.0), 600.0)
                    pw = max(w_px * 72.0 / dpi, 72.0)
                    ph = max(h_px * 72.0 / dpi, 72.0)
                else:
                    pw, ph = A4_LANDSCAPE if w_px > h_px else A4_PORTRAIT

                page = doc.new_page(width=pw, height=ph)
                buf = io.BytesIO()
                rgb.save(buf, format="PNG")
                page.insert_image(page.rect, stream=buf.getvalue(), keep_proportion=True)
            finally:
                img.close()

        out = output_path(prefix="from_images")
        doc.save(out, deflate=True)
        return out
    finally:
        doc.close()


MAX_MERGED_PIXELS = 80_000_000


def _to_rgba(img: Image.Image, flatten_white: bool) -> Image.Image:
    if flatten_white:
        return _pil_to_rgb(img).convert("RGBA")
    if img.mode == "RGBA":
        return img.copy()
    if img.mode in ("LA", "P") or (img.mode == "P" and "transparency" in img.info):
        return img.convert("RGBA")
    rgb = img.convert("RGB")
    return rgb.convert("RGBA")


def merge_images(
    image_paths: list[Path],
    direction: str = "vertical",
    align: str = "center",
    background: str = "white",
    gap: int = 0,
) -> Path:
    """Stitch images into a single PNG (order preserved)."""
    if len(image_paths) < 2:
        raise ValueError("Au moins 2 images sont requises.")

    direction = (direction or "vertical").strip().lower()
    if direction not in ("vertical", "horizontal"):
        raise ValueError("Direction invalide (vertical ou horizontal).")
    align = (align or "center").strip().lower()
    if align not in ("start", "center", "end"):
        raise ValueError("Alignement invalide (start, center ou end).")
    bg = (background or "white").strip().lower()
    if bg not in ("white", "transparent"):
        raise ValueError("Fond invalide (white ou transparent).")
    try:
        gap = int(gap or 0)
    except (TypeError, ValueError) as exc:
        raise ValueError("Espacement invalide.") from exc
    gap = max(0, min(gap, 128))

    flatten = bg == "white"
    opened: list[Image.Image] = []
    try:
        for path in image_paths:
            src = Image.open(path)
            try:
                converted = _to_rgba(src, flatten)
            finally:
                src.close()
            if converted.width < 1 or converted.height < 1:
                converted.close()
                raise ValueError(f"Image invalide: {path.name}")
            opened.append(converted)

        widths = [im.width for im in opened]
        heights = [im.height for im in opened]
        n = len(opened)
        if direction == "vertical":
            canvas_w = max(widths)
            canvas_h = sum(heights) + gap * (n - 1)
        else:
            canvas_w = sum(widths) + gap * (n - 1)
            canvas_h = max(heights)

        if canvas_w * canvas_h > MAX_MERGED_PIXELS:
            raise ValueError(
                "Image fusionnée trop grande. Réduisez le nombre ou la taille des PNG."
            )

        fill = (255, 255, 255, 0) if bg == "transparent" else (255, 255, 255, 255)
        canvas = Image.new("RGBA", (canvas_w, canvas_h), fill)
        cursor = 0
        for im in opened:
            if direction == "vertical":
                if align == "center":
                    x = (canvas_w - im.width) // 2
                elif align == "end":
                    x = canvas_w - im.width
                else:
                    x = 0
                canvas.paste(im, (x, cursor), im)
                cursor += im.height + gap
            else:
                if align == "center":
                    y = (canvas_h - im.height) // 2
                elif align == "end":
                    y = canvas_h - im.height
                else:
                    y = 0
                canvas.paste(im, (cursor, y), im)
                cursor += im.width + gap

        out = output_path(suffix="png", prefix="merged")
        if bg == "transparent":
            canvas.save(out, "PNG")
        else:
            canvas.convert("RGB").save(out, "PNG")
        canvas.close()
        return out
    finally:
        for im in opened:
            im.close()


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
