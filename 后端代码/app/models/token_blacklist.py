# from sqlalchemy import Column, String, DateTime
# from sqlalchemy.ext.declarative import declarative_base
# from datetime import datetime

# from app.database import Base

# class TokenBlacklist(Base):
#     __tablename__ = "token_blacklist"
    
#     token_jti = Column(String(36), primary_key=True)
#     blacklisted_at = Column(DateTime, default=datetime.utcnow)
#     expires_at = Column(DateTime, nullable=False)