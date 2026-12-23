import React, { useState, useEffect } from 'react';

import { DownloadOutlined, DeleteOutlined, EditOutlined, UploadOutlined, InfoCircleOutlined, SwapOutlined, FileTextOutlined, RobotOutlined, AudioOutlined, HistoryOutlined ,Clock, ClockCircleOutlined} from '@ant-design/icons';
import { Layout } from 'antd';
import './ModelManager.css';import { Tabs, List, Card, Button, Space, Typography, Tag, Modal, Form, Input, message, Upload, Pagination, Spin, Tooltip, Dropdown, Menu, Statistic, Table, Radio } from 'antd';
const { Content } = Layout;
const { Title, Text, Paragraph } = Typography;
const { TabPane } = Tabs;
const { confirm } = Modal;
// 模拟API请求函数

// 真实API请求函数
const api = {
  // 获取SoVITS模型列表
  // 获取SoVITS模型列表
getSoVITSModels: async (page = 1, pageSize = 8) => {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      throw new Error('未登录');
    }
    
    const response = await fetch(`http://127.0.0.1:8000/api/models/sovits?page=${page}&page_size=${pageSize}&show_all=false`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!response.ok) {
      throw new Error('获取SoVITS模型列表失败');
    }
    
    const data = await response.json();
    console.log('API返回的SoVITS模型数据:', data); // 添加日志查看返回数据
    
    return {
      models: data.models || data.items || [], // 兼容两种可能的字段名
      total: data.total || 0,
      page: data.page || page,
      pageSize: data.page_size || data.pageSize || pageSize
    };
  } catch (error) {
    console.error('获取SoVITS模型列表失败:', error);
    throw error;
  }
},
  // 获取GPT模型列表
getGPTModels: async (page = 1, pageSize = 8) => {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      throw new Error('未登录');
    }
    
    const response = await fetch(`http://127.0.0.1:8000/api/models/gpt?page=${page}&page_size=${pageSize}&show_all=false`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!response.ok) {
      throw new Error('获取GPT模型列表失败');
    }
    
    const data = await response.json();
    console.log('API返回的GPT模型数据:', data); // 添加日志查看返回数据
    
    return {
      models: data.models || data.items || [], // 兼容两种可能的字段名
      total: data.total || 0,
      page: data.page || page,
      pageSize: data.page_size || data.pageSize || pageSize
    };
  } catch (error) {
    console.error('获取GPT模型列表失败:', error);
    throw error;
  }
},
  
  // 删除模型
  deleteModel: async (modelId) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const response = await fetch(`http://127.0.0.1:8000/api/models/${modelId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('删除模型失败');
      }
      
      return await response.json();
    } catch (error) {
      console.error('删除模型失败:', error);
      throw error;
    }
  },
  
  // 更新模型信息
  updateModelInfo: async (modelId, data) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const response = await fetch(`http://127.0.0.1:8000/api/models/${modelId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
      
      if (!response.ok) {
        throw new Error('更新模型信息失败');
      }
      
      return await response.json();
    } catch (error) {
      console.error('更新模型信息失败:', error);
      throw error;
    }
  },
  
  // 上传模型
  uploadModel: async (file, modelType, data) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const formData = new FormData();
      formData.append('file', file);
      formData.append('model_type', modelType);
      formData.append('name', data.name);
      if (data.description) {
        formData.append('description', data.description);
      }
      
      const response = await fetch('http://127.0.0.1:8000/api/models/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      if (!response.ok) {
        throw new Error('上传模型失败');
      }
      
      return await response.json();
    } catch (error) {
      console.error('上传模型失败:', error);
      throw error;
    }
  },
  // 获取历史记录
