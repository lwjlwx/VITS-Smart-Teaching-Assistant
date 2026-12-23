from pydantic import BaseModel
from datetime import datetime
from typing import Optional




# 导入用户相关模型
from .user import UserCreate, UserLogin, UserProfile, UserProfileUpdate, PasswordChange
from .token import Token, TokenRefresh
from .response import SuccessResponse, AvatarResponse

# 如果你有其他已存在的导出，保留它们
# 例如 AudioSampleResponse 等
class AudioSampleResponse(BaseModel):
    id: int
    title: str
    file_url: str
    file_size: int
    duration: Optional[float]
    format: str
    created_at: datetime
    use_count: int
    last_used: Optional[datetime]
    is_favorite: bool
    description: Optional[str]

    class Config:
        orm_mode = True