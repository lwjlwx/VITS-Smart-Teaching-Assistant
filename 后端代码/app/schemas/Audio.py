from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class AudioSampleBase(BaseModel):
    title: str
    file_url: str
    file_size: int
    format: str
    description: Optional[str] = None

class AudioSampleCreate(AudioSampleBase):
    pass

class AudioSample(AudioSampleBase):
    id: int
    duration: Optional[float] = None
    created_at: datetime
    use_count: int
    last_used: Optional[datetime] = None
    is_favorite: bool = False
    
    class Config:
        orm_mode = True

class AudioFeatureBase(BaseModel):
    audio_id: int
    mfcc_features: Optional[str] = None
    tempo: Optional[float] = None
    spectral_centroid: Optional[float] = None
    rms_energy: Optional[float] = None

class AudioFeatureCreate(AudioFeatureBase):
    pass

class AudioFeature(AudioFeatureBase):
    class Config:
        orm_mode = True