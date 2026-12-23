import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Select, Button, Form, Input, InputNumber, Slider, Switch, message, Space, Spin, Progress, List, Typography, Divider, Tag, Radio, Tooltip, Checkbox } from 'antd';
import { SoundOutlined, RobotOutlined, CloudUploadOutlined, SettingOutlined, CheckCircleOutlined, SyncOutlined, PlayCircleOutlined, PauseCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';

const { Option } = Select;
const { Title, Text, Paragraph } = Typography;

// 在组件外部添加模拟API函数

// 模拟获取音频样本列表
const mockFetchAudios = () => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const mockAudios = [
        { id: 1, title: '课程介绍', duration: '2:30', size: '3.5MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_700KB.mp3' },
        { id: 2, title: '第一章概述', duration: '5:15', size: '7.2MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_1MG.mp3' },
        { id: 3, title: '实验讲解', duration: '3:45', size: '4.8MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_2MG.mp3' },
        { id: 4, title: '期末复习', duration: '10:20', size: '12.6MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_5MG.mp3' },
        { id: 5, title: '教学反馈', duration: '1:50', size: '2.3MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_700KB.mp3' },
      ];
      resolve(mockAudios);
    }, 1000);
  });
};

// 模拟开始模型训练
const mockStartTraining = (trainingData) => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      // 模拟训练任务ID
      const taskId = `task_${Date.now()}`;
      resolve({ taskId, message: '训练任务已启动' });
    }, 2000);
  });
};

// 使用闭包保存上次进度，确保进度只增不减
let lastProgress = 0;
// 模拟获取训练进度
const mockGetTrainingProgress = (taskId) => {
  return new Promise((resolve, reject) => {
    // 每次增加5-15的进度
    const increment = Math.floor(Math.random() * 10) + 5;
    // 确保不超过100
    const progress = Math.min(lastProgress + increment, 100);
    lastProgress = progress;
    
    const status = progress < 100 ? 'training' : 'completed';
    
    resolve({ 
      taskId, 
      progress, 
      status,
      message: status === 'training' ? '模型训练中...' : '模型训练完成'
    });
  });
};

// 模拟获取训练结果
const mockGetTrainingResult = (taskId) => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      resolve({
        taskId,
        modelId: `model_${Date.now()}`,
        name: '训练生成的模型',
        description: '通过训练生成的语音模型',
        size: Math.floor(Math.random() * 500) + 100 + 'MB',
        format: 'pth',
        url: '#',
        createdAt: new Date().toISOString(),
      });
    }, 1000);
  });
};

