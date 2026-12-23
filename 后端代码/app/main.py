# app/main.py
from fastapi import FastAPI
from app.api.routers import router
from app.config.settings import current_config
from fastapi.middleware.cors import CORSMiddleware


app = FastAPI(debug=current_config.DEBUG)
# 添加 CORS 中间件配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # 前端开发服务器地址
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router, prefix="/api")
