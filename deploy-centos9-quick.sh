#!/bin/bash
# ===============================================
# GIS监控可视化系统 - CentOS 9 快速部署脚本
# 简化版本，跳过可能导致问题的步骤
# ===============================================

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}===============================================${NC}"
echo -e "${BLUE}GIS监控可视化系统 - CentOS 9 快速部署脚本${NC}"
echo -e "${BLUE}===============================================${NC}"

# 检查是否以root用户运行
if [ "$(id -u)" != "0" ]; then
    echo -e "${RED}错误：请使用root用户运行此脚本${NC}"
    exit 1
fi

# 直接安装Docker，不修改源
echo -e "${YELLOW}安装Docker...${NC}"
echo -e "${BLUE}卸载旧版本...${NC}"
dnf remove -y docker docker-client docker-client-latest docker-common docker-latest docker-latest-logrotate docker-logrotate docker-engine podman buildah > /dev/null 2>&1 || echo -e "${YELLOW}没有旧版本需要卸载${NC}"

echo -e "${BLUE}安装依赖...${NC}"
dnf install -y dnf-plugins-core > /dev/null 2>&1

echo -e "${BLUE}添加Docker仓库...${NC}"
dnf config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo > /dev/null 2>&1

echo -e "${BLUE}安装Docker...${NC}"
dnf install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

echo -e "${BLUE}启动Docker服务...${NC}"
systemctl start docker
systemctl enable docker

# 配置Docker镜像加速器
echo -e "${YELLOW}配置Docker镜像加速器...${NC}"
mkdir -p /etc/docker
cat > /etc/docker/daemon.json << 'EOF'
{
  "registry-mirrors": [
    "https://docker.m.daocloud.io",
    "https://docker.1panel.live",
    "https://dockerhub.icu"
  ]
}
EOF

systemctl restart docker

# 创建项目目录
echo -e "${YELLOW}创建项目目录...${NC}"
mkdir -p /opt/cmdb
cd /opt/cmdb

# 检查项目文件是否存在
if [ ! -f "docker-compose.yml" ]; then
    echo -e "${RED}错误：docker-compose.yml文件不存在！${NC}"
    echo -e "${RED}请先将项目文件上传到/opt/cmdb目录${NC}"
    exit 1
fi

# 创建环境变量文件
echo -e "${YELLOW}创建环境变量配置...${NC}"
cat > .env << 'EOF'
FRONTEND_PORT=5000
BACKEND_PORT=8000
NEXT_PUBLIC_API_URL=http://localhost:8000
EOF

# 配置防火墙
echo -e "${YELLOW}配置防火墙...${NC}"
firewall-cmd --add-port=5000/tcp --permanent > /dev/null 2>&1
firewall-cmd --add-port=8000/tcp --permanent > /dev/null 2>&1
firewall-cmd --reload > /dev/null 2>&1

# 启动服务
echo -e "${YELLOW}启动服务...${NC}"
echo -e "${BLUE}清理旧的容器...${NC}"
docker-compose down > /dev/null 2>&1 || echo -e "${YELLOW}没有旧容器需要清理${NC}"

echo -e "${BLUE}构建并启动服务...${NC}"
docker-compose up -d --build

# 等待服务启动
echo -e "${YELLOW}等待服务启动...${NC}"
sleep 15

# 检查服务状态
echo -e "${YELLOW}检查服务状态...${NC}"
docker-compose ps

# 获取服务器IP
SERVER_IP=$(hostname -I | awk '{print $1}')

echo -e "${GREEN}===============================================${NC}"
echo -e "${GREEN}部署完成！${NC}"
echo -e "${GREEN}===============================================${NC}"
echo -e "${BLUE}服务地址：${NC}"
echo -e "${GREEN}前端页面：${NC} http://${SERVER_IP}:5000"
echo -e "${GREEN}API文档：${NC} http://${SERVER_IP}:8000/docs"
echo -e "${BLUE}默认账户：${NC}"
echo -e "${GREEN}用户名：${NC} admin"
echo -e "${GREEN}密码：${NC} admin123"
echo -e "${GREEN}===============================================${NC}"