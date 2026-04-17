#!/bin/bash
# ===============================================
# 彻底清理并配置AlmaLinux源部署GIS监控系统
# ===============================================

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}===============================================${NC}"
echo -e "${BLUE}彻底清理并配置AlmaLinux源部署GIS监控系统${NC}"
echo -e "${BLUE}===============================================${NC}"

# 检查是否以root用户运行
if [ "$(id -u)" != "0" ]; then
    echo -e "${RED}错误：请使用root用户运行此脚本${NC}"
    exit 1
fi

echo -e "${YELLOW}步骤1: 彻底删除所有repo文件...${NC}"
rm -rf /etc/yum.repos.d/*.repo

echo -e "${YELLOW}步骤2: 创建AlmaLinux镜像源文件...${NC}"
cat > /etc/yum.repos.d/almalinux.repo << 'EOF'
[baseos]
name=AlmaLinux $releasever - BaseOS
baseurl=https://mirrors.aliyun.com/almalinux/9/BaseOS/x86_64/os/
enabled=1
gpgcheck=1
gpgkey=https://mirrors.aliyun.com/almalinux/RPM-GPG-KEY-AlmaLinux

[appstream]
name=AlmaLinux $releasever - AppStream
baseurl=https://mirrors.aliyun.com/almalinux/9/AppStream/x86_64/os/
enabled=1
gpgcheck=1
gpgkey=https://mirrors.aliyun.com/almalinux/RPM-GPG-KEY-AlmaLinux

[powertools]
name=AlmaLinux $releasever - PowerTools
baseurl=https://mirrors.aliyun.com/almalinux/9/PowerTools/x86_64/os/
enabled=1
gpgcheck=1
gpgkey=https://mirrors.aliyun.com/almalinux/RPM-GPG-KEY-AlmaLinux

[extras]
name=AlmaLinux $releasever - Extras
baseurl=https://mirrors.aliyun.com/almalinux/9/extras/x86_64/os/
enabled=1
gpgcheck=1
gpgkey=https://mirrors.aliyun.com/almalinux/RPM-GPG-KEY-AlmaLinux
EOF

echo -e "${YELLOW}步骤3: 更新缓存...${NC}"
dnf clean all
dnf makecache

echo -e "${YELLOW}步骤4: 安装必要依赖...${NC}"
dnf install -y --assumeyes wget curl tar unzip

echo -e "${YELLOW}步骤5: 添加Docker官方仓库...${NC}"
dnf config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo

echo -e "${YELLOW}步骤6: 安装Docker...${NC}"
dnf install -y --assumeyes docker-ce docker-ce-cli containerd.io docker-compose-plugin

echo -e "${YELLOW}步骤7: 启动Docker服务...${NC}"
systemctl start docker
systemctl enable docker

echo -e "${YELLOW}步骤8: 配置Docker镜像加速器...${NC}"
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

echo -e "${YELLOW}步骤9: 创建项目目录...${NC}"
mkdir -p /opt/cmdb
cd /opt/cmdb

# 检查项目文件
if [ ! -f "docker-compose.yml" ]; then
    echo -e "${RED}错误：docker-compose.yml文件不存在！${NC}"
    echo -e "${RED}请先将项目文件上传到/opt/cmdb目录${NC}"
    exit 1
fi

echo -e "${YELLOW}步骤10: 创建环境变量...${NC}"
cat > .env << 'EOF'
FRONTEND_PORT=5000
BACKEND_PORT=8000
NEXT_PUBLIC_API_URL=http://localhost:8000
EOF

echo -e "${YELLOW}步骤11: 配置防火墙...${NC}"
firewall-cmd --add-port=5000/tcp --permanent
firewall-cmd --add-port=8000/tcp --permanent
firewall-cmd --reload

echo -e "${YELLOW}步骤12: 启动服务...${NC}"
echo -e "${BLUE}清理旧容器...${NC}"
docker-compose down || true

echo -e "${BLUE}构建并启动服务...${NC}"
docker-compose up -d --build

echo -e "${YELLOW}步骤13: 等待服务启动...${NC}"
sleep 15

echo -e "${YELLOW}步骤14: 检查服务状态...${NC}"
docker-compose ps

# 获取服务器IP
SERVER_IP=$(hostname -I | awk '{print $1}')

echo -e "${GREEN}===============================================${NC}"
echo -e "${GREEN}部署完成！${NC}"
echo -e "${GREEN}===============================================${NC}"
echo -e "${BLUE}服务地址：${NC}"
echo -e "${GREEN}前端页面：${NC} http://${SERVER_IP}:5000"
echo -e "${GREEN}API文档：${NC} http://${SERVER_IP}:8000/docs"
echo -e "${GREEN}===============================================${NC}"