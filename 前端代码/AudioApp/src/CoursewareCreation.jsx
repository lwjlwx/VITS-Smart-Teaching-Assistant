import React, { useState, useEffect, useRef } from 'react';
import { 
  Card, Row, Col, Upload, Button, Form, Select, 
  Typography, message, Spin, Divider, Space, 
  Progress, Tabs, Tag, List, Modal, Input
} from 'antd';
import { 
  UploadOutlined, PlayCircleOutlined, PauseCircleOutlined,
  DownloadOutlined, FileTextOutlined, SoundOutlined,
  ReloadOutlined, CheckCircleOutlined, InboxOutlined,
  FileImageOutlined, VideoCameraOutlined
} from '@ant-design/icons';
import './CoursewareCreation.css';

const { Title, Paragraph, Text } = Typography;
const { Option } = Select;
const { TabPane } = Tabs;
const { Dragger } = Upload;

// 获取GPT模型列表
const fetchGptModels = async () => {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      throw new Error('未登录');
    }
    
    const response = await fetch(`http://127.0.0.1:8000/api/models/gpt?page=1&page_size=20&show_all=false`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!response.ok) {
      throw new Error('获取GPT模型列表失败');
    }
    
    const data = await response.json();
    console.log('API返回的GPT模型数据:', data);
    
    return data.models || data.items || [];
  } catch (error) {
    console.error('获取GPT模型列表错误:', error);
    message.error('获取GPT模型列表失败');
    return [];
  }
};

// 获取SoVITS模型列表
const fetchSovitsModels = async () => {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      throw new Error('未登录');
    }
    
    const response = await fetch(`http://127.0.0.1:8000/api/models/sovits?page=1&page_size=20&show_all=false`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!response.ok) {
      throw new Error('获取SoVITS模型列表失败');
    }
    
    const data = await response.json();
    console.log('API返回的SoVITS模型数据:', data);
    
    return data.models || data.items || [];
  } catch (error) {
    console.error('获取SoVITS模型列表错误:', error);
    message.error('获取SoVITS模型列表失败');
    return [];
  }
};

// 获取参考音频列表
const fetchReferenceAudios = async () => {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      throw new Error('未登录');
    }
    
    const response = await fetch(`http://127.0.0.1:8000/api/audios/my?skip=0&limit=100&favorites_only=false`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!response.ok) {
      throw new Error('获取参考音频列表失败');
    }
    
    const data = await response.json();
    console.log('API返回的参考音频数据:', data);
    
    // 转换API返回的数据格式以适应组件需要
    const formattedAudios = data.map(audio => ({
      id: audio.id,
      name: audio.title,
      path: audio.file_url,
      duration: audio.duration || '未知时长',
      language: audio.format || '未知',
      text: audio.description || '',
      size: formatFileSize(audio.file_size),
      date: formatDate(audio.created_at),
      isFavorite: audio.is_favorite
    }));
    
    return formattedAudios;
  } catch (error) {
    console.error('获取参考音频列表错误:', error);
    message.error('获取参考音频列表失败');
    return [];
  }
};

// 格式化文件大小
const formatFileSize = (bytes) => {
  if (!bytes) return '未知大小';
  const kb = bytes / 1024;
  if (kb < 1024) {
    return kb.toFixed(2) + ' KB';
  }
  const mb = kb / 1024;
  return mb.toFixed(2) + ' MB';
};

// 格式化日期
const formatDate = (dateString) => {
  if (!dateString) return '未知日期';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN');
  } catch (e) {
    return dateString;
  }
};

// 模拟生成视频API
const mockGenerateVideo = (params) => {
  return new Promise((resolve) => {
    console.log('生成视频参数:', params.formData);
    // 在实际项目中，这里应该是一个fetch或axios请求
    // 例如：
    // return fetch('/api/generate-video', {
    //   method: 'POST',
    //   body: params.formData
    // }).then(response => response.json());
    
    // 模拟处理时间
    const totalSteps = 100;
    let currentStep = 0;
    
    const interval = setInterval(() => {
      currentStep += 1;
      params.onProgress(currentStep);
      
      if (currentStep >= totalSteps) {
        clearInterval(interval);
        // 模拟生成的视频文件
        resolve({
          success: true,
          videoPath: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/04/file_example_MP4_480_1_5MG.mp4',
          duration: '02:35',
          size: '15.8MB',
          message: '视频生成成功'
        });
      }
    }, 200); // 每200ms更新一次进度
  });
};

