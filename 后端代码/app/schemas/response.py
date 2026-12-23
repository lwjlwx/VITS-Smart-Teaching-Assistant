from pydantic import BaseModel

class SuccessResponse(BaseModel):
    message: str

class AvatarResponse(BaseModel):
    avatarUrl: str