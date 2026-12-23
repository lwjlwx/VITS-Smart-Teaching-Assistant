# app/api/routers.py
from fastapi import APIRouter
from .endpoints import auth, upload,models,audios

router = APIRouter()
router.include_router(auth.router, prefix="/auth", tags=["auth"])
router.include_router(upload.router, prefix="/upload", tags=["upload"])
router.include_router(models.router, prefix="/models", tags=["models"])
router.include_router(audios.router, prefix="/audios", tags=["audios"])