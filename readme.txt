本文件夹下为项目部分源代码展示
压缩包内为：
1.部分模型文件（用于推理）
2.部分开源数据集与自有数据集（本项目训练使用）
3.前端代码
4.后端代码
算法部分代码与模型文件与数据集文件由于太大我们单独放到了百度网盘以供评委老师提取下载。
作品完整源代码百度网盘下载地址：
https://pan.baidu.com/s/1nRsKaqFrMwrVOhlo7WDxow?pwd=jtae 提取码jtae
作品完整模型文件百度网盘下载地址：
https://pan.baidu.com/s/1kLmH3sUvqWQUxvGQ8IUzhw?pwd=s5vk 提取码s5vk
作品完整数据集百度网盘下载地址：
https://pan.baidu.com/s/1fQZyqLWYq28exUdRwQU97Q?pwd=g3pd 提取码g3pd
 源代码部署相关
1.前后端项目文件在源代码压缩包中，前端进入目录后执行npm install与npm start即可运行，后端创建对应conda环境，进入目录执行pip install requirements.txt，再执行python app_runner.py即可运行，算法端需要在linux环境下打开，创建对应conda环境，输入python webui.py zhCN即可，同时在根目录执行python tools/uvr5/webui.py "cuda" True 9873 False与python GPT_SoVITS/inference_webui.py "Auto".
2.算法端环境
可以参考以下步骤
安装指南

已测试环境
Python版本	PyTorch版本	         设备
Python 3.9 	PyTorch 2.0.1	        CUDA 11.8
Python 3.10.13	PyTorch 2.1.2	        CUDA 12.3
Python 3.10.17	PyTorch 2.5.1	        CUDA 12.4
Python 3.9	        PyTorch 2.5.1	        Apple silicon
Python 3.11	PyTorch 2.6.0	        Apple silicon
Python 3.9	        PyTorch 2.2.2	        CPU
Python 3.9  	PyTorch 2.8.0dev	CUDA12.8(for Nvidia50x0)

Linux安装
1.运行
conda create -n GS python=3.9conda activate GS 
2.运行 
install.sh --source <HF|HF-Mirror|ModelScope> [--download-uvr5]
3.安装FFmpeg
运行
conda install ffmpeg
4.运行
pip install -r extra-req.txt --no-depspip install -r requirements.txt
需要的注意的部分为后端中部分路径需要根据您算法服务端的部署路径去进行对应修改方可实现正确调用。
