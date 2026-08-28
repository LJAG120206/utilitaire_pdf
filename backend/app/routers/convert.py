"""Convert PDF router."""
from __future__ import annotations

import zipfile
from pathlib import Path

from fastapi import APIRouter, File, Form, UploadFile, HTTPException
from fastapi.responses import FileResponse

from app.services import convert_ocr
from app.utils import save_upload, save_image_uploads, cleanup_paths, output_path, sanitize_filename

router = APIRouter(prefix="/convert", tags=["convert"])


@router.post("/to-images")
async def pdf_to_images(
    file: UploadFile = File(...),
    dpi: int = Form(150),
):
    path = await save_upload(file)
    outs: list[Path] = []
    zip_path = None
    try:
        try:
            outs = convert_ocr.pdf_to_images(path, dpi=dpi)
        except Exception:
            outs = convert_ocr.pdf_to_images_fitz(path, dpi=dpi)

        zip_path = output_path(suffix="zip", prefix="images")
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            for i, p in enumerate(outs):
                zf.write(p, arcname=f"page_{i + 1}.png")
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(path, *outs)
        if zip_path:
            cleanup_paths(zip_path)
        raise HTTPException(status_code=500, detail=f"Échec de la conversion: {exc}") from exc
    finally:
        cleanup_paths(path, *outs)

    return FileResponse(path=zip_path, filename="pages.zip", media_type="application/zip")


@router.post("/from-images")
async def images_to_pdf(
    files: list[UploadFile] = File(...),
    page_format: str = Form("a4"),
    output_name: str = Form("images"),
):
    if not files:
        raise HTTPException(status_code=400, detail="Au moins une image est requise.")

    paths: list[Path] = []
    try:
        paths = await save_image_uploads(files)
        out = convert_ocr.images_to_pdf(paths, page_format=page_format)
    except HTTPException:
        cleanup_paths(*paths)
        raise
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(*paths)
        raise HTTPException(status_code=500, detail=f"Échec de la conversion: {exc}") from exc
    finally:
        cleanup_paths(*paths)

    filename = sanitize_filename(output_name or "images")
    if not filename.lower().endswith(".pdf"):
        filename += ".pdf"
    return FileResponse(path=out, filename=filename, media_type="application/pdf")


@router.post("/merge-images")
async def merge_images(
    files: list[UploadFile] = File(...),
    direction: str = Form("vertical"),
    align: str = Form("center"),
    background: str = Form("white"),
    gap: int = Form(0),
    output_name: str = Form("fusion"),
):
    if len(files) < 2:
        raise HTTPException(status_code=400, detail="Au moins 2 images sont requises.")

    paths: list[Path] = []
    try:
        paths = await save_image_uploads(files)
        out = convert_ocr.merge_images(
            paths,
            direction=direction,
            align=align,
            background=background,
            gap=gap,
        )
    except HTTPException:
        cleanup_paths(*paths)
        raise
    except ValueError as exc:
        cleanup_paths(*paths)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(*paths)
        raise HTTPException(status_code=500, detail=f"Échec de la fusion: {exc}") from exc
    finally:
        cleanup_paths(*paths)

    filename = sanitize_filename(output_name or "fusion")
    if not filename.lower().endswith(".png"):
        filename += ".png"
    return FileResponse(path=out, filename=filename, media_type="image/png")
