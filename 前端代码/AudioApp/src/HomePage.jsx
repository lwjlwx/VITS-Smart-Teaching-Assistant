import React from 'react';
import { Card, Row, Col, Typography, Button } from 'antd';
import { 
  BulbOutlined, 
  UserOutlined, 
  VideoCameraOutlined, 
  AppstoreOutlined, 
  ExperimentOutlined, 
  FileTextOutlined 
} from '@ant-design/icons';
import { Link } from 'react-router-dom';

const { Title, Paragraph } = Typography;
const HomePage = () => {
    return (
      <>
        <Card>
          <Title level={2} style={{ textAlign: 'center' }}>欢迎来到我们的应用！</Title>
          <Paragraph style={{ textAlign: 'center' }}>
            在这里，您可以管理声音样本、训练模型以及进行个性化语音讲解等功能。请选择下方功能或左侧菜单开始使用。
          </Paragraph>
        </Card>
        <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
          <Col xs={24} sm={12} md={8} lg={8}>
            <Card hoverable style={{ textAlign: 'center', height: '100%' }}>
              <BulbOutlined style={{ fontSize: '40px', color: '#1890ff' }} />
              <Title level={4}>快速上手</Title>
              <Paragraph>通过我们的快速指南了解如何使用主要功能。</Paragraph>
              <Button type="primary">查看指南</Button>
            </Card>
          </Col>
          <Col xs={24} sm={12} md={8} lg={8}>
            <Card hoverable style={{ textAlign: 'center', height: '100%' }}>
              <UserOutlined style={{ fontSize: '40px', color: '#1890ff' }} />
              <Title level={4}>管理声音样本</Title>
              <Paragraph>开始创建和管理您的声音样本，提升您的项目质量。</Paragraph>
              <Button type="primary">
                <Link to="/sound-samples">开始管理</Link>
              </Button>
            </Card>
          </Col>
         
          <Col xs={24} sm={12} md={8} lg={8}>
            <Card hoverable style={{ textAlign: 'center', height: '100%' }}>
              <AppstoreOutlined style={{ fontSize: '40px', color: '#1890ff' }} />
              <Title level={4}>模型管理</Title>
              <Paragraph>管理您的SoVITS语音模型和GPT语言模型资源。</Paragraph>
              <Button type="primary">
                <Link to="/models">管理模型</Link>
              </Button>
            </Card>
          </Col>
          <Col xs={24} sm={12} md={8} lg={8}>
            <Card hoverable style={{ textAlign: 'center', height: '100%' }}>
              <ExperimentOutlined style={{ fontSize: '40px', color: '#52c41a' }} />
              <Title level={4}>模型训练</Title>
              <Paragraph>训练自定义语音模型，实现个性化语音合成。</Paragraph>
              <Button type="primary">
                <Link to="/model-training">开始训练</Link>
              </Button>
            </Card>
          </Col>
          <Col xs={24} sm={12} md={8} lg={8}>
            <Card hoverable style={{ textAlign: 'center', height: '100%' }}>
              <FileTextOutlined style={{ fontSize: '40px', color: '#722ed1' }} />
              <Title level={4}>文本转语音</Title>
              <Paragraph>使用GPT-SoVITS模型将文本转换为自然流畅的语音。</Paragraph>
              <Button type="primary">
                <Link to="/text-to-speech">开始转换</Link>
              </Button>
            </Card>
          </Col>
          
<Col xs={24} sm={12} md={8} lg={8}>
  <Card hoverable style={{ textAlign: 'center', height: '100%' }}>
    <VideoCameraOutlined style={{ fontSize: '40px', color: '#fa8c16' }} />
    <Title level={4}>课件制作与下载</Title>
    <Paragraph>上传PPT，一键生成专业课件视频，支持自定义语音。</Paragraph>
    <Button type="primary">
      <Link to="/courseware-creation">开始制作</Link>
    </Button>
  </Card>
</Col>
        </Row>
      </>
    );
  };
  
  export default HomePage;