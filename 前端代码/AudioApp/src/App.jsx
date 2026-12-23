import React, { useState, useEffect } from 'react';
import { Layout, Menu, Breadcrumb, Typography, Dropdown, Button, Form, Modal, message, Avatar, Space, Input, Upload, Spin } from 'antd';
import { BrowserRouter as Router, Route, Routes, Link, useLocation, useNavigate ,Navigate}from 'react-router-dom';
import {
  HomeOutlined,
  SoundOutlined,
  AudioMutedOutlined,
  FileTextOutlined,
  VideoCameraOutlined,
  UserOutlined,
  UploadOutlined,
  LoadingOutlined,
  AppstoreOutlined,
  RobotOutlined,
  ExperimentOutlined,
  CloseCircleOutlined
} from '@ant-design/icons';
import 'antd/dist/reset.css'; // 引入Ant Design样式
import HomePage from './HomePage';
import SoundDisplay from './SoundDisplay';
import PasswordChangeForm from './PasswordChangeForm'; // 确保正确导入
import ModelManager from './ModelManager';
import ModelTraining from './ModelTraining';
import TextToSpeech from './TextToSpeech';
import CoursewareCreation from './CoursewareCreation';
// Add this after the breadcrumbNameMap definition and before the BreadcrumbItem component
import Login from './Login'; // 导入登录组件
import Register from './Register'; // 导入注册组件

// 声音样本数据
const soundSamples = [
  { id: 1, title: '课程介绍', description: '时长: 2分30秒 | 大小: 3.5MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_700KB.mp3' },
  { id: 2, title: '第一章概述', description: '时长: 5分15秒 | 大小: 7.2MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_1MG.mp3' },
  { id: 3, title: '实验讲解', description: '时长: 3分45秒 | 大小: 4.8MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_2MG.mp3' },
  { id: 4, title: '期末复习', description: '时长: 10分20秒 | 大小: 12.6MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_5MG.mp3' },
  { id: 5, title: '教学反馈', description: '时长: 1分50秒 | 大小: 2.3MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_700KB.mp3' },
  { id: 6, title: '学生提问解答', description: '时长: 4分05秒 | 大小: 5.1MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_1MG.mp3' },
  { id: 7, title: '实验操作指导', description: '时长: 7分30秒 | 大小: 9.2MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_2MG.mp3' },
  { id: 8, title: '课后习题讲解', description: '时长: 6分15秒 | 大小: 7.8MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_5MG.mp3' },
  { id: 9, title: '教学大纲解读', description: '时长: 3分10秒 | 大小: 4.0MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_700KB.mp3' },
  { id: 10, title: '实验报告要求', description: '时长: 2分45秒 | 大小: 3.4MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_1MG.mp3' },
  { id: 11, title: '期中考试重点', description: '时长: 8分20秒 | 大小: 10.3MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_2MG.mp3' },
  { id: 12, title: '教学案例分析', description: '时长: 5分50秒 | 大小: 7.3MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_5MG.mp3' },
  { id: 13, title: '学科前沿介绍', description: '时长: 4分30秒 | 大小: 5.6MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_700KB.mp3' },
  { id: 14, title: '实验安全须知', description: '时长: 2分15秒 | 大小: 2.8MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_1MG.mp3' },
  { id: 15, title: '教学方法讨论', description: '时长: 6分40秒 | 大小: 8.3MB', audioUrl: 'https://file-examples.com/storage/fe5947fd2362fc197a3c2df/2017/11/file_example_MP3_2MG.mp3' },
];

// BreadcrumbItem component...
// 示例页面组件
const Page = ({ title, content }) => (
  <div>
    <Typography.Title level={2}>{title}</Typography.Title>
    <p>{content}</p>
  </div>
);

const { Header, Content, Footer, Sider } = Layout;
const { SubMenu } = Menu;
const breadcrumbNameMap = {
  '/': '首页',
  '/sound-samples': '声音样本管理',
  '/courseware-creation': '课件制作与下载',
  '/models': '模型管理',
  '/model-training': '模型训练',
  '/text-to-speech': '个性化语音讲解'
};

