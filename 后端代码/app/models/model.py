from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey, BigInteger
from sqlalchemy.orm import relationship
# 删除这行，使用共享的 Base
# from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime
from sqlalchemy.ext.declarative import declared_attr

# 导入共享的 Base
from app.database import Base

# 删除这行
# Base = declarative_base()

class ModelType(Base):
    __tablename__ = "model_types"
    
    id = Column(Integer, primary_key=True, index=True)
    type_name = Column(String(50), unique=True, nullable=False)
    description = Column(String(255))
    created_at = Column(DateTime, default=datetime.now)
    
    models = relationship("ModelDB", back_populates="type")
    
    def to_dict(self):
        """将模型类型转换为字典"""
        return {
            "id": self.id,
            "typeName": self.type_name,
            "description": self.description,
            "createdAt": self.created_at.isoformat() if self.created_at else None
        }

class ModelDB(Base):
    __tablename__ = "models"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text)
    type_id = Column(Integer, ForeignKey("model_types.id"), nullable=False)
    file_url = Column(String(255), nullable=False)  # 存储七牛云的URL
    file_size = Column(BigInteger, nullable=False)
    format = Column(String(10), nullable=False)
    is_deleted = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)  # 添加外键约束
    creator_username = Column(String(50), nullable=False)  # 添加用户名字段
    
    type = relationship("ModelType", back_populates="models")
    histories = relationship("ModelHistory", back_populates="model")
    
    # 修改关系定义方式，使用字符串引用而不是直接引用类
    user = relationship("User", foreign_keys=[created_by], backref="models")
    
    # 删除 @declared_attr 方法，因为它可能导致问题
    
    def to_dict(self):
        """将模型转换为API响应格式的字典"""
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "size": self.file_size,
            "format": self.format,
            "url": self.file_url,  # 直接使用存储的URL，不需要拼接
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
            "createdBy": self.created_by,
            "creatorUsername": self.creator_username  # 直接使用存储的用户名
        }

class ModelHistory(Base):
    __tablename__ = "model_history"
    
    id = Column(Integer, primary_key=True, index=True)
    model_id = Column(Integer, ForeignKey("models.id"), nullable=False)
    action = Column(String(20), nullable=False)
    description = Column(Text)
    file_size = Column(BigInteger)
    operator_id = Column(Integer, ForeignKey("users.id"), nullable=True)  # 添加外键约束
    operator_username = Column(String(50), nullable=True)  # 添加操作者用户名字段
    status = Column(String(20), default="completed")
    created_at = Column(DateTime, default=datetime.now)
    
    model = relationship("ModelDB", back_populates="histories")
    # 修改关系定义，使用字符串引用
    operator = relationship("User", foreign_keys=[operator_id], backref="model_operations")
    
    def to_dict(self):
        """将历史记录转换为字典"""
        return {
            "id": self.id,
            "modelId": self.model_id,
            "action": self.action,
            "description": self.description,
            "fileSize": self.file_size,
            "operatorId": self.operator_id,
            "operatorUsername": self.operator_username,  # 直接使用存储的用户名
            "status": self.status,
            "createdAt": self.created_at.isoformat() if self.created_at else None
    }