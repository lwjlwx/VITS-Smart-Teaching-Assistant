# app/database.py
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.declarative import declarative_base
from app.config.settings import current_config
from sqlalchemy.exc import SQLAlchemyError

# 创建共享的 Base 类
Base = declarative_base()

SQLALCHEMY_DATABASE_URL = current_config.SQLALCHEMY_DATABASE_URI

engine = create_async_engine(SQLALCHEMY_DATABASE_URL, future=True, echo=True)
async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

async def get_db():
    db = async_session()
    try:
        yield db
    except SQLAlchemyError as e:
        await db.rollback()
        raise e
    finally:
        await db.close()
