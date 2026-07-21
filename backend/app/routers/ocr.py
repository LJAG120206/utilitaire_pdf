"""OCR router."""
from __future__ import annotations

from fastapi import APIRouter, File, Form, UploadFile, HTTPException
from fastapi.responses import FileResponse, JSONResponse

from app.services import convert_ocr
from app.utils import save_upload, cleanup_paths

router = APIRouter(prefix="/ocr", tags=["ocr"])


@router.post("")
async def run_ocr(
    file: UploadFile = File(...),
    lang: str = Form("fra+eng"),
    dpi: int = Form(200),
    as_pdf: str = Form("false"),
):
    path = await save_upload(file)
    want_pdf = str(as_pdf).lower() in ("1", "true", "yes", "on")
    try:
        result = convert_ocr.ocr_pdf(path, lang=lang, dpi=dpi)
        if want_pdf:
            return FileResponse(
                path=result["pdf_path"],
                filename="ocr_result.pdf",
                media_type="application/pdf",
            )
        return JSONResponse(
            {
                "pages": result["pages"],
                "full_text": result["full_text"],
            }
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Échec OCR: {exc}") from exc
    finally:
        cleanup_paths(path)
