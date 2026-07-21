"""Split / extract PDF router."""
from __future__ import annotations

import zipfile
from pathlib import Path

from fastapi import APIRouter, File, Form, UploadFile, HTTPException
from fastapi.responses import FileResponse
import fitz

from app.services import pdf_ops
from app.utils import save_upload, cleanup_paths, parse_page_ranges, output_path

router = APIRouter(prefix="/split", tags=["split"])


@router.post("")
async def split_pdf(
    file: UploadFile = File(...),
    pages: str = Form(..., description="Ex: 1-3,5,8"),
):
    path = await save_upload(file)
    try:
        doc = fitz.open(path)
        page_count = doc.page_count
        doc.close()
        indices = parse_page_ranges(pages, page_count)
        out = pdf_ops.split_pdf(path, indices)
    except HTTPException:
        cleanup_paths(path)
        raise
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(path)
        raise HTTPException(status_code=500, detail=f"Échec du découpage: {exc}") from exc
    finally:
        cleanup_paths(path)

    return FileResponse(path=out, filename="extracted.pdf", media_type="application/pdf")


@router.post("/all")
async def split_all_pages(file: UploadFile = File(...)):
    """Split every page into individual PDFs, returned as a ZIP."""
    path = await save_upload(file)
    outs: list[Path] = []
    zip_path = None
    try:
        outs = pdf_ops.split_into_singles(path)
        zip_path = output_path(suffix="zip", prefix="pages")
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            for i, p in enumerate(outs):
                zf.write(p, arcname=f"page_{i + 1}.pdf")
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(path, *outs)
        if zip_path:
            cleanup_paths(zip_path)
        raise HTTPException(status_code=500, detail=f"Échec du découpage: {exc}") from exc
    finally:
        cleanup_paths(path, *outs)

    return FileResponse(
        path=zip_path,
        filename="pages.zip",
        media_type="application/zip",
    )
