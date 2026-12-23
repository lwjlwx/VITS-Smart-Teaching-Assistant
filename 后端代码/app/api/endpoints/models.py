from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import FileResponse, JSONResponse,StreamingResponse
from typing import Optional, List
from pydantic import BaseModel
from datetime import datetime
import glob
import os
import shutil
from sqlalchemy.ext.asyncio import AsyncSession
import httpx
import os
import shutil
import tempfile
import uuid
import glob
import requests
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse
from pydantic import BaseModel
from gradio_client import Client,file
from typing import List, Optional
import zipfile
import time
from gradio_client import file
# 添加用户认证相关导入
from app.core.security import get_current_user
from app.models.user import User

# 修正导入路径
from app.database import get_db
from app.models.model import ModelDB, ModelHistory, ModelType
from app.schemas.models import (
    ModelResponse, 
    ModelListResponse, 
    ModelCreate, 
    ModelUpdate, 
    HistoryResponse, 
    HistoryListResponse
)

router = APIRouter()

# 添加获取当前用户模型的接口
@router.get("/my", response_model=ModelListResponse)
async def get_my_models(
    page: int = Query(1, ge=1),
    page_size: int = Query(8, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    获取当前用户上传的所有模型
    """
    # 查询当前用户的未删除模型
    total = await db.run_sync(lambda s: s.query(ModelDB).filter(
        ModelDB.created_by == current_user.id,
        ModelDB.is_deleted == False
    ).count())
    
    models = await db.run_sync(lambda s: s.query(ModelDB).filter(
        ModelDB.created_by == current_user.id,
        ModelDB.is_deleted == False
    ).order_by(ModelDB.updated_at.desc())
    .offset((page - 1) * page_size)
    .limit(page_size)
    .all())
    
    # 转换为响应格式
    result = [model.to_dict() for model in models]
    
    return {
        "models": result,
        "total": total,
        "page": page,
        "pageSize": page_size
    }

# 模型列表接口
@router.get("/{model_type}", response_model=ModelListResponse)
async def get_models(
    model_type: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(8, ge=1, le=50),
    show_all: bool = Query(False, description="是否显示所有用户的模型"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    获取指定类型的模型列表，支持分页，默认只显示当前用户的模型
    """
    if model_type not in ["sovits", "gpt"]:
        raise HTTPException(status_code=400, detail="不支持的模型类型")
    
    # 获取模型类型ID - 修改为异步查询
    type_id = await db.run_sync(lambda s: s.query(ModelType.id).filter(ModelType.type_name == model_type).first())
    if not type_id:
        raise HTTPException(status_code=404, detail="模型类型不存在")
    
    # 构建基本查询条件
    query_filters = [
        ModelDB.type_id == type_id[0],
        ModelDB.is_deleted == False
    ]
    
    # 如果不是显示所有，则只显示当前用户的模型
    if not show_all:
        query_filters.append(ModelDB.created_by == current_user.id)
    
    # 查询总数
    total = await db.run_sync(lambda s: s.query(ModelDB).filter(*query_filters).count())
    
    # 查询分页数据
    models = await db.run_sync(lambda s: s.query(ModelDB).filter(*query_filters)
        .order_by(ModelDB.updated_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all())
    
    # 转换为响应格式
    result = [model.to_dict() for model in models]
    
    return {
        "models": result,
        "total": total,
        "page": page,
        "pageSize": page_size
    }



# 上传模型接口
@router.post("/upload", response_model=ModelResponse)
async def upload_model(
    file: UploadFile = File(...),
    model_type: str = Form(...),
    name: str = Form(...),
    description: str = Form(""),
    # 添加当前用户依赖
    current_user: User = Depends(get_current_user),
    # 修改为异步会话
    db: AsyncSession = Depends(get_db)
):
    """
    上传新模型文件到七牛云
    """
    if model_type not in ["sovits", "gpt"]:
        raise HTTPException(status_code=400, detail="不支持的模型类型")
    
    # 获取模型类型ID - 修改为异步查询
    type_id = await db.run_sync(lambda s: s.query(ModelType.id).filter(ModelType.type_name == model_type).first())
    if not type_id:
        raise HTTPException(status_code=404, detail="模型类型不存在")
    
    # 获取文件格式
    file_format = file.filename.split(".")[-1].lower()
    
    # 读取文件内容
    file_content = await file.read()
    file_size = len(file_content)
    
    # 导入七牛云配置和上传工具
    from app.config.qiniu import QiniuConfig
    from app.utils.qiniu_uploader import QiniuUploader
    
    # 初始化七牛云上传器
    uploader = QiniuUploader(
        access_key=QiniuConfig.ACCESS_KEY,
        secret_key=QiniuConfig.SECRET_KEY,
        bucket_name=QiniuConfig.BUCKET_NAME,
        domain=QiniuConfig.DOMAIN
    )
    
    # 生成远程文件名
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    remote_key = f"models/{model_type}/{timestamp}_{file.filename}"
    
    # 上传文件到七牛云
    upload_result = uploader.upload_data(
        data=file_content,
        remote_key=remote_key,
        mime_type=f"application/{file_format}" if file_format not in ["pth", "ckpt"] else "application/octet-stream"
    )
    
    if upload_result['status'] != 'success':
        raise HTTPException(status_code=500, detail=f"文件上传失败: {upload_result.get('error', '未知错误')}")
    
    # 创建模型记录
    new_model = ModelDB(
        name=name,
        description=description,
        type_id=type_id[0],
        file_url=upload_result['url'],  # 使用七牛云返回的URL
        file_size=file_size,
        format=file_format,
        is_deleted=False,
        created_at=datetime.now(),
        updated_at=datetime.now(),
        created_by=current_user.id,  # 使用当前用户ID
        creator_username=current_user.username  # 添加创建者用户名
    )
    
    db.add(new_model)
    # 修改为异步提交
    await db.commit()
    await db.refresh(new_model)
    
    # 创建历史记录
    history = ModelHistory(
        model_id=new_model.id,
        action="create",
        description=f"创建模型: {name}",
        file_size=file_size,
        status="completed",
        operator_id=current_user.id,  # 使用当前用户ID
        operator_username=current_user.username,
        created_at=datetime.now()
    )
    
    db.add(history)
    # 修改为异步提交
    await db.commit()
    
    return {
        "success": True,
        "model": new_model.to_dict(),  # 使用to_dict方法
        "message": "模型上传成功"
    }

# 更新模型信息接口
@router.put("/{model_id}", response_model=ModelResponse)
async def update_model(
    model_id: int,
    model_data: ModelUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    更新模型信息
    """
    # 修改为异步查询
    model = await db.run_sync(lambda s: s.query(ModelDB).filter(ModelDB.id == model_id, ModelDB.is_deleted == False).first())
    if not model:
        raise HTTPException(status_code=404, detail="模型不存在或已删除")
    
    # 更新模型信息
    if model_data.name:
        model.name = model_data.name
    if model_data.description:
        model.description = model_data.description
    
    model.updated_at = datetime.now()
    # 修改为异步提交
    await db.commit()
    await db.refresh(model)
    
    # 创建历史记录
    history = ModelHistory(
        model_id=model.id,
        action="update",
        description=f"更新模型信息: {model.name}",
        file_size=model.file_size,
        status="completed",
        operator_id=current_user.id,
        operator_username=current_user.username,
        created_at=datetime.now()
    )
    
    db.add(history)
    # 修改为异步提交
    await db.commit()
    
    return {
        "success": True,
        "model": model.to_dict(),
        "message": "模型信息更新成功"
    }

# 删除模型接口
@router.delete("/{model_id}", response_model=dict)
async def delete_model(
    model_id: int,
    current_user: User = Depends(get_current_user),  # 保留当前用户依赖，用于记录操作者
    db: AsyncSession = Depends(get_db)
):
    """
    软删除模型
    """
    # 修改为异步查询，不需要检查用户ID，只检查模型是否存在且未删除
    model = await db.run_sync(lambda s: s.query(ModelDB).filter(ModelDB.id == model_id, ModelDB.is_deleted == False).first())
    if not model:
        raise HTTPException(status_code=404, detail="模型不存在或已删除")
    
    # 软删除模型
    model.is_deleted = True
    model.updated_at = datetime.now()
    # 修改为异步提交
    await db.commit()
    
    # 创建历史记录，记录操作者信息
    history = ModelHistory(
        model_id=model.id,
        action="delete",
        description=f"删除模型: {model.name}",
        file_size=model.file_size,
        status="completed",
        operator_id=current_user.id,  # 记录操作者ID
        operator_username=current_user.username,  # 记录操作者用户名
        created_at=datetime.now()
    )
    
    db.add(history)
    # 修改为异步提交
    await db.commit()
    
    return {
        "success": True,
        "message": "模型删除成功"
    }

# 恢复模型接口
@router.post("/{model_id}/restore", response_model=dict)
async def restore_model(
    model_id: int,
    current_user: User = Depends(get_current_user),  # 保留当前用户依赖，用于记录操作者
    db: AsyncSession = Depends(get_db)
):
    """
    恢复已删除的模型
    """
    # 修改为异步查询，不需要检查用户ID，只检查模型是否存在且已删除
    model = await db.run_sync(lambda s: s.query(ModelDB).filter(ModelDB.id == model_id, ModelDB.is_deleted == True).first())
    if not model:
        raise HTTPException(status_code=404, detail="模型不存在或未被删除")
    
    # 恢复模型
    model.is_deleted = False
    model.updated_at = datetime.now()
    # 修改为异步提交
    await db.commit()
    
    # 创建历史记录，记录操作者信息
    history = ModelHistory(
        model_id=model.id,
        action="restore",
        description=f"恢复模型: {model.name}",
        file_size=model.file_size,
        status="completed",
        operator_id=current_user.id,  # 记录操作者ID
        operator_username=current_user.username,  # 记录操作者用户名
        created_at=datetime.now()
    )
    
    db.add(history)
    # 修改为异步提交
    await db.commit()
    
    return {
        "success": True,
        "message": "模型恢复成功"
    }
# 下载模型接口
@router.get("/download/{model_id}")
async def download_model(
    model_id: int,
    db: AsyncSession = Depends(get_db)
):
    """
    下载模型文件 - 触发浏览器下载行为
    """
    # 查询模型信息
    model = await db.run_sync(lambda s: s.query(ModelDB).filter(ModelDB.id == model_id, ModelDB.is_deleted == False).first())
    if not model:
        raise HTTPException(status_code=404, detail="模型不存在或已删除")
    
    # 检查文件URL是否存在
    if not model.file_url:
        raise HTTPException(status_code=404, detail="模型文件URL不存在")
    
    #  使用StreamingResponse代理下载
    
    
    async def file_stream():
        async with httpx.AsyncClient() as client:
            async with client.stream("GET", model.file_url) as response:
                async for chunk in response.aiter_bytes():
                    yield chunk
    
    # 获取文件名并进行 URL 编码
    from urllib.parse import quote
    filename = model.file_url.split("/")[-1]
    if not filename:
        filename = f"{model.name}.{model.format}"
    encoded_filename = quote(filename)
    
    # 返回流式响应，设置 Content-Disposition 头触发下载
    return StreamingResponse(
        file_stream(),
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{encoded_filename}"',
            "Access-Control-Expose-Headers": "Content-Disposition"
        }
    )
    

# 获取历史记录接口
@router.get("/history/list", response_model=HistoryListResponse)
async def get_history(
    type: str = Query("all"),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    show_all: bool = Query(False, description="是否显示所有历史记录"),
    current_user: User = Depends(get_current_user),  # 添加当前用户依赖
    db: AsyncSession = Depends(get_db)
):
    """
    获取模型历史记录，支持分页、类型筛选
    默认只显示当前用户的操作历史，管理员可以查看所有历史
    """
    def build_query(session):
        query = session.query(ModelHistory)\
            .join(ModelDB, ModelHistory.model_id == ModelDB.id)\
            .join(ModelType, ModelDB.type_id == ModelType.id)
        
        # 根据类型筛选
        if type != "all":
            if type not in ["sovits", "gpt"]:
                raise HTTPException(status_code=400, detail="不支持的模型类型")
            query = query.filter(ModelType.type_name == type)
        
        # 如果不是显示所有，则只显示当前用户的历史记录
        if not show_all:
            query = query.filter(ModelHistory.operator_id == current_user.id)
            
        return query
    
    # 执行查询
    query = await db.run_sync(build_query)
    total = await db.run_sync(lambda s: query.count())
    histories = await db.run_sync(lambda s: 
        query.order_by(ModelHistory.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    
    # 转换为响应格式
    result = []
    for history in histories:
        model = await db.run_sync(lambda s: s.query(ModelDB).filter(ModelDB.id == history.model_id).first())
        model_type_result = await db.run_sync(lambda s: s.query(ModelType.type_name).filter(ModelType.id == model.type_id).first())
        model_type = model_type_result[0] if model_type_result else "未知类型"
        
        result.append({
            "id": history.id,
            "modelId": history.model_id,
            "type": model_type,
            "modelName": model.name,
            "action": history.action,
            "description": history.description,
            "fileSize": history.file_size,
            "format": model.format,
            "timestamp": history.created_at.isoformat(),
            "operator": history.operator_username,  # 直接使用存储的用户名
            "status": history.status,
            "isDeleted": model.is_deleted
        })
    
    return {
        "histories": result,
        "total": total,
        "page": page,
        "pageSize": page_size
    }


# 添加必要的导入
import tempfile
import uuid
import requests
import time
import shutil
from gradio_client import Client
from fastapi import BackgroundTasks

# 训练模型请求模型
class TrainingRequest(BaseModel):
    audio_url: str
    sovits_name: str
    gpt_name: str
    sovits_batch_size: int = 4
    sovits_total_epoch: int = 8
    sovits_text_low_lr_rate: float = 0.4
    sovits_save_every_epoch: int = 4
    gpt_batch_size: int = 4
    gpt_total_epoch: int = 15
    gpt_save_every_epoch: int = 5

# 下载音频文件
def download_audio(url: str, save_path: str) -> bool:
    try:
        response = requests.get(url, stream=True)
        response.raise_for_status()
        
        with open(save_path, 'wb') as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        return True
    except Exception as e:
        print(f"下载音频文件失败: {e}")
        return False

# 清理乐声保留人声
def delete_instrument_files(directory):
    try:
        for filename in os.listdir(directory):
            if filename.lower().startswith('instrument'):
                file_path = os.path.join(directory, filename)
                if os.path.isfile(file_path):
                    os.remove(file_path)
                    print(f"已删除文件: {filename}")
        print("删除乐器文件完成！")
    except Exception as e:
        print(f"删除过程中出错: {e}")

# 获取最新的SoVITS模型文件
def get_latest_sovits_model(directory, prefix):
    try:
        files = glob.glob(os.path.join(directory, f"{prefix}*.pth"))
        if not files:
            return None
        return max(files, key=os.path.getmtime)
    except Exception as e:
        print(f"获取最新SoVITS模型文件失败: {e}")
        return None

# 获取最新的GPT模型文件
def get_latest_gpt_model(directory, prefix):
    try:
        files = glob.glob(os.path.join(directory, f"{prefix}*.ckpt"))
        if not files:
            return None
        return max(files, key=os.path.getmtime)
    except Exception as e:
        print(f"获取最新GPT模型文件失败: {e}")
        return None

# 清空目录
def clean_directory(directory: str) -> bool:
    try:
        for filename in os.listdir(directory):
            file_path = os.path.join(directory, filename)
            if os.path.isfile(file_path):
                os.remove(file_path)
            elif os.path.isdir(file_path):
                shutil.rmtree(file_path)
        print("目录已清空")        
        return True
    except Exception as e:
        print(f"清空目录失败: {e}")
        return False

# 训练模型接口
@router.post("/train", response_model=dict)
async def train_voice_model(
    request: TrainingRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    通过音频URL训练语音模型
    """
    # 创建临时目录
    temp_dir = tempfile.mkdtemp()
    
    # 生成随机ID添加到用户名后
    random_id = str(uuid.uuid4())[:8]
    username_with_id = f"{current_user.username}_{random_id}"
    
    try:
        # 下载音频文件
        audio_path = os.path.join(temp_dir, f"{uuid.uuid4()}.wav")
        if not download_audio(request.audio_url, audio_path):
            raise HTTPException(status_code=500, detail="下载音频文件失败")
        
        print(f"音频文件已下载到: {audio_path}")
        
        # 1. UVR5处理 - 人声分离
        uvr_client = Client("http://localhost:9873/")
        uvr_result = uvr_client.predict(
            model_name="HP2_all_vocals",
            inp_root="",
            save_root_vocal=f"output/{username_with_id}/uvr5_opt",
            paths=[file(audio_path)],
            save_root_ins=f"output/{username_with_id}/uvr5_opt",
            agg=10,
            format0="wav",
            api_name="/uvr_convert"
        )
        print("UVR5处理完成")
        
        # 清理乐器文件
        target_dir = f"//wsl.localhost/Ubuntu/home/jiao/GPT-SoVITS/output/{username_with_id}/uvr5_opt"
        delete_instrument_files(target_dir)
        
        # 2. 音频切片
        slice_client = Client("http://127.0.0.1:9874/")
        slice_result = slice_client.predict(
            inp=f"output/{username_with_id}/uvr5_opt",
            opt_root=f"output/{username_with_id}/slicer_opt",
            threshold="-34",
            min_length="4000",
            min_interval="300",
            hop_size="10",
            max_sil_kept="500",
            _max=0.9,
            alpha=0.25,
            n_parts=4,
            api_name="/open_slice"
        )
        print("音频切片完成")
        
        # 3. ASR处理
        asr_client = Client("http://127.0.0.1:9874/")
        asr_result = asr_client.predict(
            asr_inp_dir=f"output/{username_with_id}/slicer_opt",
            asr_opt_dir=f"output/{username_with_id}/asr_opt",
            asr_model="达摩 ASR (中文)",
            asr_model_size="large",
            asr_lang="zh",
            asr_precision="float32",
            api_name="/open_asr"
        )
        print("ASR处理完成")
        
        # 4. 特征提取
        feature_client = Client("http://127.0.0.1:9874/")
        feature_result = feature_client.predict(
            inp_text=f"output/{username_with_id}/asr_opt/slicer_opt.list",
            inp_wav_dir=f"output/{username_with_id}/slicer_opt",
            exp_name=username_with_id,
            gpu_numbers1a="0-0",
            gpu_numbers1Ba="0-0",
            gpu_numbers1c="0-0",
            bert_pretrained_dir="GPT_SoVITS/pretrained_models/chinese-roberta-wwm-ext-large",
            ssl_pretrained_dir="GPT_SoVITS/pretrained_models/chinese-hubert-base",
            pretrained_s2G_path="GPT_SoVITS/pretrained_models/gsv-v2final-pretrained/s2G2333k.pth",
            api_name="/open1abc"
        )
        print("特征提取完成")
        
        # 5. SoVITS训练 - 使用前端传入的参数
        sovits_client = Client("http://127.0.0.1:9874/")
        sovits_result = sovits_client.predict(
            batch_size=request.sovits_batch_size,
            total_epoch=request.sovits_total_epoch,
            exp_name=username_with_id,
            text_low_lr_rate=request.sovits_text_low_lr_rate,
            if_save_latest=True,
            if_save_every_weights=True,
            save_every_epoch=request.sovits_save_every_epoch,
            gpu_numbers1Ba="0",
            pretrained_s2G="GPT_SoVITS/pretrained_models/gsv-v2final-pretrained/s2G2333k.pth",
            pretrained_s2D="GPT_SoVITS/pretrained_models/gsv-v2final-pretrained/s2D2333k.pth",
            if_grad_ckpt=False,
            lora_rank="32",
            api_name="/open1Ba"
        )
        print("SoVITS训练完成")
        
        # 6. GPT训练 - 使用前端传入的参数
        gpt_client = Client("http://localhost:9874/")
        gpt_result = gpt_client.predict(
            batch_size=request.gpt_batch_size,
            total_epoch=request.gpt_total_epoch,
            exp_name=username_with_id,
            if_dpo=False,
            if_save_latest=True,
            if_save_every_weights=True,
            save_every_epoch=request.gpt_save_every_epoch,
            gpu_numbers="0",
            pretrained_s1="GPT_SoVITS/pretrained_models/gsv-v2final-pretrained/s1bert25hz-5kh-longer-epoch=12-step=369668.ckpt",
            api_name="/open1Bb"
        )
        print("GPT训练完成")
        
        # 等待一段时间确保文件写入完成
        time.sleep(5)
        
        # 7. 获取生成的模型文件
        sovits_model_path = get_latest_sovits_model("//wsl.localhost/Ubuntu/home/jiao/GPT-SoVITS/SoVITS_weights_v2", username_with_id)
        gpt_model_path = get_latest_gpt_model("//wsl.localhost/Ubuntu/home/jiao/GPT-SoVITS/GPT_weights_v2", username_with_id)
        
        if not sovits_model_path or not gpt_model_path:
            raise HTTPException(status_code=500, detail="未找到生成的模型文件")
        
        # 导入七牛云配置和上传工具
        from app.config.qiniu import QiniuConfig
        from app.utils.qiniu_uploader import QiniuUploader
        
        # 初始化七牛云上传器
        uploader = QiniuUploader(
            access_key=QiniuConfig.ACCESS_KEY,
            secret_key=QiniuConfig.SECRET_KEY,
            bucket_name=QiniuConfig.BUCKET_NAME,
            domain=QiniuConfig.DOMAIN
        )
        
        # 上传SoVITS模型到七牛云
        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
        sovits_filename = os.path.basename(sovits_model_path)
        sovits_remote_key = f"models/sovits/{timestamp}_{sovits_filename}"
        
        print("sovits_model_path:", sovits_model_path)
        print("gpt_model_path:", gpt_model_path)

        with open(sovits_model_path, 'rb') as f:
            sovits_content = f.read()
            sovits_file_size = len(sovits_content)
        print("sovits_content loaded, size:", sovits_file_size)

        print("准备上传sovits模型到七牛云")
        try:
            sovits_upload_result = uploader.upload_data(
                data=sovits_content,
                remote_key=sovits_remote_key,
                mime_type="application/octet-stream"
            )
            print("sovits_upload_result:", sovits_upload_result)
        except Exception as e:
            import traceback
            print("上传sovits模型到七牛云时发生异常:", e)
            traceback.print_exc()
            raise HTTPException(status_code=500, detail=f"SoVITS模型上传异常: {str(e)}")
        
        # 上传GPT模型到七牛云
        gpt_filename = os.path.basename(gpt_model_path)
        gpt_remote_key = f"models/gpt/{timestamp}_{gpt_filename}"
        
        with open(gpt_model_path, 'rb') as f:
            gpt_content = f.read()
            gpt_file_size = len(gpt_content)
            
        gpt_upload_result = uploader.upload_data(
            data=gpt_content,
            remote_key=gpt_remote_key,
            mime_type="application/octet-stream"
        )
        print("gpt_upload_result:", gpt_upload_result)  # 新增调试
        if gpt_upload_result['status'] != 'success':
            raise HTTPException(status_code=500, detail=f"GPT模型上传失败: {gpt_upload_result.get('error', '未知错误')}")
        
        # 获取模型类型ID
        sovits_type_id = await db.run_sync(lambda s: s.query(ModelType.id).filter(ModelType.type_name == "sovits").first())
        gpt_type_id = await db.run_sync(lambda s: s.query(ModelType.id).filter(ModelType.type_name == "gpt").first())
        
        if not sovits_type_id or not gpt_type_id:
            raise HTTPException(status_code=404, detail="模型类型不存在")
        
        # 创建SoVITS模型记录
        sovits_model = ModelDB(
            name=request.sovits_name,
            description=f"通过训练生成的SoVITS模型，训练参数：batch_size={request.sovits_batch_size}, epochs={request.sovits_total_epoch}",
            type_id=sovits_type_id[0],
            file_url=sovits_upload_result['url'],
            file_size=sovits_file_size,
            format="pth",
            is_deleted=False,
            created_at=datetime.now(),
            updated_at=datetime.now(),
            created_by=current_user.id,
            creator_username=current_user.username
        )
        
        db.add(sovits_model)
        await db.commit()
        await db.refresh(sovits_model)
        
        # 创建SoVITS历史记录
        sovits_history = ModelHistory(
            model_id=sovits_model.id,
            action="create",
            description=f"训练生成SoVITS模型: {request.sovits_name}",
            file_size=sovits_file_size,
            status="completed",
            operator_id=current_user.id,
            operator_username=current_user.username,
            created_at=datetime.now()
        )
        
        db.add(sovits_history)
        await db.commit()
        
        # 创建GPT模型记录
        gpt_model = ModelDB(
            name=request.gpt_name,
            description=f"通过训练生成的GPT模型，训练参数：batch_size={request.gpt_batch_size}, epochs={request.gpt_total_epoch}",
            type_id=gpt_type_id[0],
            file_url=gpt_upload_result['url'],
            file_size=gpt_file_size,
            format="ckpt",
            is_deleted=False,
            created_at=datetime.now(),
            updated_at=datetime.now(),
            created_by=current_user.id,
            creator_username=current_user.username
        )
        
        db.add(gpt_model)
        await db.commit()
        await db.refresh(gpt_model)
        
        # 创建GPT历史记录
        gpt_history = ModelHistory(
            model_id=gpt_model.id,
            action="create",
            description=f"训练生成GPT模型: {request.gpt_name}",
            file_size=gpt_file_size,
            status="completed",
            operator_id=current_user.id,
            operator_username=current_user.username,
            created_at=datetime.now()
        )
        
        db.add(gpt_history)
        await db.commit()
        
        # 清理临时文件和目录
        def cleanup():
            try:
                # 清理WSL路径下的模型目录（只清理内容不删除文件夹）
                clean_directory("//wsl.localhost/Ubuntu/home/jiao/GPT-SoVITS/SoVITS_weights_v2")
                clean_directory("//wsl.localhost/Ubuntu/home/jiao/GPT-SoVITS/GPT_weights_v2")
                
                # 清理WSL路径下的日志目录
                logs_dir = f"//wsl.localhost/Ubuntu/home/jiao/GPT-SoVITS/logs/{username_with_id}"
                if os.path.exists(logs_dir):
                    clean_directory(logs_dir)
                    try:
                        os.rmdir(logs_dir)
                    except:
                        pass
                
                # 清理输出目录
                output_dir = f"//wsl.localhost/Ubuntu/home/jiao/GPT-SoVITS/output/{username_with_id}"
                if os.path.exists(output_dir):
                    clean_directory(output_dir)
                    try:
                        os.rmdir(output_dir)
                    except:
                        pass
                
                # 清理临时目录
                if os.path.exists(temp_dir):
                    shutil.rmtree(temp_dir)
                print("清理完成")
            except Exception as e:
                print(f"清理过程中出错: {e}")
        
        # 添加后台任务
        background_tasks.add_task(cleanup)
        
        return {
            "success": True,
            "message": "模型训练成功",
            "models": {
                "sovits": sovits_model.to_dict(),
                "gpt": gpt_model.to_dict()
            }
        }
    
    except Exception as e:
        # 发生错误时清理临时目录
        if os.path.exists(temp_dir):
            shutil.rmtree(temp_dir)
        raise HTTPException(status_code=500, detail=f"训练失败: {str(e)}")