// BreadcrumbItem组件用于生成面包屑项目
const BreadcrumbItem = () => {
  const location = useLocation();
  const pathSnippets = location.pathname.split('/').filter(i => i);
  const extraBreadcrumbItems = pathSnippets.map((_, index) => {
    const url = `/${pathSnippets.slice(0, index + 1).join('/')}`;
    return (
      <Breadcrumb.Item key={url}>
        <Link to={url}>{breadcrumbNameMap[url]}</Link>
      </Breadcrumb.Item>
    );
  });
  const breadcrumbItems = [
    <Breadcrumb.Item key="home">
      <Link to="/"><HomeOutlined /> 首页</Link>
    </Breadcrumb.Item>,
  ].concat(extraBreadcrumbItems);

  return (
    <Breadcrumb style={{ margin: '16px 0' }}>
      {breadcrumbItems}
    </Breadcrumb>
  );
};

// 模拟API请求函数
const mockApi = {
  // 获取用户信息
  getUserInfo: () => {
    return new Promise((resolve) => {
      // 模拟网络延迟
      setTimeout(() => {
        resolve({
          username: '张三',
          email: 'zhangsan@example.com',
          avatar: 'https://via.placeholder.com/50',
          userId: 'user123',
        });
      }, 800);
    });
  },
  
  // 更新用户信息
  updateUserInfo: (userData) => {
    return new Promise((resolve) => {
      // 模拟网络延迟
      setTimeout(() => {
        console.log('向后端发送的用户数据:', userData);
        resolve({ success: true, message: '用户信息更新成功' });
      }, 1000);
    });
  },
  
  // 模拟上传头像到七牛云
  uploadAvatar: (file) => {
    return new Promise((resolve) => {
      // 模拟上传过程
      setTimeout(() => {
        // 模拟生成随机URL
        const randomId = Math.floor(Math.random() * 1000);
        const mockQiniuUrl = `https://qiniu-avatar.example.com/user-avatar-${randomId}.jpg`;
        resolve({ url: mockQiniuUrl });
      }, 1500);
    });
  }
};

// 用户头像菜单组件
const UserAvatarMenu = ({ userInfo, onLogout, onEditPassword, onShowUserInfo }) => {
  // 使用用户信息中的头像，如果没有则使用默认头像
  const avatarUrl = userInfo?.avatar || userInfo?.avatarUrl || userInfo?.avatar_url || 'https://via.placeholder.com/50';
  
  console.log('UserAvatarMenu 头像URL:', avatarUrl); // 调试信息
  console.log('用户信息:', userInfo); // 添加更多调试信息

  const menu = (
    <Menu>
      <Menu.Item onClick={onShowUserInfo}>用户中心</Menu.Item>
      <Menu.Item onClick={onEditPassword}>修改密码</Menu.Item>
      <Menu.Item onClick={onLogout}>退出登录</Menu.Item>
    </Menu>
  );

  return (
    <Dropdown overlay={menu} trigger={['hover']} placement="bottomRight">
      <div style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
        <span style={{ marginRight: 8, color: '#333' }}>{userInfo?.username || '加载中...'}</span>
        <Avatar src={avatarUrl} size={40} style={{ marginRight: 16 }} icon={<UserOutlined />} />
      </div>
    </Dropdown>
  );
};

