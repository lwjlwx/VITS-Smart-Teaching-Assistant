import React, { useState } from 'react';
import { Form, Input, Button, Checkbox, message, Card, Typography, Space } from 'antd';
import { UserOutlined, LockOutlined, SoundOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';

const { Title } = Typography;

const Login = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // 从localStorage获取保存的用户名
  const savedUsername = localStorage.getItem('username') || '';

  const onFinish = async (values) => {
    setLoading(true);
    try {
      // 调用后端登录API
      const loginResponse = await fetch('http://127.0.0.1:8000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: values.username,
          password: values.password
        }),
      });

      if (!loginResponse.ok) {
        const errorData = await loginResponse.json();
        throw new Error(errorData.detail || '用户名或密码错误');
      }

      const loginData = await loginResponse.json();
      const { access_token, refresh_token, token_type } = loginData;
      
      // 保存令牌到localStorage
      localStorage.setItem('token', access_token);
      localStorage.setItem('refresh_token', refresh_token);
      
      if (values.remember) {
        localStorage.setItem('username', values.username);
      }
      
      // 获取用户信息
      const profileResponse = await fetch('http://127.0.0.1:8000/api/auth/profile', {
        headers: {
          'Authorization': `${token_type} ${access_token}`
        }
      });
      
      if (!profileResponse.ok) {
        throw new Error('获取用户信息失败');
      }
      
      const userData = await profileResponse.json();
      localStorage.setItem('userInfo', JSON.stringify(userData));
      
      message.success('登录成功！');
      navigate('/');
    } catch (error) {
      console.error('登录失败:', error);
      message.error(error.message || '登录失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center', 
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)'
    }}>
      <Card 
        style={{ 
          width: 400, 
          boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
          borderRadius: '8px'
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <Space align="center">
            <SoundOutlined style={{ fontSize: 28, color: '#1890ff' }} />
            <Title level={2} style={{ margin: 0 }}>语音合成教学系统</Title>
          </Space>
          <div style={{ color: '#888', marginTop: 8 }}>欢迎回来，请登录您的账号</div>
        </div>
        
        <Form
          name="login"
          initialValues={{ 
            remember: true,
            username: savedUsername
          }}
          onFinish={onFinish}
        >
          <Form.Item
            name="username"
            rules={[{ required: true, message: '请输入用户名!' }]}
          >
            <Input 
              prefix={<UserOutlined />} 
              placeholder="用户名" 
              size="large"
            />
          </Form.Item>
          
          <Form.Item
            name="password"
            rules={[{ required: true, message: '请输入密码!' }]}
          >
            <Input.Password 
              prefix={<LockOutlined />} 
              placeholder="密码" 
              size="large"
            />
          </Form.Item>
          
          <Form.Item>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <Form.Item name="remember" valuePropName="checked" noStyle>
                <Checkbox>记住我</Checkbox>
              </Form.Item>
              <a href="#forgot">忘记密码?</a>
            </div>
          </Form.Item>

          <Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={loading} 
              style={{ width: '100%', height: '40px' }}
              size="large"
            >
              登录
            </Button>
          </Form.Item>
          
          <div style={{ textAlign: 'center' }}>
            还没有账号? <Link to="/register">立即注册</Link>
          </div>
        </Form>
      </Card>
    </div>
  );
};

export default Login;