getModelHistory: async (page = 1, pageSize = 10, type = 'all') => {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      throw new Error('未登录');
    }
    
    const response = await fetch(`http://127.0.0.1:8000/api/models/history/list?page=${page}&page_size=${pageSize}&type=${type}&show_all=false`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!response.ok) {
      throw new Error('获取历史记录失败');
    }
    
    const data = await response.json();
    console.log('API返回的历史记录数据:', data); // 添加日志查看返回数据
    
    return {
      history: data.histories || data.items || [], // 兼容多种可能的字段名
      total: data.total || 0,
      page: data.page || page,
      pageSize: data.page_size || data.pageSize || pageSize
    };
  } catch (error) {
    console.error('获取历史记录失败:', error);
    throw error;
  }
},
  
  // 恢复已删除的模型
  restoreModel: async (modelId) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const response = await fetch(`http://127.0.0.1:8000/api/models/${modelId}/restore`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('恢复模型失败');
      }
      
      return await response.json();
    } catch (error) {
      console.error('恢复模型失败:', error);
      throw error;
    }
  },
  
  // 下载模型
  downloadModel: async (modelId) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      // 返回下载URL，由前端触发下载
      return `http://127.0.0.1:8000/api/models/download/${modelId}?token=${token}`;
    } catch (error) {
      console.error('获取模型下载链接失败:', error);
      throw error;
    }
  }
};

// 格式化文件大小
const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// 格式化日期
const formatDate = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
};

