# app/config/qiniu.py
from dotenv import load_dotenv
import os

load_dotenv()

class QiniuConfig:
    ACCESS_KEY = os.getenv('QINIU_ACCESS_KEY')
    SECRET_KEY = os.getenv('QINIU_SECRET_KEY')
    BUCKET_NAME = os.getenv('QINIU_BUCKET_NAME')
    DOMAIN = os.getenv('QINIU_DOMAIN')
