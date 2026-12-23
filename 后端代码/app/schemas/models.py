from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

# 模型相关的Schema

class ModelBase(BaseModel):
    name: str
    description: Optional[str] = ""

class ModelCreate(ModelBase):
    pass

class ModelUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None

class ModelResponse(BaseModel):
    success: bool
    model: Optional[dict] = None
    message: str

class ModelListResponse(BaseModel):
    models: List[dict]
    total: int
    page: int
    pageSize: int

# 历史记录相关的Schema

class HistoryBase(BaseModel):
    model_id: int
    action: str
    description: str
    file_size: int
    version: Optional[str] = None
    status: str
    created_at: datetime

class HistoryCreate(HistoryBase):
    pass

class HistoryResponse(BaseModel):
    id: int
    modelId: int
    type: str
    modelName: str
    action: str
    description: str
    fileSize: int
    format: str
    timestamp: str
    operator: str
    status: str
    isDeleted: bool

class HistoryListResponse(BaseModel):
    histories: List[HistoryResponse]
    total: int
    page: int
    pageSize: int