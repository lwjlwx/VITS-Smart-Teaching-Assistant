import React, { useState, useRef, useEffect } from 'react';
import { List, Card, Pagination, Button, Row, Col, Upload, message, Modal, Space, Divider, Tag, Spin, Empty } from 'antd';
import { Layout, Typography } from 'antd';
import { 
  AudioOutlined, 
  UploadOutlined, 
  DeleteOutlined, 
  AudioMutedOutlined, 
  HeartOutlined, 
  HeartFilled, 
  SoundOutlined,
  CustomerServiceOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import { ReactMediaRecorder } from 'react-media-recorder';
import WaveSurfer from 'wavesurfer.js';

const { Content } = Layout;
const { Title, Text } = Typography;

const Page = ({ title, content }) => (
  <div>
    <Typography.Title level={2}>{title}</Typography.Title>
    <p>{content}</p>
  </div>
);

// Move getSupportedMimeType to the top level of the component
const SoundDisplay = ({ samples = [] }) => {
  // Add this function before other state declarations
  // 修改获取支持的MIME类型函数，增加更多兼容性处理
  const getSupportedMimeType = () => {
    if (!window.MediaRecorder) {
      console.error('浏览器不支持MediaRecorder API');
      return '';
    }
    
    // 按优先级排序的MIME类型列表
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/ogg',
      'audio/mp4',
      ''  // 空字符串表示使用默认格式
    ];
    
    for (let type of types) {
      try {
        if (type === '' || MediaRecorder.isTypeSupported(type)) {
          console.log('使用录音格式:', type || '默认格式');
          return type;
        }
      } catch (e) {
        console.error('检查MIME类型支持时出错:', e);
      }
    }
    return '';
  };

  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const nextIdRef = useRef(0);
  const [isRecorderModalVisible, setIsRecorderModalVisible] = useState(false);
  const [wavesurfer, setWavesurfer] = useState(null);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState(null);
  const waveformRef = useRef(null);
  
  // 新增状态
  const [recommendedSamples, setRecommendedSamples] = useState([]);
  const [selectedSampleId, setSelectedSampleId] = useState(null);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [activeTab, setActiveTab] = useState('all'); // 'all' 或 'favorites'
  const [totalCount, setTotalCount] = useState(0);

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;
  const [playingIndex, setPlayingIndex] = useState(null);
  const [playingRecommendedIndex, setPlayingRecommendedIndex] = useState(null);
  
  // 添加录音相关的状态
  const [recording, setRecording] = useState(false);
  const [audioChunks, setAudioChunks] = useState([]);
  const mediaRecorderRef = useRef(null);

  // 开始录音
  const startRecordingNative = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log('麦克风权限获取成功，开始录音');
      
      // 清空之前的录音数据
      setAudioChunks([]);
      
      // 创建MediaRecorder实例
      const mimeType = getSupportedMimeType();
      const options = mimeType ? { mimeType } : {};
      const mediaRecorder = new MediaRecorder(stream, options);
      
      // 保存MediaRecorder实例
      mediaRecorderRef.current = mediaRecorder;
      
      // 监听数据可用事件
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          setAudioChunks((chunks) => [...chunks, event.data]);
        }
      };
      
      // 监听录音停止事件
      mediaRecorder.onstop = () => {
        console.log('录音停止');
        const chunks = audioChunks;
        if (chunks.length === 0) {
          console.error('没有录音数据');
          message.error('录音失败，未获取到数据');
          return;
        }
        
        // 创建Blob对象
        const blob = new Blob(chunks, { type: mediaRecorder.mimeType });
        const url = URL.createObjectURL(blob);
        
        console.log('录音完成，blob大小:', blob.size, '类型:', blob.type);
        
        // 设置录音数据
        setRecordedAudioBlob({ url, blob });
        
        // 加载波形图
        if (wavesurfer) {
          wavesurfer.load(url);
        }
        
        // 关闭麦克风
        stream.getTracks().forEach(track => track.stop());
      };
      
      // 开始录音
      mediaRecorder.start();
      setRecording(true);
    } catch (error) {
      console.error('开始录音失败:', error);
      message.error('无法开始录音，请检查麦克风权限');
    }
  };
  
  // 停止录音
  const stopRecordingNative = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  // 获取音频列表
  const fetchAudioList = async (page = 1, favoritesOnly = false) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const skip = (page - 1) * pageSize;
      const url = `http://127.0.0.1:8000/api/audios/my?skip=${skip}&limit=${pageSize}&favorites_only=${favoritesOnly}&show_all=false`;
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('获取音频列表失败');
      }
      
      const data = await response.json();
      console.log('获取到的音频列表:', data);
      
      // 检查返回的数据结构，如果是数组则直接使用，否则尝试获取items属性
      const audioItems = Array.isArray(data) ? data : (data.items || []);
      const totalItems = Array.isArray(data) ? data.length : (data.total || audioItems.length);
      
      // 更新音频列表和总数
      setFiles(audioItems);
      setTotalCount(totalItems);
      
      // 从返回的数据中提取收藏状态
      if (Array.isArray(data)) {
        const favoriteIds = data.filter(item => item.is_favorite).map(item => item.id);
        setFavorites(favoriteIds);
      } else {
        // 如果仍需要单独获取收藏列表，保留此调用
        fetchFavorites();
      }
    } catch (error) {
      console.error('获取音频列表失败:', error);
      message.error('获取音频列表失败，请稍后再试');
    } finally {
      setLoading(false);
    }
  };
  
  // 获取收藏列表
  const fetchFavorites = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const response = await fetch('http://127.0.0.1:8000/api/audios/my?favorites_only=true&show_all=false', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('获取收藏列表失败');
      }
      
      const data = await response.json();
      // 提取收藏的音频ID，处理不同的返回格式
      const favoriteIds = Array.isArray(data) 
        ? data.map(item => item.id)
        : ((data.items || []).map(item => item.id));
      setFavorites(favoriteIds);
    } catch (error) {
      console.error('获取收藏列表失败:', error);
    }
  };
  
  // 组件挂载时获取音频列表
  useEffect(() => {
    fetchAudioList(currentPage, activeTab === 'favorites');
  }, [currentPage, activeTab]);

  // 根据当前标签过滤文件
  const filteredFiles = files;
  const paginatedSamples = filteredFiles;
  const totalSamples = totalCount;

  const audioRefs = useRef([]);
  const recommendedAudioRefs = useRef([]);
  
  useEffect(() => {
    audioRefs.current = audioRefs.current.slice(0, paginatedSamples.length);
  }, [paginatedSamples]);
  
  useEffect(() => {
    recommendedAudioRefs.current = recommendedAudioRefs.current.slice(0, recommendedSamples.length);
  }, [recommendedSamples]);

  const onPageChange = (page) => {
    setCurrentPage(page);
    setPlayingIndex(null);
    fetchAudioList(page, activeTab === 'favorites');
  };

  // 切换标签
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentPage(1);
    fetchAudioList(1, tab === 'favorites');
  };

  // 获取推荐
  const fetchRecommendations = async (audioId) => {
    if (!audioId) return;
    
    setLoadingRecommendations(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const response = await fetch(`http://127.0.0.1:8000/api/audios/${audioId}/recommendations?recommendation_type=hybrid&show_all=false`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('获取推荐失败');
      }
      
      const data = await response.json();
      console.log('推荐列表数据:', data);
      
      // 修改这里：检查返回的数据是否为数组
      setRecommendedSamples(Array.isArray(data) ? data : (data.items || []));
    } catch (error) {
      console.error("获取推荐失败:", error);
      message.error('获取推荐失败，请稍后再试');
    } finally {
      setLoadingRecommendations(false);
    }
  };

  const handlePlayAudio = (index, isRecommended = false) => {
    // 停止当前播放的音频
    if (playingIndex !== null) {
      audioRefs.current[playingIndex]?.pause();
    }
    if (playingRecommendedIndex !== null) {
      recommendedAudioRefs.current[playingRecommendedIndex]?.pause();
    }

    const refs = isRecommended ? recommendedAudioRefs : audioRefs;
    const currentRef = refs.current[index];
    
    if (currentRef) {
      if ((isRecommended && playingRecommendedIndex === index) || 
          (!isRecommended && playingIndex === index)) {
        currentRef.pause();
        if (isRecommended) {
          setPlayingRecommendedIndex(null);
        } else {
          setPlayingIndex(null);
        }
      } else {
        currentRef.play().catch((e) => {
          console.error("Error playing audio:", e);
          message.error('播放音频失败，请检查音频文件是否损坏。');
        });
        
        if (isRecommended) {
          setPlayingRecommendedIndex(index);
          setPlayingIndex(null);
        } else {
          setPlayingIndex(index);
          setPlayingRecommendedIndex(null);
          
          // 当播放主列表中的音频时，获取推荐
          const audioId = paginatedSamples[index].id;
          setSelectedSampleId(audioId);
          fetchRecommendations(audioId);
          
          // 记录音频使用情况
          recordAudioUsage(audioId);
        }
      }
    }
  };

  // 记录音频使用情况
  const recordAudioUsage = async (audioId) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      
      // 修改API路径从audio到audios
      await fetch(`http://127.0.0.1:8000/api/audios/${audioId}/usage`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
    } catch (error) {
      console.error("记录音频使用情况失败:", error);
    }
  };

  // 删除音频
  const handleDeleteSample = async (id) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      // 修改API路径从audio到audios
      const response = await fetch(`http://127.0.0.1:8000/api/audios/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('删除音频失败');
      }
      
      if (playingIndex !== null && paginatedSamples[playingIndex] && paginatedSamples[playingIndex].id === id) {
        audioRefs.current[playingIndex]?.pause();
        setPlayingIndex(null);
      }
      
      message.success('音频删除成功');
      
      // 如果删除的是当前选中的样本，清空推荐
      if (id === selectedSampleId) {
        setSelectedSampleId(null);
        setRecommendedSamples([]);
      }
      
      // 重新获取音频列表
      fetchAudioList(currentPage, activeTab === 'favorites');
    } catch (error) {
      console.error("删除音频失败:", error);
      message.error('删除音频失败，请稍后再试');
    }
  };

  // 收藏/取消收藏
  const toggleFavorite = async (id) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const isFavorite = favorites.includes(id);
      const method = isFavorite ? 'DELETE' : 'POST';
      
      // 修改API路径从audio到audios
      const response = await fetch(`http://127.0.0.1:8000/api/audios/${id}/favorite`, {
        method: method,
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error(isFavorite ? '取消收藏失败' : '添加收藏失败');
      }
      
      // 更新本地收藏状态
      if (isFavorite) {
        setFavorites(favorites.filter(favId => favId !== id));
        message.success('已取消收藏');
      } else {
        setFavorites([...favorites, id]);
        message.success('已添加到收藏');
      }
      
      // 如果当前是收藏标签，需要重新获取列表
      if (activeTab === 'favorites') {
        fetchAudioList(currentPage, true);
      }
    } catch (error) {
      console.error("更新收藏状态失败:", error);
      message.error('更新收藏状态失败，请稍后再试');
    }
  };

  // 上传音频
  const customUpload = async (options) => {
    const { onSuccess, onError, file } = options;
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', file.name);
      formData.append('extract_features', 'true');
      
      // 修改API路径从audio到audios
      const response = await fetch('http://127.0.0.1:8000/api/audios/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      if (!response.ok) {
        throw new Error('上传音频失败');
      }
      
      const result = await response.json();
      console.log('上传音频结果:', result);
      
      message.success('音频上传成功');
      onSuccess("上传成功");
      
      // 重新获取音频列表
      fetchAudioList(currentPage, activeTab === 'favorites');
    } catch (error) {
      console.error("上传失败:", error);
      onError({ status: 'error' });
      message.error('上传失败，请稍后再试。');
    }
  };

  // 初始化WaveSurfer
  useEffect(() => {
    if (isRecorderModalVisible && waveformRef.current && !wavesurfer) {
      const ws = WaveSurfer.create({
        container: waveformRef.current,
        waveColor: '#ddd',
        progressColor: '#3b5998',
        height: 100,
        responsive: true,
      });
      setWavesurfer(ws);
      
      return () => {
        ws.destroy();
        setWavesurfer(null);
      };
    }
  }, [isRecorderModalVisible]);

  // 录音停止后的处理函数
  const handleRecordingStop = (blobUrl, blob) => {
    console.log('录音停止，获取到的blob:', blob);
    
    if (!blob || blob.size === 0) {
      console.error('录音数据为空');
      message.error('录音数据为空，请检查麦克风权限并重试');
      return;
    }
    
    setRecordedAudioBlob({ url: blobUrl, blob });
    if (wavesurfer) {
      wavesurfer.load(blobUrl);
    }
  };

  // 修改保存录音的请求配置
  const handleSaveRecording = async () => {
    if (!recordedAudioBlob || !recordedAudioBlob.blob) {
      message.warning('请先录制音频');
      return;
    }
    
    if (recordedAudioBlob.blob.size === 0) {
      // 尝试从URL重新获取blob数据
      try {
        const response = await fetch(recordedAudioBlob.url);
        const blob = await response.blob();
        
        if (blob.size === 0) {
          message.error('录音数据为空，请重新录制');
          return;
        }
        
        // 更新blob数据
        recordedAudioBlob.blob = blob;
        console.log('从URL重新获取的blob大小:', blob.size, '类型:', blob.type);
      } catch (error) {
        console.error('从URL获取blob失败:', error);
        message.error('录音数据处理失败，请重新录制');
        return;
      }
    }
    
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const now = new Date();
      // 根据实际录制的MIME类型选择合适的扩展名
      const extension = recordedAudioBlob.blob.type.includes('webm') ? 'webm' : 
                        recordedAudioBlob.blob.type.includes('ogg') ? 'ogg' : 
                        recordedAudioBlob.blob.type.includes('mp4') ? 'mp4' : 'wav';
      
      const fileName = `录音_${now.getFullYear()}${(now.getMonth()+1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}_${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}${now.getSeconds().toString().padStart(2, '0')}.${extension}`;
      
      console.log('准备上传的blob大小:', recordedAudioBlob.blob.size, '类型:', recordedAudioBlob.blob.type);
      
      const formData = new FormData();
      formData.append('file', recordedAudioBlob.blob, fileName);
      formData.append('title', fileName);
      formData.append('description', `录制于: ${now.toLocaleString()}`);
      formData.append('extract_features', 'true');
      
      // 移除credentials选项，可能导致CORS预检请求失败
      const response = await fetch('http://127.0.0.1:8000/api/audios/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('上传录音失败，服务器返回:', errorText);
        throw new Error(`上传录音失败: ${response.status} ${errorText}`);
      }
      
      message.success('录音已保存并添加到列表');
      setIsRecorderModalVisible(false);
      setRecordedAudioBlob(null);
      
      // 重新获取音频列表
      fetchAudioList(currentPage, activeTab === 'favorites');
    } catch (error) {
      console.error("保存录音失败:", error);
      message.error('保存录音失败，请稍后再试');
    }
  };

  // 打开录音模态框
  const showRecorderModal = () => {
    setIsRecorderModalVisible(true);
    setRecordedAudioBlob(null);
  };

  // 关闭录音模态框
  const handleCancelRecorder = () => {
    // 如果正在录音，先停止录音
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
    
    // 释放录音资源
    if (recordedAudioBlob && recordedAudioBlob.url) {
      URL.revokeObjectURL(recordedAudioBlob.url);
    }
    
    setIsRecorderModalVisible(false);
    setRecordedAudioBlob(null);
    setAudioChunks([]);
  };

  // 渲染音频卡片
  const renderAudioCard = (item, index, isRecommended = false) => {
    // 使用API返回的is_favorite字段或从favorites数组中检查
    const isFavorite = item.is_favorite || favorites.includes(item.id);
    const isPlaying = isRecommended ? playingRecommendedIndex === index : playingIndex === index;
    const isSelected = !isRecommended && selectedSampleId === item.id;
    
    // 修改API路径从audio到audios
    const audioUrl = item.file_url || `http://127.0.0.1:8000/api/audios/file/${item.id}`;
    return (
      <Card 
        hoverable
        className={isSelected ? 'selected-audio-card' : ''}
        style={{
          borderRadius: '12px',
          overflow: 'hidden',
          boxShadow: isSelected ? '0 0 10px rgba(24, 144, 255, 0.5)' : '0 2px 8px rgba(0,0,0,0.09)',
          borderColor: isSelected ? '#1890ff' : undefined,
          transition: 'all 0.3s',
          background: isRecommended ? 'linear-gradient(135deg, #f5f7fa 0%, #e4ecfb 100%)' : undefined
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
            <div 
              style={{ 
                width: '50px', 
                height: '50px', 
                borderRadius: '50%', 
                background: isRecommended ? '#52c41a' : '#1890ff', 
                display: 'flex', 
                justifyContent: 'center', 
                alignItems: 'center',
                marginRight: '12px'
              }}
            >
              {isRecommended ? 
                <CustomerServiceOutlined style={{ fontSize: '24px', color: 'white' }} /> : 
                <AudioOutlined style={{ fontSize: '24px', color: 'white' }} />
              }
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 'bold', fontSize: '16px', marginBottom: '4px', color: '#333' }}>
                {item.title}
              </div>
              <div style={{ fontSize: '12px', color: '#888' }}>
                {item.description || `上传于: ${new Date(item.created_at).toLocaleString()}`}
              </div>
            </div>
            <Button
              type="text"
              icon={isFavorite ? <HeartFilled style={{ color: '#ff4d4f' }} /> : <HeartOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(item.id);
              }}
              style={{ marginRight: '8px' }}
            />
          </div>
          
          <audio 
            ref={(el) => {
              if (isRecommended) {
                recommendedAudioRefs.current[index] = el;
              } else {
                audioRefs.current[index] = el;
              }
            }} 
            src={audioUrl} 
          />
          
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
            <Button
              type="primary"
              shape="round"
              icon={<SoundOutlined />}
              onClick={() => handlePlayAudio(index, isRecommended)}
              style={{ 
                flex: 1, 
                marginRight: '8px',
                background: isPlaying ? '#ff4d4f' : (isRecommended ? '#52c41a' : undefined)
              }}
            >
              {isPlaying ? '停止' : '播放'}
            </Button>
            
            {!isRecommended && (
              <Button
                danger
                shape="round"
                icon={<DeleteOutlined />}
                onClick={() => handleDeleteSample(item.id)}
              />
            )}
          </div>
        </div>
      </Card>
    );
  };

  return (
    <div className="sound-display-container" style={{ padding: '24px' }}>
      <Layout style={{ background: 'transparent' }}>
        <Content>
          <div style={{ 
            background: 'linear-gradient(135deg, #1890ff 0%, #722ed1 100%)', 
            padding: '30px', 
            borderRadius: '16px',
            marginBottom: '24px',
            color: 'white'
          }}>
            <Title level={2} style={{ color: 'white', margin: 0 }}>个性化语音库</Title>
            <Text style={{ color: 'rgba(255, 255, 255, 0.85)' }}>
              收集、管理和发现您喜爱的音频样本，让声音为您的创作增添魅力
            </Text>
          </div>
        </Content>
      </Layout>
      
      <Row gutter={[24, 24]}>
        <Col span={24} lg={16}>
          <Card 
            title={
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span style={{ marginRight: '16px' }}>我的音频</span>
                <Tag.CheckableTag 
                  checked={activeTab === 'all'} 
                  onChange={() => handleTabChange('all')}
                  style={{ fontSize: '14px' }}
                >
                  全部
                </Tag.CheckableTag>
                <Tag.CheckableTag 
                  checked={activeTab === 'favorites'} 
                  onChange={() => handleTabChange('favorites')}
                  style={{ fontSize: '14px' }}
                >
                  收藏
                </Tag.CheckableTag>
              </div>
            }
            extra={
              <Space>
                <Button 
                  type="primary" 
                  icon={<AudioMutedOutlined />} 
                  onClick={showRecorderModal}
                >
                  录制音频
                </Button>
                <Upload
                  accept="audio/*"
                  multiple
                  customRequest={customUpload}
                  showUploadList={false}
                >
                  <Button icon={<UploadOutlined />}>上传音频</Button>
                </Upload>
              </Space>
            }
            style={{ borderRadius: '12px' }}
          >
            <Spin spinning={loading}>
              {paginatedSamples.length > 0 ? (
                <>
                  <List
                    grid={{
                      gutter: 16,
                      xs: 1,
                      sm: 1,
                      md: 2,
                      lg: 2,
                      xl: 3,
                      xxl: 3,
                    }}
                    dataSource={paginatedSamples}
                    renderItem={(item, index) => (
                      <List.Item>
                        {renderAudioCard(item, index)}
                      </List.Item>
                    )}
                  />
                  
                  <Row justify="center" style={{ marginTop: 16 }}>
                    <Pagination
                      current={currentPage}
                      pageSize={pageSize}
                      total={totalSamples}
                      onChange={onPageChange}
                      showSizeChanger={false}
                    />
                  </Row>
                </>
              ) : (
                <Empty 
                  description={activeTab === 'favorites' ? "暂无收藏音频" : "暂无音频"} 
                  image={Empty.PRESENTED_IMAGE_SIMPLE} 
                />
              )}
            </Spin>
          </Card>
        </Col>
        
        <Col span={24} lg={8}>
          <Card 
            title={
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span style={{ marginRight: '8px' }}>推荐音频</span>
                {selectedSampleId && (
                  <Button 
                    type="link" 
                    icon={<ReloadOutlined />} 
                    onClick={() => fetchRecommendations(selectedSampleId)}
                    size="small"
                  >
                    刷新
                  </Button>
                )}
              </div>
            }
            style={{ 
              borderRadius: '12px',
              height: '100%',
              background: 'linear-gradient(135deg, #f9f9f9 0%, #f0f2f5 100%)'
            }}
          >
            <Spin spinning={loadingRecommendations}>
              {selectedSampleId ? (
                recommendedSamples.length > 0 ? (
                  <List
                    dataSource={recommendedSamples}
                    renderItem={(item, index) => (
                      <List.Item>
                        {renderAudioCard(item, index, true)}
                      </List.Item>
                    )}
                  />
                ) : (
                  <Empty 
                    description="暂无推荐" 
                    image={Empty.PRESENTED_IMAGE_SIMPLE} 
                  />
                )
              ) : (
                <div style={{ 
                  textAlign: 'center', 
                  padding: '40px 0',
                  color: '#888'
                }}>
                  <CustomerServiceOutlined style={{ fontSize: '48px', color: '#d9d9d9', marginBottom: '16px' }} />
                  <p>播放任意音频以获取相似推荐</p>
                </div>
              )}
            </Spin>
          </Card>
        </Col>
      </Row>

      <Modal
            title="录制音频"
            open={isRecorderModalVisible}
            onCancel={handleCancelRecorder}
            footer={null}
            width={600}
            style={{ borderRadius: '16px' }}
          >
            <div>
              <div style={{ 
                padding: '20px', 
                background: '#f5f5f5', 
                borderRadius: '12px',
                marginBottom: '20px'
              }}>
                <div style={{ 
                  fontSize: '16px', 
                  marginBottom: '12px',
                  display: 'flex',
                  alignItems: 'center'
                }}>
                  <div style={{ 
                    width: '10px', 
                    height: '10px', 
                    borderRadius: '50%', 
                    background: recording ? '#ff4d4f' : '#52c41a',
                    marginRight: '8px'
                  }}></div>
                  状态: {recording ? '录制中...' : recordedAudioBlob ? '已停止' : '就绪'}
                </div>
                <div ref={waveformRef} style={{ marginTop: '20px', marginBottom: '20px' }}></div>
                
                <Space>
                  <Button 
                    type="primary" 
                    onClick={startRecordingNative}
                    disabled={recording}
                    shape="round"
                    icon={<AudioMutedOutlined />}
                  >
                    开始录音
                  </Button>
                  <Button 
                    danger 
                    onClick={stopRecordingNative} 
                    disabled={!recording}
                    shape="round"
                  >
                    停止录音
                  </Button>
                  {recordedAudioBlob && recordedAudioBlob.blob && recordedAudioBlob.blob.size > 0 && (
                    <Button 
                      type="primary" 
                      onClick={handleSaveRecording}
                      shape="round"
                    >
                      保存录音
                    </Button>
                  )}
                </Space>
              </div>
              
              {recordedAudioBlob && recordedAudioBlob.url && (
                <div>
                  <Divider>预览</Divider>
                  <audio 
                    src={recordedAudioBlob.url} 
                    controls 
                    style={{ width: '100%', borderRadius: '8px' }}
                  />
                </div>
              )}
            </div>
          </Modal>

      <style jsx>{`
        .sound-display-container .ant-card-body {
          padding: 16px;
        }
        .sound-display-container .ant-list-item {
          margin-bottom: 16px;
        }
        .sound-display-container .selected-audio-card {
          transform: translateY(-5px);
        }
      `}</style>
    </div>
  );
};

export default SoundDisplay;