const ModelTraining = () => {
  // 状态管理
  const [form] = Form.useForm();
  const [selectedAudios, setSelectedAudios] = useState([]);
  const [availableAudios, setAvailableAudios] = useState([]);
  const [loading, setLoading] = useState(false);
  const [trainingStatus, setTrainingStatus] = useState(null); // null, 'training', 'completed', 'failed'
  const [trainingProgress, setTrainingProgress] = useState(0);
  const [playingAudio, setPlayingAudio] = useState(null);
  const [audioRefs, setAudioRefs] = useState({});

  // 模拟获取可用的音频样本
  useEffect(() => {
    // 替换模拟获取音频样本列表的函数
    const fetchAudios = async () => {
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
          throw new Error('获取音频样本列表失败');
        }
        
        const data = await response.json();
        console.log('API返回的音频样本数据:', data);
        
        // 转换API返回的数据格式以适应组件需要
        const formattedAudios = data.map(audio => ({
          id: audio.id,
          title: audio.title,
          duration: audio.duration || '未知时长',
          size: formatFileSize(audio.file_size),
          audioUrl: audio.file_url,
          format: audio.format || '未知',
          date: formatDate(audio.created_at),
          isFavorite: audio.is_favorite,
          description: audio.description || ''
        }));
        
        return formattedAudios;
      } catch (error) {
        console.error('获取音频样本列表错误:', error);
        throw error;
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

    const loadAudios = async () => {
      setLoading(true);
      try {
        const audios = await fetchAudios();
        setAvailableAudios(audios);
      } catch (error) {
        console.error('获取音频样本失败:', error);
        message.error('获取音频样本失败，请稍后再试');
      } finally {
        setLoading(false);
      }
    };
  
    loadAudios();
  }, []);
  
  // 处理音频选择
  const handleAudioSelect = (audioIds) => {
    const selected = availableAudios.filter(audio => audioIds.includes(audio.id));
    setSelectedAudios(selected);
  };

  // 处理音频播放
  const handlePlayAudio = (audioId) => {
    if (playingAudio === audioId) {
      // 暂停当前播放的音频
      if (audioRefs[audioId]) {
        audioRefs[audioId].pause();
      }
      setPlayingAudio(null);
    } else {
      // 如果有其他音频在播放，先暂停
      if (playingAudio && audioRefs[playingAudio]) {
        audioRefs[playingAudio].pause();
      }
      
      // 播放选中的音频
      if (audioRefs[audioId]) {
        audioRefs[audioId].play().catch(e => {
          console.error("播放音频失败:", e);
          message.error('播放音频失败，请检查音频文件');
        });
      }
      setPlayingAudio(audioId);
    }
  };

  // 处理表单提交（开始训练）
  const handleSubmit = async (values) => {
    if (selectedAudios.length === 0) {
      message.warning('请至少选择一个音频样本');
      return;
    }
  
    setTrainingStatus('training');
    setTrainingProgress(0);
  
    try {
      // 只取第一个音频的url（如需多选可调整为合并音频）
      const audioUrl = selectedAudios[0].audioUrl;
  
      // 构造请求体，字段名与接口一致
      const trainingData = {
        audio_url: audioUrl,
        sovits_name: values.sovitsModelName,
        gpt_name: values.gptModelName,
        sovits_batch_size: values.sovits_batch_size,
        sovits_total_epoch: values.sovits_total_epoch,
        sovits_text_low_lr_rate: values.sovits_text_norm,
        sovits_save_every_epoch: values.sovits_save_every_epoch,
        gpt_batch_size: values.gpt_batch_size,
        gpt_total_epoch: values.gpt_total_epoch,
        gpt_save_every_epoch: values.gpt_save_every_epoch,
      };
  
      const token = localStorage.getItem('token');
      const response = await fetch('http://127.0.0.1:8000/api/models/train', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(trainingData)
      });
  
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || '模型训练失败');
      }
  
      const result = await response.json();
      setTrainingStatus('completed');
      setTrainingProgress(100);
      message.success('模型训练成功！');
      // 可根据 result.models 展示模型信息
  
    } catch (error) {
      console.error('模型训练失败:', error);
      message.error(error.message || '模型训练失败，请稍后再试');
      setTrainingStatus('failed');
    }
  };

  // 渲染音频选择列表
  const renderAudioList = () => (
    <Card title="选择音频样本" bordered={false} className="audio-selection-card">
      {loading ? (
        <div style={{ textAlign: 'center', padding: '20px' }}>
          <Spin tip="加载音频样本..." />
        </div>
      ) : (
        <>
          <Select
            mode="multiple"
            style={{ width: '100%', marginBottom: '20px' }}
            placeholder="请选择音频样本"
            onChange={handleAudioSelect}
            optionLabelProp="label"
          >
            {availableAudios.map(audio => (
              <Option key={audio.id} value={audio.id} label={audio.title}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>{audio.title}</span>
                  <span style={{ color: '#999' }}>{audio.duration} | {audio.size}</span>
                </div>
              </Option>
            ))}
          </Select>

          <List
            itemLayout="horizontal"
            dataSource={selectedAudios}
            locale={{ emptyText: '未选择任何音频样本' }}
            renderItem={audio => (
              <List.Item
                actions={[
                  <Button 
                    type="link"
                    icon={playingAudio === audio.id ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                    onClick={() => handlePlayAudio(audio.id)}
                  >
                    {playingAudio === audio.id ? '暂停' : '播放'}
                  </Button>
                ]}
              >
                <List.Item.Meta
                  avatar={<SoundOutlined style={{ fontSize: '24px', color: '#1890ff' }} />}
                  title={audio.title}
                  description={`时长: ${audio.duration} | 大小: ${audio.size}`}
                />
                <audio 
                  ref={el => audioRefs[audio.id] = el} 
                  src={audio.audioUrl} 
                  onEnded={() => setPlayingAudio(null)}
                />
              </List.Item>
            )}
          />
        </>
      )}
    </Card>
  );

  // 渲染训练状态
  // 在renderTrainingStatus函数中添加重新训练按钮
  const renderTrainingStatus = () => {
    if (!trainingStatus) return null;
  
    return (
      <Card 
        title="训练状态" 
        bordered={false}
        className="training-status-card"
      >
        <div style={{ textAlign: 'center' }}>
          {trainingStatus === 'training' && (
            <>
              <SyncOutlined spin style={{ fontSize: '24px', color: '#1890ff', marginBottom: '16px' }} />
              <Title level={4}>正在训练模型...</Title>
              <Progress percent={trainingProgress} status="active" />
              <Paragraph style={{ marginTop: '16px' }}>
                请耐心等待，训练过程可能需要几分钟到几小时不等，取决于数据量和参数设置。
              </Paragraph>
            </>
          )}
          
          {trainingStatus === 'completed' && (
            <>
              <CheckCircleOutlined style={{ fontSize: '24px', color: '#52c41a', marginBottom: '16px' }} />
              <Title level={4}>模型训练完成！</Title>
              <Progress percent={100} status="success" />
              <Paragraph style={{ marginTop: '16px' }}>
                模型已成功训练并保存到模型库中，您可以在模型管理页面查看和使用该模型。
              </Paragraph>
              <Space>
                <Button type="primary" href="/models">
                  前往模型管理
                </Button>
                <Button onClick={handleReset}>
                  重新训练
                </Button>
              </Space>
            </>
          )}
          
          {trainingStatus === 'failed' && (
            <>
              <CloseCircleOutlined style={{ fontSize: '24px', color: '#f5222d', marginBottom: '16px' }} />
              <Title level={4}>模型训练失败</Title>
              <Progress percent={trainingProgress} status="exception" />
              <Paragraph style={{ marginTop: '16px' }}>
                很抱歉，模型训练过程中出现错误。请检查参数设置和音频样本，然后重试。
              </Paragraph>
              <Button type="primary" danger onClick={() => setTrainingStatus(null)}>
                重新训练
              </Button>
            </>
          )}
        </div>
      </Card>
    );
  };
  
  // 添加重置函数
  const handleReset = () => {
    // 重置所有状态
    setTrainingStatus(null);
    setTrainingProgress(0);
    setSelectedAudios([]);
    
    // 重置表单到默认值
    form.resetFields();
  };

  // 修改return部分的布局结构
  return (
    <div className="model-training-container" style={{ padding: '20px' }}>
      <Title level={2}>模型训练</Title>
      <Paragraph>
        通过选择音频样本和设置参数，同时训练SoVITS语音合成模型和GPT语言模型。训练完成后，模型将自动保存到模型库中。
      </Paragraph>
      
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        disabled={trainingStatus === 'training'}
      >
        {/* 音频选择区域放在上方 */}
        <Row gutter={[16, 16]} style={{ marginTop: '20px' }}>
          <Col span={24}>
            {renderAudioList()}
          </Col>
        </Row>
               {/* 基本信息设置 */}
               <Row gutter={[16, 16]} style={{ marginTop: '16px' }}>
          <Col span={24}>
            <Card title="基本信息" bordered={false} className="basic-info-card">
              
              <Row gutter={24}>
                <Col span={12}>
                  <Form.Item name="gptModelName" label="GPT模型名称" rules={[{ required: true, message: '请输入GPT模型名称' }]}>
                    <Input placeholder="例如：my_gpt_model" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="sovitsModelName" label="SoVITS模型名称" rules={[{ required: true, message: '请输入SoVITS模型名称' }]}>
                    <Input placeholder="例如：my_sovits_model" />
                  </Form.Item>
                </Col>
              </Row>
            </Card>
          </Col>
        </Row>
        
        {/* 参数设置区域并排放在下方 */}
        <Row gutter={[16, 16]} style={{ marginTop: '16px' }}>
          <Col span={12}>
            <Card title="SoVITS参数" bordered={false} className="params-card">
              <Form.Item name="sovits_batch_size" label="每批处理数(batch_size)" initialValue={4}>
                <Slider min={1} max={16} marks={{ 1: '1', 8: '8', 16: '16' }} />
              </Form.Item>
              <Form.Item name="sovits_total_epoch" label="总训练轮次(total_epoch)" initialValue={8}>
                <Slider min={1} max={20} marks={{ 1: '1', 10: '10', 20: '20' }} />
              </Form.Item>
              <Form.Item name="sovits_text_norm" label="文本低学习率" initialValue={0.4}>
                <Slider min={0.1} max={1.0} step={0.1} marks={{ 0.1: '0.1', 0.5: '0.5', 1.0: '1.0' }} />
              </Form.Item>
              <Form.Item name="sovits_save_every_epoch" label="保存频率(save_every_epoch)" initialValue={4}>
                <Slider min={1} max={10} marks={{ 1: '1', 5: '5', 10: '10' }} />
              </Form.Item>
            </Card>
          </Col>
          <Col span={12}>
            <Card title="GPT参数" bordered={false} className="params-card">
              <Form.Item name="gpt_batch_size" label="每批处理数(batch_size)" initialValue={4}>
                <Slider min={1} max={16} marks={{ 1: '1', 8: '8', 16: '16' }} />
              </Form.Item>
              <Form.Item name="gpt_total_epoch" label="总训练轮次(total_epoch)" initialValue={15}>
                <Slider min={1} max={30} marks={{ 1: '1', 15: '15', 30: '30' }} />
              </Form.Item>
              <Form.Item name="gpt_save_every_epoch" label="保存频率(save_every_epoch)" initialValue={5}>
                <Slider min={1} max={10} marks={{ 1: '1', 5: '5', 10: '10' }} />
              </Form.Item>
            </Card>
          </Col>
        </Row>
        
        {/* 训练按钮居中 */}
        <Row style={{ marginTop: '20px' }}>
          <Col span={24} style={{ textAlign: 'center' }}>
            <Button 
              type="primary" 
              htmlType="submit" 
              icon={<CloudUploadOutlined />}
              loading={trainingStatus === 'training'}
              disabled={selectedAudios.length === 0 || trainingStatus === 'training'}
              size="large"
              style={{ width: '180px', height: '45px', fontSize: '16px' }}
            >
              开始训练
            </Button>
          </Col>
        </Row>
      </Form>
      
      {/* 训练状态显示 */}
      {renderTrainingStatus()}
      
      <style jsx>{`
        .model-training-container {
          background-color: #f5f7fa;
          border-radius: 8px;
        }
        
        .audio-selection-card,
        .basic-info-card,
        .params-card,
        .training-status-card {
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.09);
          border-radius: 8px;
          margin-bottom: 16px;
          height: 100%;
        }
        
        .ant-slider-mark-text {
          font-size: 12px;
        }
      `}</style>
    </div>
  );
};

export default ModelTraining;