// 模型管理组件
const ModelManager = () => {
  const [showHistorySection, setShowHistorySection] = useState(false);
  const [isHistoryModalVisible, setIsHistoryModalVisible] = useState(false);
  const [historyType, setHistoryType] = useState('all'); // 'all', 'sovits', 'gpt'
  const [historyData, setHistoryData] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const historyPageSize = 10;
  const [activeTab, setActiveTab] = useState('sovits');
  const [sovitsData, setSovitsData] = useState({ models: [], total: 0, loading: true });
  const [gptData, setGptData] = useState({ models: [], total: 0, loading: true });
  const [sovitsPage, setSovitsPage] = useState(1);
  const [gptPage, setGptPage] = useState(1);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [isUploadModalVisible, setIsUploadModalVisible] = useState(false);
  const [currentModel, setCurrentModel] = useState(null);
  const [uploadModelType, setUploadModelType] = useState('sovits');
  const [uploadLoading, setUploadLoading] = useState(false);
  const [editForm] = Form.useForm();
  const [uploadForm] = Form.useForm();
  const pageSize = 8;
    // 加载历史数据
    const loadHistoryData = async (page = historyPage, type = historyType) => {
      setHistoryLoading(true);
      try {
        const response = await api.getModelHistory(page, historyPageSize, type);
        setHistoryData(response.history);
        setHistoryTotal(response.total);
      } catch (error) {
        console.error('加载历史记录失败:', error);
        message.error('加载历史记录失败，请稍后再试');
      } finally {
        setHistoryLoading(false);
      }
    };
  const handleHistoryTypeChange = (type) => {
    setHistoryType(type);
    setHistoryPage(1);
    loadHistoryData(1, type);
  };
  
  // 处理历史记录分页变化
  const handleHistoryPageChange = (page) => {
    setHistoryPage(page);
    loadHistoryData(page, historyType);
  };
  // 恢复已删除的模型
const handleRestoreModel = async (record) => {
  try {
    // 使用modelId字段恢复模型，而不是记录的id
    await api.restoreModel(record.modelId);
    message.success(`已恢复模型: ${record.modelName}`);
    loadHistoryData();
    // 如果当前正在查看相应类型的模型列表，也需要刷新
    if ((record.type === 'sovits' && activeTab === 'sovits') || 
        (record.type === 'gpt' && activeTab === 'gpt')) {
      if (record.type === 'sovits') {
        loadSoVITSModels();
      } else {
        loadGPTModels();
      }
    }
  } catch (error) {
    console.error('恢复模型失败:', error);
    message.error('恢复模型失败，请稍后再试');
  }
};
   // 下载历史模型
const handleDownloadHistoryModel = async (record) => {
  try {
    // 使用modelId字段下载模型，而不是记录的id
    const downloadUrl = await api.downloadModel(record.modelId);
    message.success(`开始下载历史模型: ${record.modelName}`);
    window.open(downloadUrl, '_blank');
  } catch (error) {
    console.error('下载历史模型失败:', error);
    message.error('下载历史模型失败，请稍后再试');
  }
};
  // 初始加载
  useEffect(() => {
    loadSoVITSModels();
    loadGPTModels();
    loadHistoryData(); // 加载历史记录
  }, []);

    // 加载SoVITS模型数据
    const loadSoVITSModels = async (page = sovitsPage) => {
      setSovitsData(prev => ({ ...prev, loading: true }));
      try {
        const response = await api.getSoVITSModels(page, pageSize);
        setSovitsData({
          models: response.models,
          total: response.total,
          loading: false
        });
      } catch (error) {
        console.error('加载SoVITS模型失败:', error);
        message.error('加载SoVITS模型失败，请稍后再试');
        setSovitsData(prev => ({ ...prev, loading: false }));
      }
    };
  // 加载GPT模型数据
  const loadGPTModels = async (page = gptPage) => {
    setGptData(prev => ({ ...prev, loading: true }));
    try {
      const response = await api.getGPTModels(page, pageSize);
      setGptData({
        models: response.models,
        total: response.total,
        loading: false
      });
    } catch (error) {
      console.error('加载GPT模型失败:', error);
      message.error('加载GPT模型失败，请稍后再试');
      setGptData(prev => ({ ...prev, loading: false }));
    }
  };
  // 初始加载
  useEffect(() => {
    loadSoVITSModels();
    loadGPTModels();
  }, []);

  // 处理标签页切换
  const handleTabChange = (key) => {
    setActiveTab(key);
  };

  // 处理SoVITS分页变化
  const handleSoVITSPageChange = (page) => {
    setSovitsPage(page);
    loadSoVITSModels(page);
  };

  // 处理GPT分页变化
  const handleGPTPageChange = (page) => {
    setGptPage(page);
    loadGPTModels(page);
  };

   // 处理模型下载
   const handleDownload = async (model) => {
    try {
      const downloadUrl = await api.downloadModel(model.id);
      message.success(`开始下载模型: ${model.name}`);
      window.open(downloadUrl, '_blank');
    } catch (error) {
      console.error('下载模型失败:', error);
      message.error('下载模型失败，请稍后再试');
    }
  };
// 处理模型删除
const handleDelete = (model, modelType) => {
  confirm({
    title: '确认删除',
    content: `确定要删除模型 "${model.name}" 吗？`,
    okText: '确认',
    okType: 'danger',
    cancelText: '取消',
    onOk: async () => {
      try {
        await api.deleteModel(model.id);
        message.success('模型删除成功');
        
        // 删除后重新加载数据
        if (modelType === 'sovits') {
          // 如果当前页没有数据了，回到上一页
          const newPage = sovitsPage > 1 && sovitsData.models.length === 1 ? sovitsPage - 1 : sovitsPage;
          setSovitsPage(newPage);
          loadSoVITSModels(newPage);
        } else {
          // 如果当前页没有数据了，回到上一页
          const newPage = gptPage > 1 && gptData.models.length === 1 ? gptPage - 1 : gptPage;
          setGptPage(newPage);
          loadGPTModels(newPage);
        }
      } catch (error) {
        console.error('删除模型失败:', error);
        message.error('删除模型失败，请稍后再试');
      }
    }
  });
};
  // 打开编辑模态框
  const showEditModal = (model, modelType) => {
    setCurrentModel({ ...model, type: modelType });
    editForm.setFieldsValue({
      name: model.name,
      description: model.description
    });
    setIsEditModalVisible(true);
  };
// 处理编辑表单提交
const handleEditSubmit = async () => {
  try {
    const values = await editForm.validateFields();
    await api.updateModelInfo(currentModel.id, values);
    message.success('模型信息更新成功');
    setIsEditModalVisible(false);
    if (currentModel.type === 'sovits') {
      loadSoVITSModels();
    } else {
      loadGPTModels();
    }
  } catch (error) {
    console.error('更新模型信息失败:', error);
    if (error.errorFields) {
      // 表单验证错误
      return;
    }
    message.error('更新模型信息失败，请稍后再试');
  }
};

  // 打开上传模态框
  const showUploadModal = (modelType) => {
    setUploadModelType(modelType);
    uploadForm.resetFields();
    setIsUploadModalVisible(true);
  };
// 处理上传
const handleUpload = async ({ file, onSuccess, onError }) => {
  try {
    setUploadLoading(true);
    const values = await uploadForm.validateFields();
    const response = await api.uploadModel(file, uploadModelType, values);
    onSuccess(response);
    message.success('模型上传成功');
    setIsUploadModalVisible(false);
    if (uploadModelType === 'sovits') {
      loadSoVITSModels();
    } else {
      loadGPTModels();
    }
  } catch (error) {
    console.error('上传模型失败:', error);
    onError(error);
    if (!error.errorFields) {
      message.error('上传模型失败，请稍后再试');
    }
  } finally {
    setUploadLoading(false);
  }
};
  // 渲染模型卡片
  const renderModelCard = (model, modelType) => {
    const isGpt = modelType === 'gpt';
    const cardColor = isGpt ? '#f6ffed' : '#e6f7ff';
    const iconColor = isGpt ? '#52c41a' : '#1890ff';
    const icon = isGpt ? <RobotOutlined /> : <AudioOutlined />;
    
    return (
      <Card 
      hoverable
      style={{ 
        height: '100%',
        borderRadius: '8px',
        overflow: 'hidden',
        background: `linear-gradient(to bottom, ${cardColor}, white)`,
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        transition: 'all 0.3s ease'
      }}
      className="model-card"
      actions={[
        <Tooltip title="下载模型">
          <DownloadOutlined key="download" onClick={() => handleDownload(model)} />
        </Tooltip>,
        <Tooltip title="编辑信息">
          <EditOutlined key="edit" onClick={() => showEditModal(model, modelType)} />
        </Tooltip>,
        <Tooltip title="删除模型">
          <DeleteOutlined key="delete" onClick={() => handleDelete(model, modelType)} />
        </Tooltip>,
      ]}
    >
    {/* 卡片内容保持不变 */}
    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
      <div style={{ 
        fontSize: '36px', 
        color: iconColor, 
        marginRight: '16px',
        padding: '12px',
        background: 'rgba(255,255,255,0.8)',
        borderRadius: '50%',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        width: '64px',
        height: '64px'
      }}>
        {icon}
      </div>
      <div style={{ flex: 1 }}>
        <Card.Meta
          title={
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text strong ellipsis style={{ maxWidth: '180px' }} title={model.name}>
                {model.name}
              </Text>
              <Tag color={isGpt ? 'green' : 'blue'}>
                {model.format.toUpperCase()}
              </Tag>
            </div>
          }
          description={
            <Tooltip title={model.description}>
              <Paragraph ellipsis={{ rows: 2 }} style={{ marginBottom: '8px', height: '40px' }}>
                {model.description}
              </Paragraph>
            </Tooltip>
          }
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#888' }}>
          <span>{formatFileSize(model.size)}</span>
          <span>{formatDate(model.updatedAt)}</span>
        </div>
      </div>
    </div>
  </Card>
    );
  };
  // // 渲染模型卡片
  // const renderModelCard = (model, modelType) => {
  //   const isGpt = modelType === 'gpt';
  //   const cardColor = isGpt ? '#f6ffed' : '#e6f7ff';
  //   const iconColor = isGpt ? '#52c41a' : '#1890ff';
  //   const icon = isGpt ? <RobotOutlined /> : <AudioOutlined />;
    
  //   return (
  //     <Card 
  //       hoverable
  //       style={{ 
  //         height: '100%',
  //         borderRadius: '8px',
  //         overflow: 'hidden',
  //         background: `linear-gradient(to bottom, ${cardColor}, white)`
  //       }}
  //       actions={[
  //         <Tooltip title="下载模型">
  //           <DownloadOutlined key="download" onClick={() => handleDownload(model)} />
  //         </Tooltip>,
  //         <Tooltip title="编辑信息">
  //           <EditOutlined key="edit" onClick={() => showEditModal(model, modelType)} />
  //         </Tooltip>,
  //         <Tooltip title="删除模型">
  //           <DeleteOutlined key="delete" onClick={() => handleDelete(model, modelType)} />
  //         </Tooltip>,
  //       ]}
  //     >
  //       <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: '16px' }}>
  //         <div style={{ 
  //           fontSize: '36px', 
  //           color: iconColor, 
  //           marginRight: '16px',
  //           padding: '12px',
  //           background: 'rgba(255,255,255,0.8)',
  //           borderRadius: '50%',
  //           boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
  //         }}>
  //           {icon}
  //         </div>
  //         <div style={{ flex: 1 }}>
  //           <Card.Meta
  //             title={
  //               <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
  //                 <Text ellipsis style={{ maxWidth: '180px' }} title={model.name}>
  //                   {model.name}
  //                 </Text>
  //                 <Tag color={isGpt ? 'green' : 'blue'}>
  //                   {model.format.toUpperCase()}
  //                 </Tag>
  //               </div>
  //             }
  //             description={
  //               <Tooltip title={model.description}>
  //                 <Paragraph ellipsis={{ rows: 2 }} style={{ marginBottom: '8px' }}>
  //                   {model.description}
  //                 </Paragraph>
  //               </Tooltip>
  //             }
  //           />
  //           <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#888' }}>
  //             <span>{formatFileSize(model.size)}</span>
  //             <span>{formatDate(model.updatedAt)}</span>
  //           </div>
  //         </div>
  //       </div>
  //     </Card>
  //   );
  // };

  return (
    <div className="model-manager-container" style={{ padding: '20px 0' }}>
      <Layout>
        <Content>
        <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <Title level={2}>模型管理中心</Title>
              <Text type="secondary">管理您的SoVITS语音模型和GPT语言模型</Text>
            </div>
            <div>
              <Space size="middle">
                <Card className="stat-card">
                  <Statistic 
                    title="SoVITS模型" 
                    value={sovitsData.total} 
                    prefix={<AudioOutlined />} 
                    loading={sovitsData.loading}
                    valueStyle={{ color: '#1890ff' }}
                  />
                </Card>
                <Card className="stat-card">
                  <Statistic 
                    title="GPT模型" 
                    value={gptData.total} 
                    prefix={<RobotOutlined />} 
                    loading={gptData.loading}
                    valueStyle={{ color: '#52c41a' }}
                  />
                </Card>
                <Button 
                  type="primary" 
                  icon={<ClockCircleOutlined />} 
                  onClick={() => {
                    setShowHistorySection(!showHistorySection);
                    if (!showHistorySection) {
                      loadHistoryData();
                    }
                  }}
                >
                  {showHistorySection ? '隐藏历史记录' : '查看历史记录'}
                </Button>
              </Space>
            </div>
          </div>
          {/* 历史记录区域 */}
          {showHistorySection && (
          <Card 
            title={
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <ClockCircleOutlined style={{ marginRight: '8px' }} />
                <span>训练历史记录</span>
              </div>
            }
            extra={
              <Radio.Group 
                value={historyType} 
                onChange={(e) => handleHistoryTypeChange(e.target.value)}
                buttonStyle="solid"
              >
                <Radio.Button value="all">全部</Radio.Button>
                <Radio.Button value="sovits">SoVITS</Radio.Button>
                <Radio.Button value="gpt">GPT</Radio.Button>
              </Radio.Group>
            }
            style={{ marginBottom: '24px' }}
          >
            {historyLoading ? (
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <Spin size="large" tip="加载中..." />
              </div>
            ) : (
              <>
                <Table
                  dataSource={historyData}
                  rowKey="id"
                  pagination={{
                    current: historyPage,
                    pageSize: historyPageSize,
                    total: historyTotal,
                    onChange: handleHistoryPageChange,
                    showSizeChanger: false
                  }}
                  columns={[
                    {
                      title: '模型名称',
                      dataIndex: 'modelName',
                      key: 'modelName',
                      render: (text, record) => (
                        <span style={{ 
                          textDecoration: record.isDeleted ? 'line-through' : 'none',
                          color: record.isDeleted ? '#999' : 'inherit'
                        }}>
                          {text}
                        </span>
                      )
                    },
                   
                    {
                      title: '类型',
                      dataIndex: 'type',
                      key: 'type',
                      render: (text) => (
                        <Tag color={text === 'sovits' ? 'blue' : 'green'}>
                          {text === 'sovits' ? 'SoVITS' : 'GPT'}
                        </Tag>
                      )
                    },
                    {
                      title: '操作',
                      dataIndex: 'action',
                      key: 'action',
                      render: (text, record) => (
                        <Tag color={
                          record.action === 'create' ? 'green' : 
                          record.action === 'update' ? 'blue' : 
                          record.action === 'restore' ? 'purple' : 'red'
                        }>
                          {record.action === 'create' ? '创建' : 
                           record.action === 'update' ? '更新' : 
                           record.action === 'restore' ? '恢复' : '删除'}
                        </Tag>
                      )
                    },
                    {
                      title: '状态',
                      dataIndex: 'status',
                      key: 'status',
                      render: (text) => (
                        <Tag color={
                          text === 'completed' ? 'green' : 
                          text === 'processing' ? 'blue' : 
                          text === 'pending' ? 'orange' : 'red'
                        }>
                          {text === 'completed' ? '已完成' : 
                           text === 'processing' ? '处理中' : 
                           text === 'pending' ? '等待中' : '失败'}
                        </Tag>
                      )
                    },
                    {
                      title: '大小',
                      dataIndex: 'fileSize',
                      key: 'fileSize',
                      render: (text) => formatFileSize(text)
                    },
                    {
                      title: '格式',
                      dataIndex: 'format',
                      key: 'format',
                      render: (text) => text.toUpperCase()
                    },
                    {
                      title: '时间',
                      dataIndex: 'timestamp',
                      key: 'timestamp',
                      render: (text) => formatDate(text)
                    },
                    {
                      title: '操作',
                      key: 'operation',
                      render: (_, record) => (
                        <Space size="small">
                          <Button 
                            type="link" 
                            size="small" 
                            icon={<DownloadOutlined />}
                            onClick={() => handleDownloadHistoryModel(record)}
                          >
                            下载
                          </Button>
                          {record.isDeleted && (
                            <Button 
                              type="link" 
                              size="small" 
                              icon={<SwapOutlined />}
                              onClick={() => handleRestoreModel(record)}
                            >
                              恢复
                            </Button>
                          )}
                        </Space>
                      )
                    }
                  ]}
                  expandable={{
                    expandedRowRender: (record) => (
                      <p style={{ margin: 0 }}>
                        <strong>描述:</strong> {record.description}<br />
                        <strong>操作人:</strong> {record.operator}
                      </p>
                    )
                  }}
                />
                <div style={{ marginTop: '16px', color: '#888', fontSize: '12px' }}>
                  注: 历史记录保留最近一个月的数据，被删除的模型可以通过"恢复"操作找回。
                </div>
              </>
            )}
          </Card>
          )}
          <Tabs 
            activeKey={activeTab} 
            onChange={handleTabChange}
            tabBarExtraContent={
              <Button 
                type="primary" 
                icon={<UploadOutlined />}
                onClick={() => showUploadModal(activeTab)}
              >
                上传{activeTab === 'sovits' ? 'SoVITS' : 'GPT'}模型
              </Button>
            }
          >
            <TabPane 
              tab={
                <span>
                  <AudioOutlined /> SoVITS语音模型
                </span>
              } 
              key="sovits"
            >
              <div style={{ minHeight: '500px' }}>
                {sovitsData.loading ? (
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
                    <Spin size="large" tip="加载中..." />
                  </div>
                ) : (
                  <>
                    <List
                      grid={{
                        gutter: 16,
                        xs: 1,
                        sm: 2,
                        md: 2,
                        lg: 3,
                        xl: 4,
                        xxl: 4,
                      }}
                      dataSource={sovitsData.models}
                      renderItem={(item) => (
                        <List.Item>
                          {renderModelCard(item, 'sovits')}
                        </List.Item>
                      )}
                    />
                    <div style={{ textAlign: 'center', marginTop: '24px' }}>
                      <Pagination
                        current={sovitsPage}
                        pageSize={pageSize}
                        total={sovitsData.total}
                        onChange={handleSoVITSPageChange}
                        showSizeChanger={false}
                      />
                    </div>
                  </>
                )}
              </div>
            </TabPane>
            
            <TabPane 
              tab={
                <span>
                  <RobotOutlined /> GPT语言模型
                </span>
              } 
              key="gpt"
            >
              <div style={{ minHeight: '500px' }}>
                {gptData.loading ? (
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
                    <Spin size="large" tip="加载中..." />
                  </div>
                ) : (
                  <>
                    <List
                      grid={{
                        gutter: 16,
                        xs: 1,
                        sm: 2,
                        md: 2,
                        lg: 3,
                        xl: 4,
                        xxl: 4,
                      }}
                      dataSource={gptData.models}
                      renderItem={(item) => (
                        <List.Item>
                          {renderModelCard(item, 'gpt')}
                        </List.Item>
                      )}
                    />
                    <div style={{ textAlign: 'center', marginTop: '24px' }}>
                      <Pagination
                        current={gptPage}
                        pageSize={pageSize}
                        total={gptData.total}
                        onChange={handleGPTPageChange}
                        showSizeChanger={false}
                      />
                    </div>
                  </>
                )}
              </div>
            </TabPane>
          </Tabs>
        </Content>
      </Layout>
            {/* 编辑模型信息模态框 */}
            <Modal
        title="编辑模型信息"
        open={isEditModalVisible}
        onCancel={() => setIsEditModalVisible(false)}
        onOk={handleEditSubmit}
        confirmLoading={false}
      >
        <Form
          form={editForm}
          layout="vertical"
        >
          <Form.Item
            name="name"
            label="模型名称"
            rules={[{ required: true, message: '请输入模型名称' }]}
          >
            <Input placeholder="请输入模型名称" />
          </Form.Item>
          <Form.Item
            name="description"
            label="模型描述"
            rules={[{ required: true, message: '请输入模型描述' }]}
          >
            <Input.TextArea rows={4} placeholder="请输入模型描述" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 上传模型模态框 */}
      <Modal
        title={`上传${uploadModelType === 'sovits' ? 'SoVITS' : 'GPT'}模型`}
        open={isUploadModalVisible}
        onCancel={() => setIsUploadModalVisible(false)}
        footer={null}
      >
        <Form
          form={uploadForm}
          layout="vertical"
        >
          <Form.Item
            name="name"
            label="模型名称"
            rules={[{ required: true, message: '请输入模型名称' }]}
          >
            <Input placeholder="请输入模型名称" />
          </Form.Item>
          <Form.Item
            name="description"
            label="模型描述"
            rules={[{ required: true, message: '请输入模型描述' }]}
          >
            <Input.TextArea rows={4} placeholder="请输入模型描述" />
          </Form.Item>
          <Form.Item
            name="file"
            label="模型文件"
            rules={[{ required: true, message: '请选择模型文件' }]}
          >
            <Upload
              customRequest={handleUpload}
              maxCount={1}
              showUploadList={{ showRemoveIcon: true }}
              beforeUpload={(file) => {
                const maxSize = 1024 * 1024 * 500; // 500MB
                if (file.size > maxSize) {
                  message.error('文件大小不能超过500MB');
                  return Upload.LIST_IGNORE;
                }
                return true;
              }}
            >
              <Button icon={<UploadOutlined />} loading={uploadLoading}>
                选择文件
              </Button>
            </Upload>
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={uploadLoading} onClick={() => uploadForm.submit()}>
              上传模型
            </Button>
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        title={`${historyType === 'model' ? '模型' : '音频'}历史记录`}
        open={isHistoryModalVisible}
        onCancel={() => setIsHistoryModalVisible(false)}
        footer={null}
        width={800}
      >
        {historyLoading ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Spin size="large" tip="加载中..." />
          </div>
        ) : (
          <List
            itemLayout="vertical"
            dataSource={historyData}
            renderItem={item => (
              <List.Item
                key={item.id}
                extra={
                  historyType === 'model' ? (
                    <Tag color={
                      item.changeType === 'create' ? 'green' : 
                      item.changeType === 'update' ? 'blue' : 'red'
                    }>
                      {item.changeType === 'create' ? '创建' : 
                      item.changeType === 'update' ? '更新' : '删除'}
                    </Tag>
                  ) : (
                    <Tag color={
                      item.status === 'completed' ? 'green' : 
                      item.status === 'processing' ? 'blue' : 
                      item.status === 'pending' ? 'orange' : 'red'
                    }>
                      {item.status === 'completed' ? '已完成' : 
                      item.status === 'processing' ? '处理中' : 
                      item.status === 'pending' ? '等待中' : '失败'}
                    </Tag>
                  )
                }
              >
                <List.Item.Meta
                  title={
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>
                        {historyType === 'model' ? 
                          `版本: ${item.version}` : 
                          `处理类型: ${
                            item.processType === 'recording' ? '录制' : 
                            item.processType === 'conversion' ? '转换' : 
                            item.processType === 'editing' ? '编辑' : '增强'
                          }`
                        }
                      </span>
                      <span style={{ color: '#888', fontSize: '12px' }}>
                        {historyType === 'model' ? 
                          formatDate(item.changedAt) : 
                          `${formatDate(item.startedAt)} - ${formatDate(item.completedAt)}`
                        }
                      </span>
                    </div>
                  }
                  description={
                    <div>
                      {historyType === 'model' ? (
                        <>
                          <p>{item.description}</p>
                          <p>文件大小: {formatFileSize(item.fileSize)}</p>
                          <p>操作人: {item.changedBy}</p>
                        </>
                      ) : (
                        <>
                          <p>使用模型: {item.modelUsed}</p>
                          <p>参数设置: {JSON.stringify(item.parameters)}</p>
                          <p>结果文件: {item.resultPath}</p>
                        </>
                      )}
                    </div>
                  }
                />
                {historyType === 'audio' && (
                  <div style={{ marginTop: '10px' }}>
                    <Button 
                      type="primary" 
                      size="small" 
                      icon={<DownloadOutlined />}
                      onClick={() => message.success('开始下载音频文件')}
                    >
                      下载结果文件
                    </Button>
                  </div>
                )}
              </List.Item>
            )}
          />
        )}
      </Modal>
    </div>
  );
};

export default ModelManager;