const CoursewareCreation = () => {
  const [form] = Form.useForm();
  const videoRef = useRef(null);
  
  // 状态管理
  const [gptModels, setGptModels] = useState([]);
  const [sovitsModels, setSovitsModels] = useState([]);
  const [referenceAudios, setReferenceAudios] = useState([]);
  const [selectedGptModel, setSelectedGptModel] = useState(null);
  const [selectedSovitsModel, setSelectedSovitsModel] = useState(null);
  const [selectedReferenceAudio, setSelectedReferenceAudio] = useState(null);
  const [uploadedPpt, setUploadedPpt] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [generatedVideo, setGeneratedVideo] = useState(null);
  const [progress, setProgress] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [parsedSlides, setParsedSlides] = useState([]);
  // Add this new state for reference text
  const [referenceText, setReferenceText] = useState('');
  
  // 加载模型和参考音频列表
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [gptModelsData, sovitsModelsData, referenceAudiosData] = await Promise.all([
          fetchGptModels(),
          fetchSovitsModels(),
          fetchReferenceAudios()
        ]);
        
        setGptModels(gptModelsData);
        setSovitsModels(sovitsModelsData);
        setReferenceAudios(referenceAudiosData);

        // Set default selected models here, after data is loaded
        if (gptModelsData.length > 0) {
          setSelectedGptModel(gptModelsData[0].id);
        }
        if (sovitsModelsData.length > 0) {
          setSelectedSovitsModel(sovitsModelsData[0].id);
        }
      } catch (error) {
        console.error('加载数据失败:', error);
        message.error('加载模型和参考音频列表失败');
      }
    };
    
    fetchData();
  }, []);
  
  // 修改处理PPT上传的函数
  const handlePptUpload = (info) => {
    const { status } = info.file;
    
    if (status === 'uploading') {
      setIsLoading(true);
      return;
    }
    
    if (status === 'done' || status === 'error') {
      // 即使是模拟环境，也要确保文件上传成功
      setIsLoading(false);
      setUploadedPpt(info.file.originFileObj || {
        name: info.file.name,
        size: info.file.size || 1024 * 1024 * 2, // 默认2MB
        type: 'application/vnd.ms-powerpoint'
      });
      
      message.success(`${info.file.name} 上传成功`);
      
      // 模拟解析PPT
      setTimeout(() => {
        // 模拟解析出的幻灯片
        const mockSlides = [
          { id: 1, title: '课程介绍', content: '本课程将介绍语音合成的基本原理和应用场景。', image: 'https://via.placeholder.com/300x200?text=Slide+1' },
          { id: 2, title: '语音合成技术', content: '语音合成技术是将文本转换为语音的过程，主要包括文本分析、语音建模和声音生成三个步骤。', image: 'https://via.placeholder.com/300x200?text=Slide+2' },
          { id: 3, title: '应用场景', content: '语音合成技术广泛应用于导航系统、智能助手、无障碍阅读等领域。', image: 'https://via.placeholder.com/300x200?text=Slide+3' },
          { id: 4, title: '未来发展', content: '随着深度学习技术的发展，语音合成的自然度和表现力将进一步提升。', image: 'https://via.placeholder.com/300x200?text=Slide+4' },
        ];
        setParsedSlides(mockSlides);
      }, 1000);
    }
  };
  
  // 处理GPT模型选择
  const handleGptModelChange = (value) => {
    setSelectedGptModel(value);
  };
  
  // 处理SoVITS模型选择
  const handleSovitsModelChange = (value) => {
    setSelectedSovitsModel(value);
  };
  
  // 处理参考音频选择
  const handleReferenceAudioChange = (value) => {
    setSelectedReferenceAudio(value);
  };
  
  // 处理视频播放/暂停
  const handlePlayVideo = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };
  
  // 处理视频下载
  // 修改处理表单提交（生成视频）函数
  const handleSubmit = async (values) => {
    // 检查是否选择了必要的项目
    if (!selectedGptModel) {
      message.warning('请选择GPT模型');
      return;
    }
    
    if (!selectedSovitsModel) {
      message.warning('请选择SoVITS模型');
      return;
    }
    
    if (!selectedReferenceAudio) {
      message.warning('请选择参考音频');
      return;
    }
    
    if (!uploadedPpt) {
      message.warning('请上传PPT文件');
      return;
    }
    
    try {
      setIsGenerating(true);
      setProgress(0);
      
      // 准备API参数 - 创建FormData对象用于文件上传
      const formData = new FormData();
      
      // 确保上传的PPT文件是有效的File对象
      if (!(uploadedPpt instanceof File)) {
        throw new Error('PPT文件无效，请重新上传');
      }
      formData.append('ppt_file', uploadedPpt);
      
      // 获取选中模型的URL
      const selectedGptModelObj = gptModels.find(model => model.id === selectedGptModel);
      const selectedSovitsModelObj = sovitsModels.find(model => model.id === selectedSovitsModel);
      
      if (!selectedGptModelObj || !selectedSovitsModelObj) {
        throw new Error('无法获取所选模型的URL');
      }
      
      // 添加模型URL
      formData.append('gpt_model_url', selectedGptModelObj.url);
      formData.append('sovits_model_url', selectedSovitsModelObj.url);
      
      // 添加参考音频URL
      let refAudioUrl;
      if (selectedReferenceAudio === 'custom-audio') {
        // 如果是自定义上传的音频，需要先上传到服务器获取URL
        const customAudio = referenceAudios.find(audio => audio.id === 'custom');
        if (customAudio && customAudio.file) {
          const audioFormData = new FormData();
          audioFormData.append('file', customAudio.file);
          
          const token = localStorage.getItem('token');
          const uploadResponse = await fetch('http://127.0.0.1:8000/api/audios/upload', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`
            },
            body: audioFormData
          });
          
          if (!uploadResponse.ok) {
            throw new Error('上传参考音频失败');
          }
          
          const uploadResult = await uploadResponse.json();
          refAudioUrl = uploadResult.file_url;
        } else {
          throw new Error('参考音频文件无效');
        }
      } else {
        // 使用选择的现有音频
        const selectedAudio = referenceAudios.find(audio => audio.path === selectedReferenceAudio);
        if (!selectedAudio) {
          throw new Error('无法获取所选参考音频');
        }
        refAudioUrl = selectedAudio.path;
      }
      
      // 确保refAudioUrl是有效的URL
      if (!refAudioUrl) {
        throw new Error('参考音频URL无效');
      }
      
      formData.append('ref_wav_url', refAudioUrl);
      
      // 打印表单数据，用于调试
      console.log('提交的表单数据:');
      for (let [key, value] of formData.entries()) {
        console.log(`${key}: ${value instanceof File ? value.name : value}`);
      }
      
      // 显示进度条
      const progressInterval = setInterval(() => {
        setProgress(prev => {
          // 模拟进度，最多到95%，剩余5%在实际完成时设置
          return prev < 95 ? prev + 1 : prev;
        });
      }, 1000);
      
      // 调用后端API
      const token = localStorage.getItem('token');
      const response = await fetch('http://127.0.0.1:8000/api/audios/ppt-to-audio-courseware/', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      clearInterval(progressInterval);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || '视频生成失败');
      }
      
      // 获取视频文件
      const blob = await response.blob();
      const videoUrl = URL.createObjectURL(blob);
      
      // 获取文件名
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = 'presentation.mp4';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="(.+)"/);
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1];
        }
      }
      
      setGeneratedVideo({
        videoPath: videoUrl,
        path: videoUrl,
        duration: '未知', // 服务器没有返回时长信息
        size: formatFileSize(blob.size),
        filename: filename
      });
      
      setProgress(100);
      message.success('视频生成成功');
    } catch (error) {
      console.error('生成视频失败:', error);
      message.error(error.message || '生成视频失败，请重试');
    } finally {
      setIsGenerating(false);
    }
  };
  
  // 处理视频下载
  const handleDownloadVideo = () => {
    if (generatedVideo) {
      const link = document.createElement('a');
      link.href = generatedVideo.path;
      link.download = generatedVideo.filename || `课件视频_${new Date().getTime()}.mp4`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      message.success('视频下载已开始');
    }
  };
  
  // 处理重新生成
  const handleRegenerate = () => {
    setGeneratedVideo(null);
    setIsPlaying(false);
    setProgress(0);
  };
  
  // 显示幻灯片预览
  const showPreview = () => {
    setPreviewVisible(true);
  };
  
  // 关闭幻灯片预览
  const handlePreviewCancel = () => {
    setPreviewVisible(false);
  };
  
  // 渲染模型选择区域
  const renderModelSelection = () => (
    <Card title="模型选择" bordered={false} className="model-selection-card">
      <Row gutter={[16, 16]}>
        <Col span={12}>
          <Form.Item
            name="gptModel"
            label="GPT模型"
            rules={[{ required: true, message: '请选择GPT模型' }]}
            initialValue={selectedGptModel}
          >
            <Select
              placeholder="选择GPT模型"
              onChange={handleGptModelChange}
              loading={gptModels.length === 0}
              style={{ width: '100%' }}
              value={selectedGptModel}
            >
              {gptModels.map(model => (
                <Option key={model.id} value={model.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{model.name}</span>
                    <Tag color="blue">{model.description}</Tag>
                  </div>
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Col>
        
        <Col span={12}>
          <Form.Item
            name="sovitsModel"
            label="SoVITS模型"
            rules={[{ required: true, message: '请选择SoVITS模型' }]}
            initialValue={selectedSovitsModel}
          >
            <Select
              placeholder="选择SoVITS模型"
              onChange={handleSovitsModelChange}
              loading={sovitsModels.length === 0}
              style={{ width: '100%' }}
              value={selectedSovitsModel}
            >
              {sovitsModels.map(model => (
                <Option key={model.id} value={model.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{model.name}</span>
                    <Tag color="green">{model.description}</Tag>
                  </div>
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Col>
      </Row>
    </Card>
  );
  
  // 渲染参考音频选择区域
  const renderReferenceAudioSelection = () => {
    return (
      <Card title="参考音频选择" bordered={false} className="reference-audio-card">
        <Tabs defaultActiveKey="1">
          <TabPane tab="选择样本库音频" key="1">
            <Form.Item
              name="referenceAudio"
              rules={[{ required: true, message: '请选择参考音频' }]}
              initialValue={selectedReferenceAudio}
            >
              <Select
                placeholder="选择参考音频"
                onChange={handleReferenceAudioChange}
                loading={referenceAudios.length === 0}
                style={{ width: '100%' }}
              >
                {referenceAudios.map(audio => (
                  <Option key={audio.id} value={audio.path}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div>{audio.name}</div>
                      </div>
                      <Space>
                        <Tag color="cyan">{audio.language}</Tag>
                        <Tag color="purple">{audio.duration}</Tag>
                      </Space>
                    </div>
                  </Option>
                ))}
              </Select>
            </Form.Item>
            
            {selectedReferenceAudio && selectedReferenceAudio !== 'custom-audio' && (
              <div style={{ marginTop: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                  <div style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <Text strong>{referenceAudios.find(audio => audio.path === selectedReferenceAudio)?.name}</Text>
                      <Space>
                        <Tag color="cyan">{referenceAudios.find(audio => audio.path === selectedReferenceAudio)?.language}</Tag>
                        <Tag color="purple">{referenceAudios.find(audio => audio.path === selectedReferenceAudio)?.duration}</Tag>
                      </Space>
                    </div>
                    <audio 
                      src={selectedReferenceAudio} 
                      style={{ width: '100%' }} 
                      controls
                    />
                  </div>
                </div>
                
                <div style={{ marginTop: '16px' }}>
                  <Text strong style={{ display: 'block', marginBottom: '8px' }}>参考文本:</Text>
                  <Form.Item name="referenceText">
                    <Input.TextArea 
                      rows={4} 
                      placeholder="请输入参考文本"
                      onChange={(e) => setReferenceText(e.target.value)}
                    />
                  </Form.Item>
                </div>
              </div>
            )}
          </TabPane>
          <TabPane tab="上传参考音频" key="2">
            <Upload
              name="audio"
              listType="text"
              maxCount={1}
              showUploadList={false}
              accept=".mp3,.wav,.ogg"
              beforeUpload={(file) => {
                // 创建文件的本地URL
                const fileUrl = URL.createObjectURL(file);
                
                // 保存文件信息到状态中
                const customAudio = {
                  id: 'custom',
                  name: file.name,
                  path: 'custom-audio',
                  fileUrl: fileUrl, // 保存本地URL
                  file: file, // 保存文件对象
                  duration: '未知',
                  language: '未知',
                  text: ''
                };
                
                // 更新参考音频列表，添加自定义音频
                setReferenceAudios(prev => {
                  // 检查是否已存在自定义音频
                  const filtered = prev.filter(a => a.id !== 'custom');
                  return [...filtered, customAudio];
                });
                
                // 设置选中的参考音频
                setSelectedReferenceAudio('custom-audio');
                message.success(`${file.name} 上传成功`);
                
                return false; // 阻止默认上传行为
              }}
            >
              <Button icon={<UploadOutlined />}>上传音频文件</Button>
            </Upload>
            
            {selectedReferenceAudio === 'custom-audio' && (
              <div style={{ marginTop: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                  <div style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <Text strong>{referenceAudios.find(audio => audio.id === 'custom')?.name}</Text>
                    </div>
                    <audio 
                      src={referenceAudios.find(audio => audio.id === 'custom')?.fileUrl} 
                      style={{ width: '100%', marginTop: '12px' }} 
                      controls
                    />
                  </div>
                </div>
                
                <div style={{ marginTop: '16px' }}>
                  <Text strong style={{ display: 'block', marginBottom: '8px' }}>参考文本:</Text>
                  <Form.Item name="customReferenceText">
                    <Input.TextArea 
                      rows={4} 
                      placeholder="请输入参考文本"
                      onChange={(e) => setReferenceText(e.target.value)}
                    />
                  </Form.Item>
                </div>
              </div>
            )}
          </TabPane>
        </Tabs>
      </Card>
    );
  };
  
  // 渲染PPT上传区域
  const renderPptUpload = () => (
    <Card title="上传PPT" bordered={false} className="ppt-upload-card">
      <Dragger
        name="ppt"
        multiple={false}
        showUploadList={false}
        accept=".ppt,.pptx"
        disabled={isGenerating}
        beforeUpload={(file) => {
          // 保存文件对象
          setUploadedPpt(file);
          
          // 模拟解析PPT
          setTimeout(() => {
            const mockSlides = [
              { id: 1, title: '课程介绍', content: '本课程将介绍语音合成的基本原理和应用场景。', image: 'https://via.placeholder.com/300x200?text=Slide+1' },
              { id: 2, title: '语音合成技术', content: '语音合成技术是将文本转换为语音的过程，主要包括文本分析、语音建模和声音生成三个步骤。', image: 'https://via.placeholder.com/300x200?text=Slide+2' },
              { id: 3, title: '应用场景', content: '语音合成技术广泛应用于导航系统、智能助手、无障碍阅读等领域。', image: 'https://via.placeholder.com/300x200?text=Slide+3' },
              { id: 4, title: '未来发展', content: '随着深度学习技术的发展，语音合成的自然度和表现力将进一步提升。', image: 'https://via.placeholder.com/300x200?text=Slide+4' },
            ];
            setParsedSlides(mockSlides);
            message.success(`${file.name} 上传成功`);
          }, 1000);
          return false; // 阻止默认上传行为
        }}
      >
        <p className="ant-upload-drag-icon">
          <InboxOutlined style={{ color: '#1890ff', fontSize: '48px' }} />
        </p>
        <p className="ant-upload-text">点击或拖拽PPT文件到此区域上传</p>
        <p className="ant-upload-hint">
          支持 .ppt, .pptx 格式，文件大小不超过 50MB
        </p>
      </Dragger>
      
      {uploadedPpt && (
        <div style={{ marginTop: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <CheckCircleOutlined style={{ color: '#52c41a', marginRight: '8px' }} />
              <Text strong>{uploadedPpt.name}</Text>
              <Text type="secondary" style={{ marginLeft: '8px' }}>
                {(uploadedPpt.size / (1024 * 1024)).toFixed(2)} MB
              </Text>
            </div>
            <Button type="link" onClick={showPreview} disabled={parsedSlides.length === 0}>
              预览解析结果
            </Button>
          </div>
          
          {parsedSlides.length > 0 && (
            <div style={{ marginTop: '16px' }}>
              <Text type="secondary">已解析 {parsedSlides.length} 张幻灯片</Text>
              <Progress percent={100} status="success" size="small" style={{ marginTop: '8px' }} />
            </div>
          )}
        </div>
      )}
    </Card>
  );
  
  // 渲染生成结果
  const renderGeneratedResult = () => {
    if (isGenerating) {
      return (
        <Card title="生成进度" bordered={false} className="result-card">
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <Spin tip="正在生成视频..." />
            <div style={{ marginTop: '20px' }}>
              <Progress percent={progress} status="active" />
            </div>
            <Text type="secondary" style={{ display: 'block', marginTop: '10px' }}>
              请耐心等待，视频生成可能需要几分钟时间...
            </Text>
          </div>
        </Card>
      );
    }
    
    if (!generatedVideo) return null;
    
    return (
      <Card 
        title="生成结果" 
        bordered={false} 
        className="result-card"
        extra={
          <Space>
            <Button 
              type="primary" 
              icon={<DownloadOutlined />} 
              onClick={handleDownloadVideo}
            >
              下载视频
            </Button>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={handleRegenerate}
            >
              重新生成
            </Button>
          </Space>
        }
      >
        <div className="video-container">
          <video
            ref={videoRef}
            src={generatedVideo.path}
            controls={false}
            onEnded={() => setIsPlaying(false)}
            style={{ width: '100%', borderRadius: '8px' }}
          />
          
          <div className="video-controls">
            <Button
              type="primary"
              shape="circle"
              icon={isPlaying ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              size="large"
              onClick={handlePlayVideo}
            />
          </div>
        </div>
        
        <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'space-between' }}>
          <Text>视频时长: {generatedVideo.duration}</Text>
          <Text>文件大小: {generatedVideo.size}</Text>
        </div>
      </Card>
    );
  };
  
  return (
    <div className="courseware-creation-container">
      <Title level={2}>课件制作与下载</Title>
      <Paragraph>
        上传PPT文件，选择语音模型和参考音频，一键生成专业课件视频。系统将自动为每张幻灯片配音，生成流畅的教学视频。
      </Paragraph>
      
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
      >
        <Row gutter={[16, 16]}>
          <Col span={24}>
            {renderPptUpload()}
          </Col>
        </Row>
        
        <Row gutter={[16, 16]} style={{ marginTop: '16px' }}>
          <Col span={24}>
            {renderModelSelection()}
          </Col>
        </Row>
        
        <Row gutter={[16, 16]} style={{ marginTop: '16px' }}>
          <Col span={24}>
            {renderReferenceAudioSelection()}
          </Col>
        </Row>
        
        <Row style={{ marginTop: '20px' }}>
          <Col span={24} style={{ textAlign: 'center' }}>
            <Button
              type="primary"
              htmlType="submit"
              icon={<VideoCameraOutlined />}
              loading={isGenerating}
              disabled={isGenerating || !uploadedPpt}
              size="large"
              style={{ width: '180px', height: '45px', fontSize: '16px' }}
            >
              生成视频
            </Button>
          </Col>
        </Row>
      </Form>
      
      {/* 生成结果显示 */}
      <div style={{ marginTop: '24px' }}>
        {renderGeneratedResult()}
      </div>
      
      {/* 幻灯片预览模态框 */}
      <Modal
        title="幻灯片预览"
        visible={previewVisible}
        onCancel={handlePreviewCancel}
        width={800}
        footer={[
          <Button key="close" onClick={handlePreviewCancel}>
            关闭
          </Button>
        ]}
      >
        <Tabs defaultActiveKey="1">
          <TabPane tab="幻灯片列表" key="1">
            <List
              itemLayout="horizontal"
              dataSource={parsedSlides}
              renderItem={slide => (
                <List.Item>
                  <List.Item.Meta
                    avatar={<FileImageOutlined style={{ fontSize: '24px', color: '#1890ff' }} />}
                    title={`${slide.id}. ${slide.title}`}
                    description={slide.content}
                  />
                  <img src={slide.image} alt={slide.title} style={{ width: '120px', height: '80px', objectFit: 'cover', borderRadius: '4px' }} />
                </List.Item>
              )}
            />
          </TabPane>
          <TabPane tab="缩略图视图" key="2">
            <Row gutter={[16, 16]}>
              {parsedSlides.map(slide => (
                <Col span={6} key={slide.id}>
                  <Card
                    hoverable
                    cover={<img alt={slide.title} src={slide.image} />}
                    size="small"
                  >
                    <Card.Meta title={slide.title} description={`幻灯片 ${slide.id}`} />
                  </Card>
                </Col>
              ))}
            </Row>
          </TabPane>
        </Tabs>
      </Modal>
    </div>
  );
};

export default CoursewareCreation;