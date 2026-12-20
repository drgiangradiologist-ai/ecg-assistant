from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.pipeline.orchestrator import DISCLAIMER
from app.routers import analyses, images, library

settings = get_settings()

app = FastAPI(
    title="ECG Assistant API",
    version="0.1.0",
    description="API hỗ trợ học tập đọc ECG. " + DISCLAIMER,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.middleware("http")
async def disclaimer_header(request, call_next):
    response = await call_next(request)
    response.headers["X-Educational-Use-Only"] = "true"
    return response


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "vlm_mode": settings.vlm_mode}


app.include_router(images.router)
app.include_router(analyses.router)
app.include_router(library.router)
