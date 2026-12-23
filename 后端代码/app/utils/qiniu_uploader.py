# app/utils/qiniu_uploader.py
import os
from typing import Optional, Dict, Callable, List, Union
from qiniu import Auth, put_file, put_data, BucketManager
from qiniu.http import ResponseInfo
from qiniu import http
 # 设置全局超时时间（单位：秒）

class QiniuUploader:
    def __init__(self, access_key: str, secret_key: str, bucket_name: str, domain: Optional[str] = None):
        """
        初始化七牛云上传工具
        
        :param access_key: 七牛云AccessKey
        :param secret_key: 七牛云SecretKey
        :param bucket_name: 存储空间名称
        :param domain: 绑定的域名，可选
        """
        http._default_connect_timeout = 600
        http._default_read_timeout = 1200
        self.auth = Auth(access_key, secret_key)
        self.bucket_name = bucket_name
        self.domain = domain.rstrip('/') if domain else None
        self.bucket_manager = BucketManager(self.auth)
    
    def upload_file(
        self,
        local_path: str,
        remote_key: str,
        progress_handler: Optional[Callable[[int, int], None]] = None,
        overwrite: bool = False,
        mime_type: Optional[str] = None,
        metadata: Optional[Dict[str, str]] = None
    ) -> Dict[str, Union[str, int, bool, None]]:
        """
        上传本地文件到七牛云
        
        :param local_path: 本地文件路径
        :param remote_key: 七牛云文件key
        :param progress_handler: 上传进度回调函数
        :param overwrite: 是否覆盖已有文件
        :param mime_type: 指定文件MIME类型
        :param metadata: 文件元数据
        :return: 上传结果字典
        :raises: FileNotFoundError 如果本地文件不存在
        """
        if not os.path.isfile(local_path):
            raise FileNotFoundError(f"Local file not found: {local_path}")
            
        if not overwrite and self._file_exists(remote_key):
            return {
                'status': 'exists',
                'key': remote_key,
                'url': self._get_file_url(remote_key),
                'status_code': 200
            }
            
        # 设置上传策略
        policy = {
            'mimeType': mime_type,
            'metadata': metadata or {}
        }
        
        token = self.auth.upload_token(self.bucket_name, remote_key, 3600, policy)
        ret, info = put_file(
            token, remote_key, local_path,
            progress_handler=progress_handler,
            mime_type=mime_type,
            metadata=metadata
        )
        
        return self._format_result(ret, info, remote_key)

    def upload_data(
        self,
        data: Union[bytes, bytearray],
        remote_key: str,
        progress_handler: Optional[Callable[[int, int], None]] = None,
        mime_type: Optional[str] = None,
        metadata: Optional[Dict[str, str]] = None
    ) -> Dict[str, Union[str, int, bool, None]]:
        """
        上传二进制数据到七牛云
        """
        try:
            if not isinstance(data, (bytes, bytearray)):
                raise TypeError("Data must be bytes or bytearray")
            policy = {
                'mimeType': mime_type,
                'metadata': metadata or {}
            }
            token = self.auth.upload_token(self.bucket_name, remote_key, 3600, policy)
            # 直接调用qiniu的put_data
            ret, info = put_data(
                token, remote_key, data,
                mime_type=mime_type,
                metadata=metadata
            )
            print(f"上传结果 ret: {ret}")
            print(f"上传信息 info: {info}")
            return self._format_result(ret, info, remote_key)
        except Exception as e:
            print(f"上传过程发生异常: {str(e)}")
            return {
                'status': 'error',
                'error': str(e),
                'url': None,
                'hash': None
            }

    def batch_upload(
        self,
        local_dir: str,
        remote_prefix: str = '',
        extensions: Optional[List[str]] = None,
        progress_handler: Optional[Callable[[int, int], None]] = None,
        overwrite: bool = False,
        mime_types: Optional[Dict[str, str]] = None
    ) -> Dict[str, Dict[str, Union[str, int, bool, None]]]:
        """
        批量上传目录中的文件到七牛云
        
        :param local_dir: 本地目录路径
        :param remote_prefix: 远程路径前缀
        :param extensions: 允许的文件扩展名列表
        :param progress_handler: 上传进度回调函数
        :param overwrite: 是否覆盖已有文件
        :param mime_types: 文件扩展名到MIME类型的映射
        :return: 上传结果字典 {file_key: result}
        :raises: NotADirectoryError 如果local_dir不是目录
        """
        if not os.path.isdir(local_dir):
            raise NotADirectoryError(f"Not a directory: {local_dir}")
            
        results = {}
        mime_types = mime_types or {}
        
        for root, _, files in os.walk(local_dir):
            relative_path = os.path.relpath(root, local_dir)
            if relative_path == '.':
                relative_path = ''
                
            for filename in files:
                if extensions and not filename.lower().endswith(tuple(ext.lower() for ext in extensions)):
                    continue
                    
                local_path = os.path.join(root, filename)
                remote_key = os.path.join(remote_prefix, relative_path, filename).replace('\\\\', '/')
                
                # 自动识别MIME类型
                ext = os.path.splitext(filename)[1].lower()
                mime_type = mime_types.get(ext)
                
                results[remote_key] = self.upload_file(
                    local_path, remote_key,
                    progress_handler=progress_handler,
                    overwrite=overwrite,
                    mime_type=mime_type
                )
        return results

    def get_file_url(self, remote_key: str) -> Optional[str]:
        """获取文件访问URL"""
        return self._get_file_url(remote_key)

    def delete_file(self, remote_key: str) -> bool:
        """
        删除远程文件
        
        :param remote_key: 文件key
        :return: 是否删除成功
        """
        ret, info = self.bucket_manager.delete(self.bucket_name, remote_key)
        return info.status_code == 200

    def _file_exists(self, remote_key: str) -> bool:
        """检查文件是否存在"""
        try:
            ret, info = self.bucket_manager.stat(self.bucket_name, remote_key)
            return info.status_code == 200
        except Exception:
            return False

    def _get_file_url(self, remote_key: str) -> Optional[str]:
        """生成文件URL"""
        if not self.domain:
            return None
            
        base_url = f"http://{self.domain}/{remote_key.lstrip('/')}"
        return self.auth.private_download_url(base_url) if self._is_private() else base_url

    def _is_private(self) -> bool:
        """判断存储空间是否为私有"""
        try:
            ret, info = self.bucket_manager.bucket_info(self.bucket_name)
            return ret.get('private', 1) == 1 if info.status_code == 200 else True
        except Exception:
            return True

    def _format_result(self, ret, info, remote_key):
        """格式化上传结果"""
        # 添加错误处理
        if ret is None:
            if info and hasattr(info, 'error'):
                error_msg = f"上传失败: {info.error}"
            else:
                error_msg = "上传失败: 未知错误"
            print(f"七牛云上传错误: {error_msg}")  # 添加错误日志
            return {
                'status': 'error',
                'error': error_msg,
                'url': None,
                'hash': None
            }

        # 原有的成功处理逻辑
        url = f"http://{self.domain}/{remote_key}"
        return {
            'status': 'success',
            'url': url,
            'hash': ret.get('hash'),
            'key': ret.get('key')
        }

   
