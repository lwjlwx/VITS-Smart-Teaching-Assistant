import React, { useState, useEffect, useRef } from 'react';
import { 
  Card, Row, Col, Select, Button, Form, Input, InputNumber, 
  Slider, Switch, message, Space, Spin, Typography, Upload, 
  Divider, Radio, Tabs, Tooltip, List, Tag,Pagination
} from 'antd';
import { 
  SoundOutlined, UploadOutlined, DownloadOutlined, 
  PlayCircleOutlined, PauseCircleOutlined, LoadingOutlined,
  SettingOutlined, QuestionCircleOutlined, FileTextOutlined
} from '@ant-design/icons';

const { Option } = Select;
const { Title, Text, Paragraph } = Typography;
const { TabPane } = Tabs;
const { TextArea } = Input;
// 模拟获取GPT模型列表

// 模拟文本分割方法列表
const textSplitMethods = [
  { value: 'cut0', label: '不切分' },
  { value: 'cut1', label: '按英文句号切分' },
  { value: 'cut2', label: '按中文句号切分' },
  { value: 'cut3', label: '按标点符号切分' },
  { value: 'cut4', label: '按四句一切' },
  { value: 'cut5', label: '按段落切分' },
  { value: 'cut50', label: '按50字一切' },
];
const howToCutOptions = [
  { value: '凑四句一切', label: '凑四句一切' },
  { value: '凑50字一切', label: '凑50字一切' },
  { value: '按中文句号。切', label: '按中文句号。切' },
  { value: '按英文句号.切', label: '按英文句号.切' },
  { value: '按标点符号切', label: '按标点符号切' },
];

