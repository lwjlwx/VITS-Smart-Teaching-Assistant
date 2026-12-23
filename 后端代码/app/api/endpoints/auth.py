from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import timedelta
import os
from datetime import datetime

from jose import JWTError, jwt
import uuid
from app.core.security import (
    verify_password, get_password_hash, create_access_token,
    create_refresh_token, get_current_user, ACCESS_TOKEN_EXPIRE_MINUTES,
    SECRET_KEY, ALGORITHM
)
from app.database import get_db
from app.models.user import User
from app.schemas import (
    UserCreate, UserLogin, Token, TokenRefresh, UserProfile,
    UserProfileUpdate, PasswordChange, AvatarResponse, SuccessResponse,
)
from app.config.qiniu import QiniuConfig
from app.utils.qiniu_uploader import QiniuUploader

router = APIRouter()

@router.post("/login", response_model=Token)
async def login(form_data: UserLogin, db: AsyncSession = Depends(get_db)):
    user = await db.run_sync(
        lambda s: s.query(User).filter(User.username == form_data.username).first()
    )

    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="用户名或密码错误"
        )
    
    access_token = create_access_token(
        data={"sub": user.username},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    refresh_token = create_refresh_token(data={"sub": user.username})
    
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }

@router.post("/register", response_model=UserProfile)
async def register(user_data: UserCreate, db: AsyncSession = Depends(get_db)):
    # 检查用户名是否存在
    existing_user = await db.run_sync(
        lambda s: s.query(User).filter(User.username == user_data.username).first()
    )
    if existing_user:
        raise HTTPException(status_code=400, detail="用户名已被注册")
    
    # 检查邮箱是否存在
    existing_email = await db.run_sync(
        lambda s: s.query(User).filter(User.email == user_data.email).first()
    )
    if existing_email:
        raise HTTPException(status_code=400, detail="邮箱已被注册")
    
    # 创建新用户
    db_user = User(
        username=user_data.username,
        email=user_data.email,
        password_hash=get_password_hash(user_data.password),
        created_at=datetime.now(),
        updated_at=datetime.now()
    )
    
    db.add(db_user)
    await db.commit()
    await db.refresh(db_user)
    
    return db_user

@router.get("/profile", response_model=UserProfile)
async def get_profile(current_user: User = Depends(get_current_user)):
    return current_user

@router.put("/profile", response_model=UserProfile)
async def update_profile(
    user_data: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if user_data.email and user_data.email != current_user.email:
        existing_email = await db.run_sync(
            lambda s: s.query(User).filter(
                User.email == user_data.email,
                User.id != current_user.id
            ).first()
        )
        if existing_email:
            raise HTTPException(status_code=400, detail="邮箱已被其他用户使用")
        current_user.email = user_data.email
        current_user.updated_at = datetime.now()
    
    await db.commit()
    await db.refresh(current_user)
    return current_user

@router.post("/avatar", response_model=AvatarResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    file_content = await file.read()
    file_extension = os.path.splitext(file.filename)[1].lower()
    
    uploader = QiniuUploader(
        access_key=QiniuConfig.ACCESS_KEY,
        secret_key=QiniuConfig.SECRET_KEY,
        bucket_name=QiniuConfig.BUCKET_NAME,
        domain=QiniuConfig.DOMAIN
    )
    
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    remote_key = f"avatars/{current_user.id}_{timestamp}{file_extension}"
    
    upload_result = uploader.upload_data(
        data=file_content,
        remote_key=remote_key,
        mime_type=f"image/{file_extension[1:]}"
    )
    
    if upload_result['status'] != 'success':
        raise HTTPException(status_code=500, detail="头像上传失败")
    
    current_user.avatar_url = upload_result['url']
    current_user.updated_at = datetime.now()
    await db.commit()
    await db.refresh(current_user)
    
    return {"avatarUrl": current_user.avatar_url}

@router.post("/change-password", response_model=SuccessResponse)
async def change_password(
    password_data: PasswordChange,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if not verify_password(password_data.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="当前密码不正确")
    
    current_user.password_hash = get_password_hash(password_data.new_password)
    current_user.updated_at = datetime.now()
    await db.commit()
    
    return {"message": "密码修改成功"}

@router.post("/refresh", response_model=Token)
async def refresh_token(token_data: TokenRefresh, db: AsyncSession = Depends(get_db)):
    try:
        # 解码刷新令牌
        payload = jwt.decode(token_data.refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if not username:
            raise HTTPException(status_code=401, detail="无效的刷新令牌")
        
        # 验证用户是否存在
        user = await db.run_sync(
            lambda s: s.query(User).filter(User.username == username).first()
        )
        if not user:
            raise HTTPException(status_code=401, detail="用户不存在")
        
        # 创建新的访问令牌
        access_token = create_access_token(
            data={"sub": username},
            expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        )
        
        # 创建新的刷新令牌（轮换机制）
        new_refresh_token = create_refresh_token(data={"sub": username})
        
        # 可以在这里实现刷新令牌的黑名单机制
        # 例如，将旧的刷新令牌添加到数据库的黑名单中
        # 这需要额外的数据库表和逻辑
        
        return {
            "access_token": access_token,
            "refresh_token": new_refresh_token,
            "token_type": "bearer"
        }
    except JWTError:
        raise HTTPException(status_code=401, detail="无效的刷新令牌")