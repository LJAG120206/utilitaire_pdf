"""PDF Toolbox — FastAPI application entrypoint."""
from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.routers import merge, split, edit, convert, ocr, redact


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    settings.temp_path.mkdir(parents=True, exist_ok=True)
    settings.output_path.mkdir(parents=True, exist_ok=True)
    yield


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description="Utilitaire PDF local — fusion, découpage, édition, masquage, OCR.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_PREFIX = "/api"
app.include_router(merge.router, prefix=API_PREFIX)
app.include_router(split.router, prefix=API_PREFIX)
app.include_router(edit.router, prefix=API_PREFIX)
app.include_router(convert.router, prefix=API_PREFIX)
app.include_router(ocr.router, prefix=API_PREFIX)
app.include_router(redact.router, prefix=API_PREFIX)


@app.get("/api/health")
async def health():
    return {"status": "ok", "app": settings.app_name}


# Frontend static files
FRONTEND_DIR = Path(__file__).resolve().parent.parent.parent / "frontend"

if FRONTEND_DIR.exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIR), name="assets")

    @app.get("/")
    async def index():
        return FileResponse(FRONTEND_DIR / "index.html")

    @app.get("/css/{file_path:path}")
    async def css_files(file_path: str):
        return FileResponse(FRONTEND_DIR / "css" / file_path)

    @app.get("/js/{file_path:path}")
    async def js_files(file_path: str):
        return FileResponse(FRONTEND_DIR / "js" / file_path)