// 模拟语言列表
const languageOptions = [
  { value: '中文', label: '中文' },
  { value: '英文', label: '英文' },
  { value: '日语', label: '日语' },
  { value: '中英混合', label: '中英混合' },
  { value: '日英混合', label: '日英混合' },
  { value: '多语种混合', label: '多语种混合' },
];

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
    
    const response = await fetch(`http://127.0.0.1:8000/api/audios/my?favorites_only=false&show_all=false`, {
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
      language: audio.format || '未知',
      duration: audio.duration || '未知时长',
      size: formatFileSize(audio.file_size),
      date: formatDate(audio.created_at),
      isFavorite: audio.is_favorite,
      description: audio.description || ''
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
// 模拟TTS API调用


// 模拟设置GPT模型




const TextToSpeech = () => {
  const [form] = Form.useForm();
  const audioRef = useRef(null);
  
  // 状态管理
  const [gptModels, setGptModels] = useState([]);
  const [sovitsModels, setSovitsModels] = useState([]);
  const [referenceAudios, setReferenceAudios] = useState([]);
  const [selectedGptModel, setSelectedGptModel] = useState(null);
  const [selectedSovitsModel, setSelectedSovitsModel] = useState(null);
  const [selectedReferenceAudio, setSelectedReferenceAudio] = useState(null);
  const [uploadedReferenceAudio, setUploadedReferenceAudio] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [generatedAudio, setGeneratedAudio] = useState(null);
  const [advancedMode, setAdvancedMode] = useState(false);
  
  // 添加模型搜索和分页状态
  const [gptSearchText, setGptSearchText] = useState('');
  const [sovitsSearchText, setSovitsSearchText] = useState('');
  const [gptCurrentPage, setGptCurrentPage] = useState(1);
  const [sovitsCurrentPage, setSovitsCurrentPage] = useState(1);
  // 加载模型和参考音频列表
    // 加载模型和参考音频列表
   // ... existing code ...
useEffect(() => {
  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [gptModelsData, sovitsModelsData, referenceAudiosData] = await Promise.all([
        fetchGptModels(),
        fetchSovitsModels(),
        fetchReferenceAudios()
      ]);
      setGptModels(gptModelsData);
      setSovitsModels(sovitsModelsData);
      setReferenceAudios(referenceAudiosData);

      // 默认选中第一个模型的 url
      if (gptModelsData.length > 0) {
        setSelectedGptModel(gptModelsData[0].url);
      }
      if (sovitsModelsData.length > 0) {
        setSelectedSovitsModel(sovitsModelsData[0].url);
      }
    } catch (error) {
      console.error('加载数据失败:', error);
      message.error('加载模型和参考音频列表失败');
    } finally {
      setIsLoading(false);
    }
  };
  fetchData();
}, []);
// ... existing code ...
  // 处理GPT模型选择
 // ... existing code ...
const handleGptModelChange = (url) => {
  setSelectedGptModel(url);
};
const handleSovitsModelChange = (url) => {
  setSelectedSovitsModel(url);
};
  
  // 处理参考音频选择
  const handleReferenceAudioChange = (value) => {
    setSelectedReferenceAudio(value);
    setUploadedReferenceAudio(null);
  };
  
  // 处理参考音频上传
  // ... existing code ...
const handleReferenceAudioUpload = async (info) => {
  if (info.file.status === 'uploading') {
    setIsLoading(true);
    return;
  }
  if (info.file.status === 'done') {
    try {
      const formData = new FormData();
      formData.append('file', info.file.originFileObj);
      const token = localStorage.getItem('token');
      const response = await fetch('http://127.0.0.1:8000/api/audios/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      if (!response.ok) {
        throw new Error('上传参考音频失败');
      }
      const result = await response.json();
      setUploadedReferenceAudio(result.file_url);
      setSelectedReferenceAudio(null);
      message.success('参考音频上传成功');
    } catch (error) {
      console.error('上传参考音频失败:', error);
      message.error('上传参考音频失败');
    } finally {
      setIsLoading(false);
    }
  }
};
// ... existing code ...
  
  // 处理表单提交（生成语音）
  const handleSubmit = async (values) => {
    if (!selectedGptModel) {
      message.warning('请选择GPT模型');
      return;
    }
    if (!selectedSovitsModel) {
      message.warning('请选择SoVITS模型');
      return;
    }
    if (!selectedReferenceAudio && !uploadedReferenceAudio) {
      message.warning('请选择或上传参考音频');
      return;
    }
    try {
      setIsLoading(true);
      const formData = new FormData();
      formData.append('text', values.text);
      formData.append('gpt_model_url', selectedGptModel);
      formData.append('sovits_model_url', selectedSovitsModel);
      formData.append('ref_wav_url', uploadedReferenceAudio || selectedReferenceAudio);
      formData.append('prompt_language', values.promptLanguage || '中文');
      formData.append('text_language', values.textLanguage || '中文');
      formData.append('how_to_cut', values.howToCut || '凑四句一切');
  
      const token = localStorage.getItem('token');
      const response = await fetch('http://127.0.0.1:8000/api/audios/tts/', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
  
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || '语音生成失败');
      }
  
      const blob = await response.blob();
      const audioUrl = URL.createObjectURL(blob);
  
      setGeneratedAudio({
        path: audioUrl,
        duration: '未知'
      });
      message.success('语音生成成功');
    } catch (error) {
      console.error('生成语音失败:', error);
      message.error(error.message || '生成语音失败');
    } finally {
      setIsLoading(false);
    }
  };
  
  // 处理音频播放
  const handlePlayAudio = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(e => {
          console.error('播放音频失败:', e);
          message.error('播放音频失败');
        });
      }
      setIsPlaying(!isPlaying);
    }
  };
  
  // 处理音频下载
  const handleDownloadAudio = () => {
    if (generatedAudio) {
      // 在实际应用中，这里应该是一个真实的下载链接
      const link = document.createElement('a');
      link.href = generatedAudio.path;
      link.download = `generated_speech_${Date.now()}.wav`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };
  
  // 渲染模型选择区域
  const renderModelSelection = () => {
    const pageSize = 4; // Each page shows 4 models
    
    // Filter and paginate GPT models
    const filteredGptModels = gptModels
      .filter(model => model.name.toLowerCase().includes(gptSearchText.toLowerCase()) || 
             model.description.toLowerCase().includes(gptSearchText.toLowerCase()));
    
    const paginatedGptModels = filteredGptModels
      .slice((gptCurrentPage - 1) * pageSize, gptCurrentPage * pageSize);
    
    // Filter and paginate SoVITS models
    const filteredSovitsModels = sovitsModels
      .filter(model => model.name.toLowerCase().includes(sovitsSearchText.toLowerCase()) || 
             model.description.toLowerCase().includes(sovitsSearchText.toLowerCase()));
    
    const paginatedSovitsModels = filteredSovitsModels
      .slice((sovitsCurrentPage - 1) * pageSize, sovitsCurrentPage * pageSize);
    
    return (
      <Card title="模型选择" bordered={false} className="model-selection-card">
        <Tabs defaultActiveKey="gpt" type="card">
          <TabPane tab={<span><FileTextOutlined /> GPT模型</span>} key="gpt">
            <Input.Search
              placeholder="搜索GPT模型"
              onChange={e => setGptSearchText(e.target.value)}
              style={{ marginBottom: 16 }}
              allowClear
            />
            
            <List
              grid={{ gutter: 16, column: 2 }}
              dataSource={paginatedGptModels}
              locale={{ emptyText: '没有找到匹配的模型' }}
              renderItem={model => (
                <List.Item>
                  <Card 
  hoverable
  className={`model-card ${selectedGptModel === model.url ? 'model-card-selected' : ''}`}
  onClick={() => handleGptModelChange(model.url)}
>
                    <div className="model-card-content">
                      <div className="model-icon">
                        <FileTextOutlined style={{ fontSize: '24px', color: '#1890ff' }} />
                      </div>
                      <div className="model-info">
                        <div className="model-name">{model.name.split('/').pop()}</div>
                        <div className="model-meta">
                          <Tag color="blue">{model.description}</Tag>
                          {model.size && <Tag color="orange">{model.size}</Tag>}
                          {model.date && <Tag color="cyan">{model.date}</Tag>}
                        </div>
                      </div>
                    </div>
                  </Card>
                </List.Item>
              )}
            />
            
            {filteredGptModels.length > pageSize && (
              <div style={{ textAlign: 'center', marginTop: 16 }}>
                <Pagination
                  current={gptCurrentPage}
                  onChange={setGptCurrentPage}
                  total={filteredGptModels.length}
                  pageSize={pageSize}
                  size="small"
                  showSizeChanger={false}
                />
              </div>
            )}
          </TabPane>
          
          <TabPane tab={<span><SoundOutlined /> SoVITS模型</span>} key="sovits">
            <Input.Search
              placeholder="搜索SoVITS模型"
              onChange={e => setSovitsSearchText(e.target.value)}
              style={{ marginBottom: 16 }}
              allowClear
            />
            
            <List
              grid={{ gutter: 16, column: 2 }}
              dataSource={paginatedSovitsModels}
              locale={{ emptyText: '没有找到匹配的模型' }}
              renderItem={model => (
                <List.Item>
                <Card 
  hoverable
  className={`model-card ${selectedSovitsModel === model.url ? 'model-card-selected' : ''}`}
  onClick={() => handleSovitsModelChange(model.url)}
>
                    <div className="model-card-content">
                      <div className="model-icon">
                        <SoundOutlined style={{ fontSize: '24px', color: '#52c41a' }} />
                      </div>
                      <div className="model-info">
                        <div className="model-name">{model.name.split('/').pop()}</div>
                        <div className="model-meta">
                          <Tag color="blue">{model.description}</Tag>
                          {model.size && <Tag color="orange">{model.size}</Tag>}
                          {model.date && <Tag color="cyan">{model.date}</Tag>}
                        </div>
                      </div>
                    </div>
                  </Card>
                </List.Item>
              )}
            />
            
            {filteredSovitsModels.length > pageSize && (
              <div style={{ textAlign: 'center', marginTop: 16 }}>
                <Pagination
                  current={sovitsCurrentPage}
                  onChange={setSovitsCurrentPage}
                  total={filteredSovitsModels.length}
                  pageSize={pageSize}
                  size="small"
                  showSizeChanger={false}
                />
              </div>
            )}
          </TabPane>
        </Tabs>
      </Card>
    );
  };
  
  // 渲染参考音频选择区域
  const renderReferenceAudioSelection = () => (
    <Card title="参考音频" bordered={false} className="reference-audio-card">
      <Tabs defaultActiveKey="1">
        <TabPane tab="选择样本库音频" key="1">
          <Form.Item
            name="referenceAudio"
            rules={[{ required: !uploadedReferenceAudio, message: '请选择参考音频' }]}
          >
           <Select
  placeholder="选择参考音频"
  onChange={handleReferenceAudioChange}
  disabled={isLoading || uploadedReferenceAudio}
  showSearch
  optionFilterProp="children"
>
              {referenceAudios.map(audio => (
                <Option key={audio.id} value={audio.path}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{audio.name}</span>
                    <span>
                      <Tag color="blue">{audio.language}</Tag>
                      <Tag color="green">{audio.size}</Tag>
                      {audio.isFavorite && <Tag color="red">收藏</Tag>}
                    </span>
                  </div>
                </Option>
              ))}
            </Select>
          </Form.Item>
          
          {selectedReferenceAudio && (
            <div style={{ marginTop: '10px', textAlign: 'center' }}>
              <audio
                controls
                src={selectedReferenceAudio}
                style={{ width: '100%' }}
              />
            </div>
          )}
        </TabPane>
        <TabPane tab="上传参考音频" key="2">
          <Form.Item
            name="uploadReferenceAudio"
            rules={[{ required: !selectedReferenceAudio, message: '请上传参考音频' }]}
          >
            <Upload
              name="referenceAudio"
              listType="picture"
              maxCount={1}
              accept="audio/*"
              customRequest={({ file, onSuccess }) => {
                setTimeout(() => {
                  onSuccess("ok", null);
                }, 0);
              }}
              onChange={handleReferenceAudioUpload}
              disabled={isLoading}
            >
              <Button icon={<UploadOutlined />} disabled={isLoading}>
                上传音频文件
              </Button>
              <Text type="secondary" style={{ marginLeft: '10px' }}>
                支持WAV、MP3等常见音频格式
              </Text>
            </Upload>
          </Form.Item>
          
          {uploadedReferenceAudio && (
            <div style={{ marginTop: '10px', textAlign: 'center' }}>
              <Text type="success">已上传: {uploadedReferenceAudio.split('/').pop()}</Text>
            </div>
          )}
        </TabPane>
      </Tabs>
    </Card>
  );
  
  // 渲染文本输入区域
  const renderTextInput = () => (
    <Card title="文本输入" bordered={false} className="text-input-card">
      <Form.Item
        name="text"
        rules={[{ required: true, message: '请输入要转换的文本' }]}
      >
        <TextArea
          rows={6}
          placeholder="请输入要转换为语音的文本内容"
          disabled={isLoading}
        />
      </Form.Item>
      
      <Row gutter={16}>
        <Col span={12}>
        <Form.Item
  name="textLanguage"
  label="文本语言"
  initialValue="中文"
  rules={[{ required: true, message: '请选择文本语言' }]}
>
  <Select disabled={isLoading}>
    {languageOptions.map(option => (
      <Option key={option.value} value={option.value}>
        {option.label}
      </Option>
    ))}
  </Select>
</Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item
            name="howToCut"
            label="文本切分方式"
            initialValue="凑四句一切"
            rules={[{ required: true, message: '请选择文本切分方式' }]}
          >
            <Select disabled={isLoading}>
              {howToCutOptions.map(option => (
                <Option key={option.value} value={option.value}>
                  {option.label}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Col>
      </Row>
      
      <Form.Item
        name="promptText"
        label="提示文本 (可选)"
      >
        <Input
          placeholder="为参考音频提供提示文本，帮助模型更好地理解音频内容"
          disabled={isLoading}
        />
      </Form.Item>
      
      <Form.Item
  name="promptLanguage"
  label="提示文本语言"
  initialValue="中文"
  rules={[{ required: true, message: '请选择提示文本语言' }]}
>
  <Select disabled={isLoading}>
    {languageOptions.map(option => (
      <Option key={option.value} value={option.value}>
        {option.label}
      </Option>
    ))}
  </Select>
</Form.Item>
    </Card>
  );
  
  // 渲染高级参数设置
  const renderAdvancedSettings = () => (
    <div style={{ marginTop: '16px' }}>
      <Divider>
        <a onClick={() => setAdvancedMode(!advancedMode)}>
          {advancedMode ? '收起高级参数' : '展开高级参数'}
          <SettingOutlined style={{ marginLeft: '5px' }} />
        </a>
      </Divider>
      
      {advancedMode && (
        <Card bordered={false} className="advanced-settings-card">
          <Row gutter={[16, 16]}>
            <Col span={8}>
              <Form.Item
                name="topK"
                label={
                  <span>
                    Top-K
                    <Tooltip title="控制采样时考虑的候选词数量">
                      <QuestionCircleOutlined style={{ marginLeft: '5px' }} />
                    </Tooltip>
                  </span>
                }
                initialValue={5}
              >
                <Slider
                  min={1}
                  max={20}
                  disabled={isLoading}
                  marks={{
                    1: '1',
                    5: '5',
                    10: '10',
                    20: '20'
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="topP"
                label={
                  <span>
                    Top-P
                    <Tooltip title="控制采样时累积概率的阈值">
                      <QuestionCircleOutlined style={{ marginLeft: '5px' }} />
                    </Tooltip>
                  </span>
                }
                initialValue={1}
              >
                <Slider
                  min={0.1}
                  max={1}
                  step={0.1}
                  disabled={isLoading}
                  marks={{
                    0.1: '0.1',
                    0.5: '0.5',
                    1: '1'
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="temperature"
                label={
                  <span>
                    温度系数
                    <Tooltip title="控制生成结果的随机性，值越高随机性越大">
                      <QuestionCircleOutlined style={{ marginLeft: '5px' }} />
                    </Tooltip>
                  </span>
                }
                initialValue={1}
              >
                <Slider
                  min={0.1}
                  max={2}
                  step={0.1}
                  disabled={isLoading}
                  marks={{
                    0.1: '0.1',
                    1: '1',
                    2: '2'
                  }}
                />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={[16, 16]}>
            <Col span={8}>
              <Form.Item
                name="batchSize"
                label={
                  <span>
                    批处理大小
                    <Tooltip title="每批处理的数据量，值越大处理速度越快但消耗更多内存">
                      <QuestionCircleOutlined style={{ marginLeft: '5px' }} />
                    </Tooltip>
                  </span>
                }
                initialValue={1}
              >
                <InputNumber
                  min={1}
                  max={16}
                  style={{ width: '100%' }}
                  disabled={isLoading}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="speedFactor"
                label={
                  <span>
                    语速调整
                    <Tooltip title="控制生成语音的速度，值越大语速越快">
                      <QuestionCircleOutlined style={{ marginLeft: '5px' }} />
                    </Tooltip>
                  </span>
                }
                initialValue={1}
              >
                <Slider
                  min={0.5}
                  max={2}
                  step={0.1}
                  disabled={isLoading}
                  marks={{
                    0.5: '0.5',
                    1: '1',
                    2: '2'
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="repetitionPenalty"
                label={
                  <span>
                    重复惩罚
                    <Tooltip title="控制生成内容的重复度，值越高重复度越低">
                      <QuestionCircleOutlined style={{ marginLeft: '5px' }} />
                    </Tooltip>
                  </span>
                }
                initialValue={1.35}
              >
                <Slider
                  min={1}
                  max={2}
                  step={0.05}
                  disabled={isLoading}
                  marks={{
                    1: '1',
                    1.35: '1.35',
                    2: '2'
                  }}
                />
              </Form.Item>
            </Col>
          </Row>
        </Card>
      )}
    </div>
  );
  
  // 渲染生成结果
  const renderGeneratedResult = () => {
    if (!generatedAudio) return null;
    
    return (
      <Card 
        title="生成结果" 
        bordered={false} 
        className="result-card"
        style={{ marginTop: '16px' }}
      >
        <div style={{ textAlign: 'center' }}>
          <audio
            ref={audioRef}
            src={generatedAudio.path}
            onEnded={() => setIsPlaying(false)}
            style={{ display: 'none' }}
          />
          
          <Space size="large">
            <Button
              type="primary"
              shape="circle"
              icon={isPlaying ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              size="large"
              onClick={handlePlayAudio}
            />
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              onClick={handleDownloadAudio}
            >
              下载音频
            </Button>
          </Space>
          
          <div style={{ marginTop: '16px' }}>
            <Text>音频时长: {generatedAudio.duration}</Text>
          </div>
          
          <div style={{ marginTop: '16px' }}>
            <Text type="secondary">文件路径: {generatedAudio.path}</Text>
          </div>
        </div>
      </Card>
    );
  };
  
  return (
    <div className="text-to-speech-container" style={{ padding: '20px' }}>
      <Title level={2}>个性化语音讲解</Title>
      <Paragraph>
        使用GPT-SoVITS模型将文本转换为自然流畅的语音。您可以选择不同的模型和参考音频，调整参数以获得最佳效果。
      </Paragraph>
      
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{
          topK: 5,
          topP: 1,
          temperature: 1,
          batchSize: 1,
          speedFactor: 1,
          repetitionPenalty: 1.35,
          textSplitMethod: 'cut5',
          textLanguage: '中文',        // 这里改为中文
          promptLanguage: '中文'       // 这里改为中文
        }}
      >
        <Row gutter={[16, 16]}>
          <Col span={24}>
            {renderModelSelection()}
          </Col>
        </Row>
        
        <Row gutter={[16, 16]} style={{ marginTop: '16px' }}>
          <Col span={24}>
            {renderReferenceAudioSelection()}
          </Col>
        </Row>
        
        <Row gutter={[16, 16]} style={{ marginTop: '16px' }}>
          <Col span={24}>
            {renderTextInput()}
          </Col>
        </Row>
        
        {renderAdvancedSettings()}
        
        <Row style={{ marginTop: '20px' }}>
          <Col span={24} style={{ textAlign: 'center' }}>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SoundOutlined />}
              loading={isLoading}
              disabled={isLoading}
              size="large"
              style={{ width: '180px', height: '45px', fontSize: '16px' }}
            >
              生成语音
            </Button>
          </Col>
        </Row>
      </Form>
      
      {/* 生成结果显示 */}
      {renderGeneratedResult()}
      
      <style jsx>{`
        .text-to-speech-container {
          background-color: #f5f7fa;
          border-radius: 8px;
        }
        
        .model-selection-card,
        .reference-audio-card,
        .text-input-card,
        .advanced-settings-card,
        .result-card {
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.09);
          border-radius: 8px;
          margin-bottom: 16px;
          height: 100%;
        }
        
        /* 模型卡片样式 */
        .model-card {
          height: 100px;
          transition: all 0.3s;
          cursor: pointer;
          border: 1px solid #e8e8e8;
        }
        
        .model-card:hover {
          border-color: #1890ff;
          box-shadow: 0 4px 12px rgba(24, 144, 255, 0.15);
        }
        
        .model-card-selected {
          border-color: #1890ff;
          background-color: #e6f7ff;
          box-shadow: 0 4px 12px rgba(24, 144, 255, 0.15);
        }
        
        .model-card-content {
          display: flex;
          height: 100%;
          align-items: center;
          padding: 8px;
        }
        
        .model-icon {
          flex: 0 0 40px;
          display: flex;
          justify-content: center;
          align-items: center;
          margin-right: 12px;
        }
        
        .model-info {
          flex: 1;
          overflow: hidden;
        }
        
        .model-name {
          font-weight: 500;
          font-size: 14px;
          color: #262626;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          margin-bottom: 8px;
        }
        
        .model-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
        }
        
        /* 优化文本选择样式 */
        ::selection {
          background-color: #1890ff;
          color: white;
        }
        
        /* 针对不同浏览器的文本选择样式 */
        ::-moz-selection {
          background-color: #1890ff;
          color: white;
        }
        
        /* 优化输入框选择样式 */
        textarea::selection,
        input::selection {
          background-color: #1890ff;
          color: white;
        }
        
        /* 确保卡片内部元素选择时不会影响布局 */
        .ant-card-body *::selection {
          background-color: #1890ff;
          color: white;
        }
        
        /* 修复选择时可能出现的边框问题 */
        .ant-select-selection-item::selection,
        .ant-select-selection-search::selection {
          background-color: transparent;
        }
      `}</style>
    </div>
  );
};

export default TextToSpeech;