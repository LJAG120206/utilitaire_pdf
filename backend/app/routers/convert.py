"""Convert PDF router."""
from __future__ import annotations

import zipfile
from pathlib import Path

from fastapi import APIRouter, File, Form, UploadFile, HTTPException
from fastapi.responses import FileResponse

from app.services import convert_ocr
from app.utils import save_upload, cleanup_paths, output_path, new_job_id
from app.config import get_settings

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
async def images_to_pdf(files: list[UploadFile] = File(...)):
    if not files:
        raise HTTPException(status_code=400, detail="Au moins une image est requise.")

    settings = get_settings()
    paths: list[Path] = []
    try:
        for f in files:
            dest = settings.upload_path / f"{new_job_id()}_{f.filename or 'image.png'}"
            content = await f.read()
            dest.write_bytes(content)
            paths.append(dest)
        out = convert_ocr.images_to_pdf(paths)
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(*paths)
        raise HTTPException(status_code=500, detail=f"Échec de la conversion: {exc}") from exc
    finally:
        cleanup_paths(*paths)

    return FileResponse(path=out, filename="from_images.pdf", media_type="application/pdf")
