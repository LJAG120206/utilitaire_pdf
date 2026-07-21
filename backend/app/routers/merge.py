"""Merge PDF router."""
from __future__ import annotations

from fastapi import APIRouter, File, UploadFile, HTTPException
from fastapi.responses import FileResponse

from app.services import pdf_ops
from app.utils import save_uploads, cleanup_paths

router = APIRouter(prefix="/merge", tags=["merge"])


@router.post("")
async def merge_pdfs(files: list[UploadFile] = File(...)):
    if len(files) < 2:
        raise HTTPException(status_code=400, detail="Au moins 2 fichiers PDF sont requis.")

    paths = await save_uploads(files)
    try:
        out = pdf_ops.merge_pdfs(paths)
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(*paths)
        raise HTTPException(status_code=500, detail=f"Échec de la fusion: {exc}") from exc
    finally:
        cleanup_paths(*paths)

    return FileResponse(
        path=out,
        filename="merged.pdf",
        media_type="application/pdf",
    )