// 用户信息对话框
const UserInfoForm = ({ userInfo, onCancel, onSave, loading }) => {
  const [form] = Form.useForm();
  const [avatarUrl, setAvatarUrl] = useState(userInfo?.avatar || '');
  const [uploading, setUploading] = useState(false);

  // 当用户信息变化时，更新表单
  useEffect(() => {
    if (userInfo) {
      form.setFieldsValue({
        username: userInfo.username,
        email: userInfo.email,
      });
      setAvatarUrl(userInfo.avatar);
    }
  }, [userInfo, form]);

  // 处理头像上传
  const handleAvatarUpload = async (file) => {
    try {
      setUploading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch('http://127.0.0.1:8000/api/auth/avatar', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      if (!response.ok) {
        throw new Error('头像上传失败');
      }
      
      const result = await response.json();
      console.log('头像上传返回数据:', result); // 调试信息
      
      // 设置新的头像URL
      setAvatarUrl(result.avatarUrl);
      
      // 更新表单中的头像字段
      form.setFieldsValue({
        avatar: result.avatarUrl
      });
      
      message.success('头像上传成功');
      return false; // 阻止默认上传行为
    } catch (error) {
      message.error('头像上传失败');
      console.error('上传错误:', error);
    } finally {
      setUploading(false);
    }
    return false;
  };

  const handleSubmit = (values) => {
    // 合并表单值和头像URL
    const updatedUserInfo = {
      ...values,
      avatar: avatarUrl, // 确保使用最新的头像URL
      userId: userInfo?.userId, // 保留用户ID
    };
    console.log('提交的用户信息:', updatedUserInfo); // 调试信息
    onSave(updatedUserInfo);
  };

  return (
    <Form form={form} onFinish={handleSubmit} layout="vertical">
      <Form.Item label="用户名" name="username">
        <Input disabled />
      </Form.Item>
      
      <Form.Item label="Email" name="email" rules={[
        { type: 'email', message: '请输入有效的邮箱地址' },
        { required: true, message: '请输入邮箱' }
      ]}>
        <Input />
      </Form.Item>
      
      <Form.Item label="头像">
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
          {avatarUrl ? (
            <Avatar 
              src={avatarUrl} 
              size={64} 
              style={{ marginRight: 16 }} 
            />
          ) : (
            <Avatar 
              icon={<UserOutlined />} 
              size={64} 
              style={{ marginRight: 16 }} 
            />
          )}
          
          <Upload 
            beforeUpload={handleAvatarUpload}
            showUploadList={false}
          >
            <Button 
              icon={uploading ? <LoadingOutlined /> : <UploadOutlined />} 
              disabled={uploading}
            >
              {uploading ? '上传中...' : '更换头像'}
            </Button>
          </Upload>
        </div>
        <div style={{ color: '#888', fontSize: '12px' }}>
          支持 JPG、PNG 格式，文件大小不超过 2MB
        </div>
      </Form.Item>
      
      <Form.Item>
        <Space>
          <Button 
            type="primary" 
            htmlType="submit" 
            loading={loading}
            style={{ marginRight: 8 }}
          >
            保存
          </Button>
          <Button onClick={onCancel}>取消</Button>
        </Space>
      </Form.Item>
    </Form>
  );
};


// 添加一个受保护的路由组件
const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

// AppContent组件用于根据路由显示对应的内容
const AppContent = () => (
  <div className="site-layout-background" style={{ padding: 24, minHeight: 360 }}>
    <BreadcrumbItem />
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/sound-samples" element={<SoundDisplay samples={soundSamples} />} />
      <Route path="/courseware-creation" element={<CoursewareCreation />}/> {/* 更新为新组件 */}
      <Route path="/models" element={<ModelManager />} /> {/* 添加模型管理路由 */}
      <Route path="/model-training" element={<ModelTraining />} /> {/* 添加模型训练路由 */}
      <Route path="/text-to-speech" element={<TextToSpeech />} /> {/* 添加文本转语音路由 */}
    </Routes>
  </div>
);

const App = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isPasswordChanging, setIsPasswordChanging] = useState(false);
  const [isUserInfoVisible, setIsUserInfoVisible] = useState(false);
  
  // 用户信息状态
  const [userInfo, setUserInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [savingUserInfo, setSavingUserInfo] = useState(false);
  
  const getSelectedMenuKey = (pathname) => {
    if (pathname === '/') return '1';
    if (pathname === '/sound-samples') return '2';
    if (pathname === '/courseware-creation') return '3';
    if (pathname === '/models') return '4';
    if (pathname === '/model-training') return '5';
    if (pathname === '/text-to-speech') return '6';
    return '1'; // Default to home
  };

// 在 App 组件外部添加刷新令牌函数
const refreshToken = async () => {
  try {
    const refresh_token = localStorage.getItem('refresh_token');
    if (!refresh_token) {
      throw new Error('没有刷新令牌');
    }
    
    const response = await fetch('http://127.0.0.1:8000/api/auth/refresh', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        refresh_token
      }),
    });
    
    if (!response.ok) {
      throw new Error('刷新令牌失败');
    }
    
    const data = await response.json();
    localStorage.setItem('token', data.access_token);
    localStorage.setItem('refresh_token', data.refresh_token);
    
    return data.access_token;
  } catch (error) {
    console.error('刷新令牌失败:', error);
    // 清除所有认证信息，强制用户重新登录
    localStorage.removeItem('token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('userInfo');
    window.location.href = '/login';
    throw error;
  }
};

