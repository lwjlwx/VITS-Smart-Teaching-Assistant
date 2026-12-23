from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime

# 导入共享的 Base
from app.database import Base

class AudioSample(Base):
    __tablename__ = "audio_samples"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    file_url = Column(String(512), nullable=False)
    file_size = Column(Integer, nullable=False)
    duration = Column(Float, nullable=True)
    format = Column(String(20), nullable=False)
    created_at = Column(DateTime, default=datetime.now)
    use_count = Column(Integer, default=0)
    last_used = Column(DateTime, nullable=True)
    is_favorite = Column(Boolean, default=False)
    description = Column(Text, nullable=True)
    is_deleted = Column(Boolean, default=False)
    deleted_at = Column(DateTime, nullable=True)
    # 添加用户关联字段
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    creator_username = Column(String(80), nullable=False)
    
    # 添加与用户的关系
    user = relationship("User", foreign_keys=[created_by], backref="audio_samples")

    def to_dict(self):
        """将音频样本转换为API响应格式的字典"""
        return {
            "id": self.id,
            "title": self.title,
            "fileUrl": self.file_url,
            "fileSize": self.file_size,
            "duration": self.duration,
            "format": self.format,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "useCount": self.use_count,
            "lastUsed": self.last_used.isoformat() if self.last_used else None,
            "isFavorite": self.is_favorite,
            "description": self.description,
            "createdBy": self.created_by,
            "creatorUsername": self.creator_username
        }

class AudioFeature(Base):
    __tablename__ = "audio_features"
    
    audio_id = Column(Integer, ForeignKey("audio_samples.id"), primary_key=True)
    mfcc_features = Column(Text, nullable=True)  # 存储为JSON字符串
    tempo = Column(Float, nullable=True)
    spectral_centroid = Column(Float, nullable=True)
    rms_energy = Column(Float, nullable=True)
    
    # 添加与音频样本的关系
    audio_sample = relationship("AudioSample", backref="features")

    def to_dict(self):
        """将音频特征转换为API响应格式的字典"""
        return {
            "audioId": self.audio_id,
            "mfccFeatures": self.mfcc_features,
            "tempo": self.tempo,
            "spectralCentroid": self.spectral_centroid,
            "rmsEnergy": self.rms_energy
        }