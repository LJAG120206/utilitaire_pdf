"""Shared utilities for PDF handling."""
from __future__ import annotations

import re
import uuid
from pathlib import Path
from typing import Iterable

from fastapi import HTTPException, UploadFile

from app.config import get_settings


PDF_CONTENT_TYPES = {
    "application/pdf",
    "application/x-pdf",
    "application/acrobat",
    "applications/vnd.pdf",
    "text/pdf",
    "text/x-pdf",
}

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"}
IMAGE_CONTENT_TYPES = {
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "image/gif",
    "image/bmp",
    "image/x-png",
}
_IMAGE_EXT_FROM_TYPE = {
    "image/png": ".png",
    "image/x-png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/bmp": ".bmp",
}


def new_job_id() -> str:
    return uuid.uuid4().hex


def sanitize_filename(name: str) -> str:
    name = Path(name).name
    name = re.sub(r"[^\w.\- ]+", "_", name, flags=re.UNICODE)
    return name[:180] or "document.pdf"


async def save_upload(file: UploadFile, dest_dir: Path | None = None) -> Path:
    settings = get_settings()
    dest_dir = dest_dir or settings.upload_path
    dest_dir.mkdir(parents=True, exist_ok=True)

    if file.content_type and file.content_type not in PDF_CONTENT_TYPES:
        # Allow empty/unknown content-type from some browsers
        if file.content_type not in ("application/octet-stream", ""):
            if not (file.filename or "").lower().endswith(".pdf"):
                raise HTTPException(status_code=400, detail="Seuls les fichiers PDF sont acceptés.")

    filename = sanitize_filename(file.filename or "document.pdf")
    if not filename.lower().endswith(".pdf"):
        filename += ".pdf"

    dest = dest_dir / f"{new_job_id()}_{filename}"
    size = 0
    chunk_size = 1024 * 1024

    with dest.open("wb") as out:
        while True:
            chunk = await file.read(chunk_size)
            if not chunk:
                break
            size += len(chunk)
            if size > settings.max_upload_bytes:
                out.close()
                dest.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=413,
                    detail=f"Fichier trop volumineux (max {settings.max_upload_size_mb} Mo).",
                )
            out.write(chunk)

    if size == 0:
        dest.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Fichier vide.")

    return dest


async def save_uploads(files: Iterable[UploadFile]) -> list[Path]:
    paths: list[Path] = []
    try:
        for f in files:
            paths.append(await save_upload(f))
    except Exception:
        for p in paths:
            p.unlink(missing_ok=True)
        raise
    return paths


async def save_image_upload(file: UploadFile, dest_dir: Path | None = None) -> Path:
    """Save an uploaded raster image with the same size limits as PDFs."""
    settings = get_settings()
    dest_dir = dest_dir or settings.upload_path
    dest_dir.mkdir(parents=True, exist_ok=True)

    filename = sanitize_filename(file.filename or "image.png")
    suffix = Path(filename).suffix.lower()
    ctype = (file.content_type or "").lower()

    if suffix not in IMAGE_EXTENSIONS:
        inferred = _IMAGE_EXT_FROM_TYPE.get(ctype)
        if inferred:
            filename += inferred
            suffix = inferred
        elif ctype in ("application/octet-stream", ""):
            raise HTTPException(
                status_code=400,
                detail="Seules les images (PNG, JPEG, WebP, GIF, BMP) sont acceptées.",
            )
        else:
            raise HTTPException(
                status_code=400,
                detail="Seules les images (PNG, JPEG, WebP, GIF, BMP) sont acceptées.",
            )

    dest = dest_dir / f"{new_job_id()}_{filename}"
    size = 0
    chunk_size = 1024 * 1024

    with dest.open("wb") as out:
        while True:
            chunk = await file.read(chunk_size)
            if not chunk:
                break
            size += len(chunk)
            if size > settings.max_upload_bytes:
                out.close()
                dest.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=413,
                    detail=f"Fichier trop volumineux (max {settings.max_upload_size_mb} Mo).",
                )
            out.write(chunk)

    if size == 0:
        dest.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Fichier vide.")

    return dest


async def save_image_uploads(files: Iterable[UploadFile]) -> list[Path]:
    paths: list[Path] = []
    try:
        for f in files:
            paths.append(await save_image_upload(f))
    except Exception:
        for p in paths:
            p.unlink(missing_ok=True)
        raise
    return paths


def parse_page_ranges(spec: str, page_count: int) -> list[int]:
    """
    Parse page ranges like '1-3,5,7-9' into 0-based page indices.
    """
    if not spec or not spec.strip():
        raise HTTPException(status_code=400, detail="Plage de pages invalide.")

    pages: set[int] = set()
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            start_s, end_s = part.split("-", 1)
            try:
                start, end = int(start_s), int(end_s)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=f"Plage invalide: {part}") from exc
            if start > end:
                start, end = end, start
            for p in range(start, end + 1):
                if 1 <= p <= page_count:
                    pages.add(p - 1)
        else:
            try:
                p = int(part)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=f"Page invalide: {part}") from exc
            if 1 <= p <= page_count:
                pages.add(p - 1)

    if not pages:
        raise HTTPException(status_code=400, detail="Aucune page valide dans la plage.")

    return sorted(pages)


def output_path(suffix: str = "pdf", prefix: str = "result") -> Path:
    settings = get_settings()
    return settings.output_path / f"{prefix}_{new_job_id()}.{suffix.lstrip('.')}"


def cleanup_paths(*paths: Path) -> None:
    for p in paths:
        try:
            if p and p.exists():
                p.unlink()
        except OSError:
            pass
