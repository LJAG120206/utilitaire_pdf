"""Redaction (secure masking) router."""
from __future__ import annotations

import json

from fastapi import APIRouter, File, Form, UploadFile, HTTPException
from fastapi.responses import FileResponse

from app.services import pdf_ops
from app.utils import save_upload, cleanup_paths

router = APIRouter(prefix="/redact", tags=["redact"])


@router.post("/regions")
async def redact_regions(
    file: UploadFile = File(...),
    regions: str = Form(
        ...,
        description='JSON: [{"page":0,"x":0.1,"y":0.2,"width":0.3,"height":0.05}, ...]',
    ),
):
    path = await save_upload(file)
    try:
        try:
            items = json.loads(regions)
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=400, detail="regions doit être un JSON valide.") from exc
        if not isinstance(items, list) or not items:
            raise HTTPException(status_code=400, detail="Au moins une zone de masquage est requise.")
        out = pdf_ops.redact_regions(path, items)
    except HTTPException:
        cleanup_paths(path)
        raise
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(path)
        raise HTTPException(status_code=500, detail=f"Échec du masquage: {exc}") from exc
    finally:
        cleanup_paths(path)

    return FileResponse(path=out, filename="redacted.pdf", media_type="application/pdf")


@router.post("/text")
async def redact_text(
    file: UploadFile = File(...),
    texts: str = Form(..., description="Textes à caviarder, séparés par | ou JSON array"),
):
    path = await save_upload(file)
    try:
        raw = texts.strip()
        if raw.startswith("["):
            try:
                items = json.loads(raw)
            except json.JSONDecodeError as exc:
                raise HTTPException(status_code=400, detail="texts JSON invalide.") from exc
        else:
            items = [t.strip() for t in raw.split("|") if t.strip()]
        if not items:
            raise HTTPException(status_code=400, detail="Aucun texte à masquer.")
        out = pdf_ops.search_and_redact(path, items)
    except HTTPException:
        cleanup_paths(path)
        raise
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(path)
        raise HTTPException(status_code=500, detail=f"Échec du masquage: {exc}") from exc
    finally:
        cleanup_paths(path)

    return FileResponse(path=out, filename="redacted.pdf", media_type="application/pdf")
