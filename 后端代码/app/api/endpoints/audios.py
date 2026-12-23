from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query, Form
from fastapi.responses import FileResponse, StreamingResponse, RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
import os
import uuid
import shutil
from datetime import datetime
import json
import numpy as np
import requests
import tempfile
import glob
import base64
from pptx_tools import utils
from moviepy.editor import ImageClip, AudioFileClip, concatenate_videoclips
from openai import OpenAI
from gradio_client import Client, file
# 修正导入路径
from app.database import get_db
from app.models.audio import AudioSample, AudioFeature
from app.schemas import AudioSampleResponse
# 添加用户认证相关导入
from app.core.security import get_current_user
from app.models.user import User
    
# 导入七牛云配置和上传工具
from app.config.qiniu import QiniuConfig
from app.utils.qiniu_uploader import QiniuUploader
import librosa
from fastapi import BackgroundTasks


router = APIRouter()


# 获取所有音频样本
@router.get("/", response_model=List[AudioSampleResponse])
async def get_all_audio_samples(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    favorites_only: bool = Query(False),
    show_all: bool = Query(False, description="是否显示所有用户的音频"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # 构建查询，注意这里不应该是异步函数
    def build_query(session):
        query = session.query(AudioSample).filter(AudioSample.is_deleted == False)
        
        # 如果不是显示所有，则只显示当前用户的音频
        if not show_all:
            query = query.filter(AudioSample.created_by == current_user.id)
            
        if favorites_only:
            query = query.filter(AudioSample.is_favorite == True)
        
        return query.offset(skip).limit(limit).all()
    
    # 执行查询
    samples = await db.run_sync(build_query)
    return samples

# 获取当前用户的音频样本
@router.get("/my", response_model=List[AudioSampleResponse])
async def get_my_audio_samples(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    favorites_only: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # 构建查询
    def build_query(session):
        query = session.query(AudioSample).filter(
            AudioSample.is_deleted == False,
            AudioSample.created_by == current_user.id
        )
        
        if favorites_only:
            query = query.filter(AudioSample.is_favorite == True)
        
        return query.offset(skip).limit(limit).all()
    
    # 执行查询
    samples = await db.run_sync(build_query)
    return samples

# 获取单个音频样本
@router.get("/{audio_id}", response_model=AudioSampleResponse)
async def get_audio_sample(audio_id: int, db: AsyncSession = Depends(get_db)):
    sample = await db.run_sync(lambda s: s.query(AudioSample).filter(AudioSample.is_deleted==False).filter(AudioSample.id == audio_id).first())
    if sample is None:
        raise HTTPException(status_code=404, detail="音频样本未找到")
    return sample

# 上传音频文件
@router.post("/upload", response_model=AudioSampleResponse)
async def upload_audio(
    file: UploadFile = File(..., description="要上传的音频文件"),
    title: str = Form(None, description="音频标题，默认使用文件名"),
    description: str = Form("", description="音频描述"),
    extract_features: bool = Form(True, description="是否提取音频特征"),
    current_user: User = Depends(get_current_user),  # 添加当前用户依赖
    db: AsyncSession = Depends(get_db)
):
    # 获取文件格式
    file_extension = os.path.splitext(file.filename)[1].lower()
    
    # 读取文件内容
    file_content = await file.read()
    file_size = len(file_content)

    # 初始化七牛云上传器
    uploader = QiniuUploader(
        access_key=QiniuConfig.ACCESS_KEY,
        secret_key=QiniuConfig.SECRET_KEY,
        bucket_name=QiniuConfig.BUCKET_NAME,
        domain=QiniuConfig.DOMAIN
    )
    
    # 生成远程文件名
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    remote_key = f"audios/{timestamp}_{file.filename}"
    
    # 上传文件到七牛云
    upload_result = uploader.upload_data(
        data=file_content,
        remote_key=remote_key,
        mime_type=f"audio/{file_extension.replace('.', '')}"
    )
    
    if upload_result['status'] != 'success':
        raise HTTPException(status_code=500, detail=f"文件上传失败: {upload_result.get('error', '未知错误')}")
    
    # 使用表单提供的标题或默认使用文件名
    audio_title = title if title else file.filename
    
    # 创建数据库记录
    db_sample = AudioSample(
        title=audio_title,
        file_url=upload_result['url'],  # 使用七牛云返回的URL
        file_size=file_size,
        format=file_extension.replace(".", ""),
        created_at=datetime.now(),
        description=description,
        created_by=current_user.id,  # 添加用户ID
        creator_username=current_user.username  # 添加用户名
    )
    
    db.add(db_sample)
    await db.commit()
    await db.refresh(db_sample)
    
    # 如果需要提取特征，则异步处理
    if extract_features:
        try:
            # 保存临时文件用于特征提取
            temp_file_path = f"temp_{timestamp}_{file.filename}"
            with open(temp_file_path, "wb") as f:
                f.write(file_content)
            
            # 提取特征（这里需要实现一个特征提取函数）
            features = extract_audio_features(temp_file_path)
            
            # 保存特征到数据库
            db_features = AudioFeature(
                audio_id=db_sample.id,
                mfcc_features=features.get("mfcc_features"),
                tempo=features.get("tempo"),
                spectral_centroid=features.get("spectral_centroid"),
                rms_energy=features.get("rms_energy")
            )
            
            db.add(db_features)
            await db.commit()
            
            # 删除临时文件
            os.remove(temp_file_path)
        except Exception as e:
            # 特征提取失败不应该影响上传成功
            print(f"特征提取失败: {str(e)}")
    
    return db_sample

# 获取音频文件 - 修改为通过ID查询并重定向，但不增加使用次数
@router.get("/file/{audio_id}")
async def get_audio_file(audio_id: int, db: AsyncSession = Depends(get_db)):
    # 查询音频样本
    sample = await db.run_sync(lambda s: s.query(AudioSample).filter(AudioSample.is_deleted==False).filter(AudioSample.id == audio_id).first())
    if sample is None:
        raise HTTPException(status_code=404, detail="音频样本未找到")
    
    # 检查URL是否存在
    if not sample.file_url:
        raise HTTPException(status_code=404, detail="音频文件URL不存在")
     
    # 检查URL是否有效（可访问）
    try:
        response = requests.head(sample.file_url, timeout=5)
        if response.status_code >= 400:
            raise HTTPException(status_code=404, detail=f"音频文件无法访问，状态码: {response.status_code}")
    except requests.RequestException as e:
        raise HTTPException(status_code=503, detail=f"检查音频文件URL时出错: {str(e)}")
    
  
    # 重定向到七牛云URL
    return RedirectResponse(url=sample.file_url)

# 记录音频使用情况
@router.post("/{audio_id}/usage", response_model=AudioSampleResponse)
async def record_audio_usage(
    audio_id: int, 
    db: AsyncSession = Depends(get_db)
):
    # 查询音频样本
    sample = await db.run_sync(lambda s: s.query(AudioSample).filter(AudioSample.is_deleted==False).filter(AudioSample.id == audio_id).first())
    if sample is None:
        raise HTTPException(status_code=404, detail="音频样本未找到")
    
    # 更新使用次数和最后使用时间
    sample.use_count += 1
    sample.last_used = datetime.now()
    
    # 可以记录更详细的使用信息
    # 例如：创建一个使用记录表，记录每次使用的类型、时间等
    
    await db.commit()
    await db.refresh(sample)
    
    return sample

# 删除音频样本（改为软删除）
@router.delete("/{audio_id}")
async def delete_audio_sample(
    audio_id: int, 
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    sample = await db.run_sync(lambda s: s.query(AudioSample).filter(AudioSample.id == audio_id).first())
    if sample is None:
        raise HTTPException(status_code=404, detail="音频样本未找到")
    
    # 检查是否为音频所有者
    if sample.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="您没有权限删除此音频")
    
    # 软删除：标记为已删除而不是真正删除
    sample.is_deleted = True
    sample.deleted_at = datetime.now()
    
    await db.commit()
    await db.refresh(sample)
    
    return {"message": "音频样本已删除"}

# 添加到收藏
@router.post("/{audio_id}/favorite")
async def add_to_favorites(
    audio_id: int, 
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    sample = await db.run_sync(lambda s: s.query(AudioSample).filter(
        AudioSample.id == audio_id,
        AudioSample.is_deleted == False
    ).first())
    
    if sample is None:
        raise HTTPException(status_code=404, detail="音频样本未找到")
    
    # 检查是否为音频所有者
    if sample.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="您没有权限收藏此音频")
    
    sample.is_favorite = True
    sample.last_used = datetime.now()
    sample.use_count += 1
    
    await db.commit()
    await db.refresh(sample)
    
    return {"message": "已添加到收藏"}

# 从收藏中移除
@router.delete("/{audio_id}/favorite")
async def remove_from_favorites(
    audio_id: int,
    current_user: User = Depends(get_current_user),  # 添加用户认证
    db: AsyncSession = Depends(get_db)
):
    sample = await db.run_sync(lambda s: s.query(AudioSample).filter(
        AudioSample.id == audio_id,
        AudioSample.is_deleted == False,
        AudioSample.created_by == current_user.id  # 只能移除自己的收藏
    ).first())
    
    if sample is None:
        raise HTTPException(status_code=404, detail="音频样本未找到或您没有权限操作")
    
    sample.is_favorite = False
    await db.commit()
    await db.refresh(sample)
    
    return {"message": "已从收藏中移除"}

# 获取推荐音频
@router.get("/{audio_id}/recommendations", response_model=List[AudioSampleResponse])
async def get_recommendations(
    audio_id: int,
    recommendation_type: str = Query("hybrid", description="推荐类型: similar(相似音频), popular(热门音频), recent(最新音频), hybrid(混合推荐)"),
    show_all: bool = Query(True, description="是否显示所有用户的音频"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # 检查音频是否存在
    sample = await db.run_sync(lambda s: s.query(AudioSample).filter(
        AudioSample.id == audio_id,
        AudioSample.created_by == current_user.id,
        AudioSample.is_deleted == False
    ).first())
    
    if sample is None:
        raise HTTPException(status_code=404, detail="音频样本未找到")
    
    # 更新使用次数
    sample.use_count += 1
    sample.last_used = datetime.now()
    await db.commit()
    
    # 基础查询函数
    def base_query_func(session):
        query = session.query(AudioSample).filter(
            AudioSample.id != audio_id,
            AudioSample.is_deleted == False
        )
        
        # 如果不显示所有用户的音频，则只显示当前用户的音频
        if not show_all:
            query = query.filter(AudioSample.created_by == current_user.id)
            
        return query

    if recommendation_type == "similar":
        # 获取当前音频的特征
        audio_feature = await db.run_sync(lambda s: s.query(AudioFeature).filter(AudioFeature.audio_id == audio_id).first())
        
        if audio_feature:
            # 如果有特征数据，查找特征相似的音频
            all_features = await db.run_sync(lambda s: s.query(AudioFeature).all())
            
            # 计算与所有其他音频的特征相似度
            audio_similarities = []
            
            # 获取当前音频的所有特征
            current_mfcc = json.loads(audio_feature.mfcc_features) if audio_feature.mfcc_features else None
            current_tempo = audio_feature.tempo
            current_spectral = audio_feature.spectral_centroid
            current_rms = audio_feature.rms_energy
            
            for feature in all_features:
                if feature.audio_id != audio_id:
                    try:
                        similarity_score = 0
                        feature_count = 0
                        
                        # 计算MFCC特征的相似度（使用欧氏距离和余弦相似度）
                        if current_mfcc and feature.mfcc_features:
                            other_mfcc = json.loads(feature.mfcc_features)
                            
                            # 确保两个向量长度相同
                            min_len = min(len(current_mfcc), len(other_mfcc))
                            current_mfcc_trimmed = np.array(current_mfcc[:min_len])
                            other_mfcc_trimmed = np.array(other_mfcc[:min_len])
                            
                            # 计算欧氏距离并归一化（值越小表示越相似）
                            euclidean_distance = np.sqrt(np.sum((current_mfcc_trimmed - other_mfcc_trimmed)**2))
                            max_distance = 10.0  # 设置一个合理的最大距离值
                            normalized_distance = min(euclidean_distance / max_distance, 1.0)
                            distance_score = 1.0 - normalized_distance
                            
                            # 计算余弦相似度（值越大表示越相似）
                            dot_product = np.dot(current_mfcc_trimmed, other_mfcc_trimmed)
                            norm_current = np.linalg.norm(current_mfcc_trimmed)
                            norm_other = np.linalg.norm(other_mfcc_trimmed)
                            cosine_similarity = dot_product / (norm_current * norm_other) if norm_current * norm_other != 0 else 0
                            cosine_score = (cosine_similarity + 1) / 2  # 归一化到0-1
                            
                            # MFCC特征相似度得分（权重较高）
                            mfcc_score = 0.4 * distance_score + 0.6 * cosine_score
                            similarity_score += mfcc_score * 0.6  # MFCC特征权重60%
                            feature_count += 1
                        
                        # 计算节奏相似度
                        if current_tempo and feature.tempo:
                            tempo_diff = abs(current_tempo - feature.tempo)
                            max_tempo_diff = 100  # 设置一个合理的最大差异值
                            tempo_score = 1.0 - min(tempo_diff / max_tempo_diff, 1.0)
                            similarity_score += tempo_score * 0.15  # 节奏特征权重15%
                            feature_count += 1
                        
                        # 计算频谱质心相似度
                        if current_spectral and feature.spectral_centroid:
                            spectral_diff = abs(current_spectral - feature.spectral_centroid)
                            max_spectral_diff = 2000  # 设置一个合理的最大差异值
                            spectral_score = 1.0 - min(spectral_diff / max_spectral_diff, 1.0)
                            similarity_score += spectral_score * 0.15  # 频谱质心特征权重15%
                            feature_count += 1
                        
                        # 计算RMS能量相似度
                        if current_rms and feature.rms_energy:
                            rms_diff = abs(current_rms - feature.rms_energy)
                            max_rms_diff = 0.5  # 设置一个合理的最大差异值
                            rms_score = 1.0 - min(rms_diff / max_rms_diff, 1.0)
                            similarity_score += rms_score * 0.1  # RMS能量特征权重10%
                            feature_count += 1
                        
                        # 计算平均相似度得分
                        if feature_count > 0:
                            final_score = similarity_score / feature_count
                            
                            # 获取对应的音频样本
                            audio = await db.run_sync(lambda s: s.query(AudioSample).filter(
                                AudioSample.id == feature.audio_id,
                                AudioSample.is_deleted == False
                            ).first())
                            
                            if audio:
                                audio_similarities.append((audio, final_score))
                    except Exception as e:
                        print(f"计算相似度时出错: {str(e)}")
            
            # 按相似度得分排序（得分越高越相似）
            audio_similarities.sort(key=lambda x: x[1], reverse=True)
            
            # 提取排序后的音频列表，固定返回4条
            similar_audios = [item[0] for item in audio_similarities[:4]]
            
            if similar_audios:
                return similar_audios
        
        # 如果没有特征数据或计算失败，回退到格式相似的音频
        similar_format = await db.run_sync(lambda s: base_query_func(s).filter(AudioSample.format == sample.format).limit(4).all())
        return similar_format
    
    elif recommendation_type == "popular":
        # 返回使用次数最多的4条音频
        popular = await db.run_sync(lambda s: base_query_func(s).order_by(AudioSample.use_count.desc()).limit(4).all())
        return popular
    
    elif recommendation_type == "recent":
        # 返回最近上传的4条音频
        recent = await db.run_sync(lambda s: base_query_func(s).order_by(AudioSample.created_at.desc()).limit(4).all())
        return recent
    
    else:  # hybrid 混合推荐
        # 混合推荐：结合相似度、流行度和新鲜度
        # 修改为固定获取2+1+1的分配
        popular = await db.run_sync(lambda s: base_query_func(s).order_by(AudioSample.use_count.desc()).limit(2).all())
        recent = await db.run_sync(lambda s: base_query_func(s).order_by(AudioSample.created_at.desc()).limit(1).all())
        similar = await db.run_sync(lambda s: base_query_func(s).filter(AudioSample.format == sample.format).limit(1).all())
        
        # 合并结果并去重
        result = []
        seen_ids = set()
        
        # 按优先级添加：先相似，再流行，最后是最新
        for audio_list in [similar, popular, recent]:
            for audio in audio_list:
                if audio.id not in seen_ids and len(result) < 4:
                    result.append(audio)
                    seen_ids.add(audio.id)
        
        return result



def extract_audio_features(file_path):
    """
    从音频文件中提取特征
    
    参数:
        file_path: 音频文件路径
        
    返回:
        包含各种音频特征的字典
    """
    try:
        # 加载音频文件
        y, sr = librosa.load(file_path, sr=None)
        
        # 提取MFCC特征
        mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
        mfcc_mean = np.mean(mfcc, axis=1).tolist()
        
        # 提取节奏特征
        tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
        
        # 提取频谱质心
        spectral_centroid = np.mean(librosa.feature.spectral_centroid(y=y, sr=sr)[0]).item()
        
        # 提取RMS能量
        rms_energy = np.mean(librosa.feature.rms(y=y)[0]).item()
        
        return {
            "mfcc_features": json.dumps(mfcc_mean),
            "tempo": float(tempo),
            "spectral_centroid": float(spectral_centroid),
            "rms_energy": float(rms_energy)
        }
    except Exception as e:
        print(f"特征提取错误: {str(e)}")
        return {
            "mfcc_features": None,
            "tempo": None,
            "spectral_centroid": None,
            "rms_energy": None      
              }

@router.post("/ppt-to-audio-courseware/")
async def ppt_to_audio_courseware(
    ppt_file: UploadFile = File(..., description="上传的PPT文件"),
    sovits_model_url: str = Form(..., description="SoVITS模型文件URL"),
    gpt_model_url: str = Form(..., description="GPT模型文件URL"),
    ref_wav_url: str = Form(..., description="参考音频URL"),
    background_tasks: BackgroundTasks = None,
    current_user: User = Depends(get_current_user)
):
    """
    将上传的PPT文件转换为带讲解的有声课件视频
    """
    def download_model(url, base_dir):
        import urllib.parse
        filename = url.split('/')[-1]
        filename = urllib.parse.unquote(filename)  # 解码URL中的中文
        
        # 根据URL类型选择不同的保存路径
        if "sovits" in url.lower():
            base_dir = r"\\wsl.localhost\Ubuntu\home\jiao\GPT-SoVITS\SoVITS_weights_v2"
        elif "gpt" in url.lower():
            base_dir = r"\\wsl.localhost\Ubuntu\home\jiao\GPT-SoVITS\GPT_weights_v2"
        
        save_path = os.path.join(base_dir, filename)
        save_path = save_path.replace("\\", "/")
        
        if not os.path.exists(os.path.dirname(save_path)):
            os.makedirs(os.path.dirname(save_path), exist_ok=True)
        
        if not os.path.exists(save_path):
            response = requests.get(url, stream=True)
            response.raise_for_status()
            with open(save_path, 'wb') as f:
                for chunk in response.iter_content(chunk_size=8192):
                    f.write(chunk)
        
        # 返回Linux格式的路径，去掉WSL前缀
        return save_path.replace("//wsl.localhost/Ubuntu/home/jiao/", "/home/jiao/")

    def get_qwen_client():
        return OpenAI(
            api_key="sk-001bec7e01444a7cb0f5162773ec21a5",
            base_url="https://dashscope.aliyuncs.com/compatible-mode/v1",
        )

    def get_tts_client():
        return Client("http://localhost:9872/")

    def convert_ppt_to_images(ppt_path, output_dir):
        if not os.path.exists(output_dir):
            os.makedirs(output_dir, exist_ok=True)
        try:
            ppt_path = os.path.normpath(ppt_path)
            output_dir = os.path.normpath(output_dir)
            utils.save_pptx_as_png(output_dir, ppt_path, overwrite_folder=True)
            return True
        except Exception as e:
            print(f"转换PPT时发生错误: {e}")
            return False

    def generate_text_from_image(image_path):
        client = get_qwen_client()
        with open(image_path, "rb") as img_file:
            img_base64 = base64.b64encode(img_file.read()).decode('utf-8')
            img_url = f"data:image/png;base64,{img_base64}"
        try:
            completion = client.chat.completions.create(
                model="qwen-vl-plus",
                messages=[{
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "识别这个图片生成以教师的口吻讲解这个图片的文本，注意一定要生成tts可以读出生成语音的文本，去ai味，所有的公式用中文表示，所有的下标上标去掉，用两个字代替，所有符号用中文读法，不要出现符号，除号称号，平分什么的都用中文，只允许出现中文和英文26个字母，不需要开头和结束语,要连贯因为后续还有需要你这段话的承接"},
                        {"type": "image_url", "image_url": {"url": img_url}}
                    ]
                }]
            )
            return completion.choices[0].message.content
        except Exception as e:
            print(f"通义千问API调用失败: {e}")
            return "图片识别失败，无法生成讲解文本。"

    def generate_speech_from_text(text, output_path, sovits_path, gpt_path, ref_wav_path):
        client = get_tts_client()
       
        try:
            # 直接使用语言代码而不是本地化的语言名称
            client.predict(
                sovits_path=sovits_path,
                prompt_language="中文",  # 使用代码"all_zh"代表全部按中文识别
                text_language="中文",    
                api_name="/change_sovits_weights"
            )
            client.predict(
                gpt_path=gpt_path,
                api_name="/change_gpt_weights"
            )
            result = client.predict(
                ref_wav_path=file(ref_wav_path),
                prompt_text="",
                prompt_language="中文",  
                text=text,
                text_language="中文",    
                how_to_cut="凑四句一切",
                top_k=15,
                top_p=1,
                temperature=1,
                ref_free=False,
                speed=1,
                if_freeze=False,
                inp_refs=[],
                api_name="/get_tts_wav"
            )
            shutil.copy(result, output_path)
            return True
        except Exception as e:
            print(f"TTS生成失败: {e}")
            return False

    def create_video(image_dir, audio_dir, output_path):
        images = sorted(glob.glob(os.path.join(image_dir, "*.png")))
        audio_files = sorted(glob.glob(os.path.join(audio_dir, "*.wav")))
        if len(images) != len(audio_files):
            print(f"警告: 图片数量({len(images)})与音频数量({len(audio_files)})不匹配")
            count = min(len(images), len(audio_files))
            images = images[:count]
            audio_files = audio_files[:count]
        clips = []
        for img, audio in zip(images, audio_files):
            try:
                audio_clip = AudioFileClip(audio)
                duration = audio_clip.duration
                video_clip = ImageClip(img, duration=duration).set_audio(audio_clip)
                clips.append(video_clip)
            except Exception as e:
                print(f"处理图片{img}或音频{audio}时出错: {e}")
        if not clips:
            return False
        final_clip = concatenate_videoclips(clips)
        try:
            # 创建一个专用的临时目录用于FFMPEG输出
            temp_output_dir = os.path.join(os.path.dirname(output_path), "ffmpeg_temp")
            os.makedirs(temp_output_dir, exist_ok=True)
            
            # 设置MoviePy的临时文件目录
            import moviepy.config as mpyconfig
            mpyconfig.change_settings({"TEMP_DIR": temp_output_dir})
            
            codec = 'libx264'
            audio_codec = 'aac'
            final_clip.write_videofile(
                output_path,
                fps=36,
                codec=codec,
                audio_codec=audio_codec,
                bitrate='5000k',
                preset='medium',
                threads=4,
                temp_audiofile=os.path.join(temp_output_dir, "temp_audio.m4a"),
                remove_temp=True
            )
            return True
        except Exception as e:
            print(f"生成视频时出错: {e}")
            # 尝试使用备用方法
            try:
                print("尝试使用备用方法生成视频...")
                # 使用更简单的设置
                final_clip.write_videofile(
                    output_path,
                    fps=24,
                    codec='libx264',
                    audio_codec='aac',
                    preset='ultrafast',
                    threads=2
                )
                return True
            except Exception as backup_error:
                print(f"备用方法也失败: {backup_error}")
                return False
        except Exception as e:
            print(f"生成视频时出错: {e}")
            return False

    temp_dir = tempfile.mkdtemp()
    def unc_to_linux_path(unc_path):
        prefixes = [r"\\wsl.localhost\Ubuntu", "//wsl.localhost/Ubuntu"]
        for prefix in prefixes:
            if unc_path.startswith(prefix):
                linux_path = unc_path[len(prefix):]
                linux_path = linux_path.replace("\\", "/")
                if not linux_path.startswith("/"):
                    linux_path = "/" + linux_path
                return linux_path
        return unc_path

    try:
        # 不再需要指定base_dir，函数内部会根据URL自动选择
        sovits_path = download_model(sovits_model_url, "")
        gpt_path = download_model(gpt_model_url, "")
        
        # 其余代码保持不变
        print(sovits_path)
        print(gpt_path)
        # 后续传递给WSL服务的地方用 sovits_path_linux, gpt_path_linux
        ppt_path = os.path.join(temp_dir, f"{uuid.uuid4()}.pptx")
        with open(ppt_path, "wb") as f:
            f.write(await ppt_file.read())
        images_dir = os.path.join(temp_dir, "images")
        audio_dir = os.path.join(temp_dir, "audio")
        os.makedirs(images_dir, exist_ok=True)
        os.makedirs(audio_dir, exist_ok=True)
        if not convert_ppt_to_images(ppt_path, images_dir):
            raise HTTPException(status_code=500, detail="PPT转换为图片失败")
        images = sorted(glob.glob(os.path.join(images_dir, "*.png")))
        for i, image_path in enumerate(images):
            text = generate_text_from_image(image_path)
            audio_path = os.path.join(audio_dir, f"slide_{i:03d}.wav")
            # 这里传递 Linux 路径给 WSL 服务
            if not generate_speech_from_text(text, audio_path, sovits_path, gpt_path, ref_wav_url):
                print(f"警告: 图片 {i+1} 的语音生成失败")
        video_path = os.path.join(temp_dir, "output.mp4")
        if not create_video(images_dir, audio_dir, video_path):
            raise HTTPException(status_code=500, detail="视频生成失败")
        if not os.path.exists(video_path):
            raise HTTPException(status_code=500, detail="视频文件未生成")
        def cleanup_temp_dir():
            try:
                if os.path.exists(temp_dir):
                    shutil.rmtree(temp_dir, ignore_errors=True)
                    print(f"临时目录已清理: {temp_dir}")
            except Exception as e:
                print(f"清理临时目录时出错: {e}")
        if background_tasks:
            background_tasks.add_task(cleanup_temp_dir)
            return FileResponse(
                path=video_path, 
                filename="presentation.mp4", 
                media_type="video/mp4"
            )
        else:
            return FileResponse(
                path=video_path, 
                filename="presentation.mp4", 
                media_type="video/mp4",
                background=cleanup_temp_dir
            )
    except Exception as e:
        try:
            if os.path.exists(temp_dir):
                shutil.rmtree(temp_dir, ignore_errors=True)
        except:
            pass
        raise HTTPException(status_code=500, detail=f"处理失败: {str(e)}")

@router.post("/tts/")
async def tts_generate(
    text: str = Form(..., description="需要合成的文本"),
    sovits_model_url: str = Form(..., description="SoVITS模型文件URL"),
    gpt_model_url: str = Form(..., description="GPT模型文件URL"),
    ref_wav_url: str = Form(..., description="参考音频URL"),
    prompt_language: str = Form("中文", description="参考文本语言，如'中文'、'英文'等"),
    text_language: str = Form("中文", description="目标文本语言，如'中文'、'英文'等"),
    how_to_cut: str = Form("凑四句一切", description="文本切分方式，如'凑四句一切'、'凑50字一切'、'按中文句号。切'、'按英文句号.切'、'按标点符号切'"),
    current_user: User = Depends(get_current_user)
):
    """
    文本转语音接口，返回合成的wav音频文件
    """
    import tempfile

    def download_model(url, base_dir):
        import urllib.parse
        filename = url.split('/')[-1]
        filename = urllib.parse.unquote(filename)
        if "sovits" in url.lower():
            base_dir = r"\\wsl.localhost\Ubuntu\home\jiao\GPT-SoVITS\SoVITS_weights_v2"
        elif "gpt" in url.lower():
            base_dir = r"\\wsl.localhost\Ubuntu\home\jiao\GPT-SoVITS\GPT_weights_v2"
        save_path = os.path.join(base_dir, filename)
        save_path = save_path.replace("\\", "/")
        if not os.path.exists(os.path.dirname(save_path)):
            os.makedirs(os.path.dirname(save_path), exist_ok=True)
        if not os.path.exists(save_path):
            response = requests.get(url, stream=True)
            response.raise_for_status()
            with open(save_path, 'wb') as f:
                for chunk in response.iter_content(chunk_size=8192):
                    f.write(chunk)
        return save_path.replace("//wsl.localhost/Ubuntu/home/jiao/", "/home/jiao/")

    def get_tts_client():
        return Client("http://localhost:9872/")

    def generate_speech_from_text(
        text, output_path, sovits_path, gpt_path, ref_wav_path,
        prompt_language, text_language, how_to_cut
    ):
        client = get_tts_client()
        try:
            client.predict(
                sovits_path=sovits_path,
                prompt_language=prompt_language,
                text_language=text_language,
                api_name="/change_sovits_weights"
            )
            client.predict(
                gpt_path=gpt_path,
                api_name="/change_gpt_weights"
            )
            result = client.predict(
                ref_wav_path=file(ref_wav_path),
                prompt_text="",
                prompt_language=prompt_language,
                text=text,
                text_language=text_language,
                how_to_cut=how_to_cut,
                top_k=15,
                top_p=1,
                temperature=1,
                ref_free=False,
                speed=1,
                if_freeze=False,
                inp_refs=[],
                api_name="/get_tts_wav"
            )
            shutil.copy(result, output_path)
            return True
        except Exception as e:
            print(f"TTS生成失败: {e}")
            return False

    temp_dir = tempfile.mkdtemp()
    try:
        sovits_path = download_model(sovits_model_url, "")
        gpt_path = download_model(gpt_model_url, "")
        audio_path = os.path.join(temp_dir, "output.wav")
        if not generate_speech_from_text(
            text, audio_path, sovits_path, gpt_path, ref_wav_url,
            prompt_language, text_language, how_to_cut
        ):
            raise HTTPException(status_code=500, detail="TTS语音生成失败")
        if not os.path.exists(audio_path):
            raise HTTPException(status_code=500, detail="音频文件未生成")
        return FileResponse(
            path=audio_path,
            filename="output.wav",
            media_type="audio/wav",
            background=lambda: shutil.rmtree(temp_dir, ignore_errors=True)
        )
    except Exception as e:
        try:
            if os.path.exists(temp_dir):
                shutil.rmtree(temp_dir, ignore_errors=True)
        except:
            pass
        raise HTTPException(status_code=500, detail=f"TTS处理失败: {str(e)}")
