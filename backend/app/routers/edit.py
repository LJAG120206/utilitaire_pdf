"""Edit PDF router: reorder, rotate, delete pages, info, preview."""
from __future__ import annotations

import json

from fastapi import APIRouter, File, Form, UploadFile, HTTPException
from fastapi.responses import FileResponse, Response
import fitz

from app.services import pdf_ops
from app.utils import save_upload, cleanup_paths, parse_page_ranges

router = APIRouter(prefix="/edit", tags=["edit"])


@router.post("/reorder")
async def reorder(
    file: UploadFile = File(...),
    order: str = Form(..., description='JSON array of 1-based page numbers, e.g. "[3,1,2]"'),
):
    path = await save_upload(file)
    try:
        try:
            order_list = json.loads(order)
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=400, detail="order doit être un JSON array.") from exc
        if not isinstance(order_list, list) or not order_list:
            raise HTTPException(status_code=400, detail="order invalide.")
        indices = [int(p) - 1 for p in order_list]
        out = pdf_ops.reorder_pages(path, indices)
    except HTTPException:
        cleanup_paths(path)
        raise
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(path)
        raise HTTPException(status_code=500, detail=f"Échec de la réorganisation: {exc}") from exc
    finally:
        cleanup_paths(path)

    return FileResponse(path=out, filename="reordered.pdf", media_type="application/pdf")


@router.post("/rotate")
async def rotate(
    file: UploadFile = File(...),
    angle: int = Form(90),
    pages: str = Form("", description="Plages optionnelles (1-based). Vide = toutes les pages."),
):
    path = await save_upload(file)
    try:
        page_indices = None
        if pages.strip():
            doc = fitz.open(path)
            page_count = doc.page_count
            doc.close()
            page_indices = parse_page_ranges(pages, page_count)
        out = pdf_ops.rotate_pages(path, page_indices, angle)
    except ValueError as exc:
        cleanup_paths(path)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except HTTPException:
        cleanup_paths(path)
        raise
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(path)
        raise HTTPException(status_code=500, detail=f"Échec de la rotation: {exc}") from exc
    finally:
        cleanup_paths(path)

    return FileResponse(path=out, filename="rotated.pdf", media_type="application/pdf")


@router.post("/delete")
async def delete_pages(
    file: UploadFile = File(...),
    pages: str = Form(..., description="Pages à supprimer, ex: 2,4-6"),
):
    path = await save_upload(file)
    try:
        doc = fitz.open(path)
        page_count = doc.page_count
        doc.close()
        indices = parse_page_ranges(pages, page_count)
        out = pdf_ops.delete_pages(path, indices)
    except ValueError as exc:
        cleanup_paths(path)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except HTTPException:
        cleanup_paths(path)
        raise
    except Exception as exc:  # noqa: BLE001
        cleanup_paths(path)
        raise HTTPException(status_code=500, detail=f"Échec de la suppression: {exc}") from exc
    finally:
        cleanup_paths(path)

    return FileResponse(path=out, filename="edited.pdf", media_type="application/pdf")


@router.post("/info")
async def pdf_info(file: UploadFile = File(...)):
    path = await save_upload(file)
    try:
        return pdf_ops.get_pdf_info(path)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Impossible de lire le PDF: {exc}") from exc
    finally:
        cleanup_paths(path)


@router.post("/preview")
async def preview_page(
    file: UploadFile = File(...),
    page: int = Form(1, description="Numéro de page (1-based)"),
    dpi: int = Form(120),
):
    path = await save_upload(file)
    try:
        data = pdf_ops.render_page_preview(path, page - 1, dpi=dpi)
        return Response(content=data, media_type="image/png")
    except IndexError as exc:
        raise HTTPException(status_code=400, detail="Page hors limites.") from exc
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Échec de la prévisualisation: {exc}") from exc
    finally:
        cleanup_paths(path)
