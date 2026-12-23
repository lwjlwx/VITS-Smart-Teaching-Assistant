# app/api/endpoints/upload.py
from fastapi import APIRouter, UploadFile, File, Depends
from tempfile import NamedTemporaryFile
import os
from pathlib import Path
from app.utils.qiniu_uploader import QiniuUploader
from app.config.qiniu import QiniuConfig
import tempfile
from werkzeug.utils import secure_filename
from typing import List
router = APIRouter()

# 初始化七牛云上传器
uploader = QiniuUploader(
    access_key=QiniuConfig.ACCESS_KEY,
    secret_key=QiniuConfig.SECRET_KEY,
    bucket_name=QiniuConfig.BUCKET_NAME,
    domain=QiniuConfig.DOMAIN
)

def save_temp_file(file: UploadFile):
    temp_dir = Path(tempfile.gettempdir()) / "flask_uploads"
    temp_dir.mkdir(parents=True, exist_ok=True)
    temp_path = temp_dir / secure_filename(file.filename)
    with temp_path.open("wb") as buffer:
        buffer.write(file.file.read())
    return str(temp_path)

@router.post("/upload", tags=["upload"])
async def upload_file(file: UploadFile = File(...)):
    temp_path = save_temp_file(file)
    remote_key = f"uploads/{file.filename}"
    try:
        result = uploader.upload_file(temp_path, remote_key)
        return result
    finally:
        os.remove(temp_path)

@router.post("/batch-upload", tags=["upload"])
async def batch_upload(files: List[UploadFile] = File(...)):
    temp_dir = Path(tempfile.gettempdir()) / "flask_uploads"
    temp_dir.mkdir(parents=True, exist_ok=True)
    
    results = {}
    for file in files:
        temp_path = save_temp_file(file)
        remote_key = f"uploads/{file.filename}"
        try:
            results[file.filename] = uploader.upload_file(temp_path, remote_key)
        finally:
            os.remove(temp_path)
    
    return {"results": results}