// 在 App 组件中添加一个拦截器来处理 401 错误
useEffect(() => {
  // 创建一个拦截器函数
  const handleApiError = async (response) => {
    if (response.status === 401) {
      try {
        // 尝试刷新令牌
        await refreshToken();
        // 刷新页面以重新加载数据
        window.location.reload();
      } catch (error) {
        // 刷新令牌失败，已在 refreshToken 函数中处理
      }
    }
    return response;
  };

  // 保存原始的 fetch 函数
  const originalFetch = window.fetch;
  
  // 重写 fetch 函数
  window.fetch = async (...args) => {
    const response = await originalFetch(...args);
    return handleApiError(response.clone()).then(() => response);
  };
  
  // 清理函数
  return () => {
    window.fetch = originalFetch;
  };
}, []);
  // 在组件挂载时获取用户信息
  useEffect(() => {
    fetchUserInfo();
  }, []);

  // 获取用户信息
  const fetchUserInfo = async () => {
    try {
      setLoading(true);
      // 从localStorage获取用户信息
      const storedUserInfo = localStorage.getItem('userInfo');
      if (storedUserInfo) {
        setUserInfo(JSON.parse(storedUserInfo));
      } else {
        // 如果没有存储的用户信息，则从后端获取
        const token = localStorage.getItem('token');
        if (!token) {
          throw new Error('未登录');
        }
        
        const response = await fetch('http://127.0.0.1:8000/api/auth/profile', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        if (!response.ok) {
          throw new Error('获取用户信息失败');
        }
        
        const userData = await response.json();
        console.log('从后端获取的用户信息:', userData); // 添加调试信息
        
        // 修正这里：将avatar_url赋值给avatar字段
        if (userData.avatar_url) {
          userData.avatar = userData.avatar_url;
        }
        
        setUserInfo(userData);
        localStorage.setItem('userInfo', JSON.stringify(userData));
      }
    } catch (error) {
      console.error('获取用户信息失败:', error);
      message.error('获取用户信息失败，请刷新页面重试');
    } finally {
      setLoading(false);
    }
  };

  // 处理退出登录
  const handleLogout = () => {
    // 清除localStorage中的用户信息和token
    localStorage.removeItem('token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('userInfo');
    setUserInfo(null);
    message.success('已退出登录');
    navigate('/login');
  };

  // 提交用户信息表单
  const handleUserInfoSave = async (values) => {
    try {
      setSavingUserInfo(true);
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      console.log('发送到后端的用户数据:', values); // 调试信息
      
      const response = await fetch('http://127.0.0.1:8000/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(values)
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || '更新用户信息失败');
      }
      
      const updatedUserData = await response.json();
      console.log('后端返回的更新数据:', updatedUserData); // 调试信息
      
      // 确保头像URL被正确保存
      if (!updatedUserData.avatar && values.avatar) {
        updatedUserData.avatar = values.avatar;
      }
      
      // 更新本地状态
      setUserInfo(updatedUserData);
      
      // 更新localStorage
      localStorage.setItem('userInfo', JSON.stringify(updatedUserData));
      
      message.success('用户信息更新成功');
      setIsUserInfoVisible(false);
    } catch (error) {
      console.error('更新用户信息失败:', error);
      message.error(error.message || '更新用户信息失败，请重试');
    } finally {
      setSavingUserInfo(false);
    }
  };

  // 打开修改密码对话框
  const handleEditPassword = () => {
    setIsPasswordChanging(true);
  };

  // 提交修改密码表单
  const handlePasswordSubmit = async (values) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('未登录');
      }
      
      const response = await fetch('http://127.0.0.1:8000/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          current_password: values.currentPassword,
          new_password: values.newPassword
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || '密码修改失败');
      }
      
      message.success('密码修改成功，请重新登录');
      handleLogout();
    } catch (error) {
      console.error('密码修改失败:', error);
      message.error(error.message || '密码修改失败');
    }
  };

  // 关闭修改密码对话框
  const handlePasswordCancel = () => {
    setIsPasswordChanging(false);
  };

  // 打开用户信息对话框
  const handleShowUserInfo = () => {
    setIsUserInfoVisible(true);
  };

  // 关闭用户信息对话框
  const handleUserInfoCancel = () => {
    setIsUserInfoVisible(false);
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
    <Sider breakpoint="lg" collapsedWidth="0" style={{  overflow: 'auto', 
        height: '100vh', 
        position: 'fixed', 
        left: 0,
        zIndex: 10 }}>
      <div className="logo" style={{ height: '32px', margin: '16px', background: 'rgba(255, 255, 255, 0.3)' }} />
      <Menu 
        theme="dark" 
        mode="inline" 
        selectedKeys={[getSelectedMenuKey(location.pathname)]}
      >
          <Menu.Item key="1" icon={<HomeOutlined />}>
            <Link to="/">首页</Link>
          </Menu.Item>
          <Menu.Item key="2" icon={<SoundOutlined />}>
            <Link to="/sound-samples">声音样本管理</Link>
          </Menu.Item>
          <Menu.Item key="3" icon={<VideoCameraOutlined />}>
            <Link to="/courseware-creation">课件制作与下载</Link>
          </Menu.Item>
          <Menu.Item key="4" icon={<AppstoreOutlined />}>
            <Link to="/models">模型管理</Link>
          </Menu.Item>
          <Menu.Item key="5" icon={<ExperimentOutlined />}>
            <Link to="/model-training">模型训练</Link>
          </Menu.Item>
          <Menu.Item key="6" icon={<FileTextOutlined />}>
          <Link to="/text-to-speech">个性化语音讲解</Link>
        </Menu.Item>
        </Menu>
      </Sider>
      <Layout style={{ marginLeft: 200 }}>
        <Header className="site-layout-sub-header-background" style={{ padding: 0, background: '#fff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span style={{ marginLeft: 16, fontSize: '24px', fontWeight: 'bold', color: '#1890ff' }}>语音合成教学系统</span>
            {loading ? (
              <Spin style={{ marginRight: 24 }} />
            ) : (
              <UserAvatarMenu
                userInfo={userInfo}
                onLogout={handleLogout}
                onEditPassword={handleEditPassword}
                onShowUserInfo={handleShowUserInfo}
              />
            )}
          </div>
        </Header>
        <Content style={{ margin: '24px 16px 0' }}>
          <AppContent />
        </Content>
        <Footer style={{
          fontSize: '24px', 
          textAlign: 'center',
          fontFamily: '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          color: '#1890ff',
          fontWeight: '300',
          letterSpacing: '1px',
          textShadow: '0 1px 2px rgba(0,0,0,0.1)',
          padding: '20px 0'
        }}>
          Welcome to Our Voice Synthesis Teaching System
        </Footer>
      </Layout>


      {/* 修改密码对话框 */}
      <Modal
        title="修改密码"
        visible={isPasswordChanging}
        onCancel={handlePasswordCancel}
        footer={null}
      >
        <PasswordChangeForm onSubmit={handlePasswordSubmit} onCancel={handlePasswordCancel} />
      </Modal>

      {/* 用户信息对话框 */}
      <Modal
        title="用户中心"
        visible={isUserInfoVisible}
        onCancel={handleUserInfoCancel}
        footer={null}
        destroyOnClose={true}
      >
        {loading ? (
          <div style={{ textAlign: 'center', padding: '20px' }}>
            <Spin tip="加载用户信息..." />
          </div>
        ) : (
          <UserInfoForm 
            userInfo={userInfo} 
            onSave={handleUserInfoSave} 
            onCancel={handleUserInfoCancel}
            loading={savingUserInfo}
          />
        )}
      </Modal>
    </Layout>
  );
};

// 包装App组件，添加路由保护
const AppWrapper = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/*" element={
        <ProtectedRoute>
          <App />
        </ProtectedRoute>
      } />
    </Routes>
  );
};

// 修改导出的组件


export default AppWrapper;

