#!/bin/bash
# ===============================================
# GIS监控可视化系统 - CentOS 9 一键部署脚本
# 适用环境：CentOS 9.x
# 功能：自动安装依赖、配置国内镜像、部署系统
# ===============================================

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}===============================================${NC}"
echo -e "${BLUE}GIS监控可视化系统 - CentOS 9 一键部署脚本${NC}"
echo -e "${BLUE}===============================================${NC}"

# 检查是否以root用户运行
if [ "$(id -u)" != "0" ]; then
    echo -e "${RED}错误：请使用root用户运行此脚本${NC}"
    exit 1
fi

# 更新系统时间
echo -e "${YELLOW}更新系统时间...${NC}"
echo -e "${BLUE}执行命令: dnf install -y chrony${NC}"
if ! dnf install -y chrony; then
    echo -e "${YELLOW}警告：安装chrony失败，尝试使用timedatectl...${NC}"
fi

echo -e "${BLUE}执行命令: timedatectl set-ntp true${NC}"
if ! timedatectl set-ntp true; then
    echo -e "${YELLOW}警告：设置NTP失败，继续执行...${NC}"
fi

# 配置国内dnf源
echo -e "${YELLOW}配置国内dnf源...${NC}"
echo -e "${BLUE}创建备份目录...${NC}"
mkdir -p /etc/yum.repos.d/bak

echo -e "${BLUE}备份原有repo文件...${NC}"
mv /etc/yum.repos.d/*.repo /etc/yum.repos.d/bak/ 2>/dev/null || echo -e "${YELLOW}没有找到repo文件，继续...${NC}"

echo -e "${BLUE}创建新的CentOS-Base.repo...${NC}"
cat > /etc/yum.repos.d/CentOS-Base.repo << 'EOF'
[base]
name=CentOS-$releasever - Base
baseurl=https://mirrors.aliyun.com/centos/$releasever/BaseOS/$basearch/os/
gpgcheck=1
gpgkey=https://mirrors.aliyun.com/centos/RPM-GPG-KEY-CentOS-Official

[appstream]
name=CentOS-$releasever - AppStream
baseurl=https://mirrors.aliyun.com/centos/$releasever/AppStream/$basearch/os/
gpgcheck=1
gpgkey=https://mirrors.aliyun.com/centos/RPM-GPG-KEY-CentOS-Official

[crb]
name=CentOS-$releasever - CRB
baseurl=https://mirrors.aliyun.com/centos/$releasever/CRB/$basearch/os/
gpgcheck=1
gpgkey=https://mirrors.aliyun.com/centos/RPM-GPG-KEY-CentOS-Official

[extras]
name=CentOS-$releasever - Extras
baseurl=https://mirrors.aliyun.com/centos/$releasever/extras/$basearch/os/
gpgcheck=1
gpgkey=https://mirrors.aliyun.com/centos/RPM-GPG-KEY-CentOS-Official
EOF

# 更新dnf缓存
echo -e "${YELLOW}更新dnf缓存...${NC}"
echo -e "${BLUE}执行命令: dnf clean all${NC}"
if ! dnf clean all; then
    echo -e "${YELLOW}警告：清理缓存失败，继续执行...${NC}"
fi

echo -e "${BLUE}执行命令: dnf makecache${NC}"
if ! dnf makecache; then
    echo -e "${RED}错误：更新缓存失败，请检查网络连接${NC}"
    exit 1
fi

# 安装必要的依赖
echo -e "${YELLOW}安装系统依赖...${NC}"
echo -e "${BLUE}执行命令: dnf install -y wget curl tar unzip bzip2 gcc gcc-c++ make python3 python3-pip net-tools firewalld${NC}"
if ! dnf install -y wget curl tar unzip bzip2 gcc gcc-c++ make python3 python3-pip net-tools firewalld; then
    echo -e "${RED}错误：安装系统依赖失败${NC}"
    exit 1
fi

# 安装Docker
echo -e "${YELLOW}安装Docker...${NC}"
# 卸载旧版本
dnf remove -y docker docker-client docker-client-latest docker-common docker-latest docker-latest-logrotate docker-logrotate docker-engine podman buildah > /dev/null 2>&1 || true

# 安装依赖
dnf install -y dnf-plugins-core > /dev/null 2>&1

# 添加Docker仓库（国内镜像）
dnf config-manager --add-repo https://mirrors.aliyun.com/docker-ce/linux/centos/docker-ce.repo > /dev/null 2>&1

# 安装Docker
dnf install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin > /dev/null 2>&1

# 启动Docker服务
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
    "https://dockerhub.icu",
    "https://hub-mirror.c.163.com"
  ]
}
EOF

# 重启Docker服务
systemctl restart docker

# 创建项目目录
echo -e "${YELLOW}创建项目目录...${NC}"
mkdir -p /opt/cmdb
cd /opt/cmdb

# 下载项目文件（这里假设项目文件已经上传到服务器）
# 如果需要从Git仓库克隆，请取消下面的注释并修改仓库地址
# echo -e "${YELLOW}克隆项目代码...${NC}"
# dnf install -y git > /dev/null 2>&1
# git clone https://your-git-repo-url.git .

# 检查项目文件是否存在
if [ ! -f "docker-compose.yml" ]; then
    echo -e "${RED}错误：docker-compose.yml文件不存在！${NC}"
    echo -e "${RED}请先将项目文件上传到/opt/cmdb目录${NC}"
    exit 1
fi

# 创建环境变量文件
echo -e "${YELLOW}创建环境变量配置...${NC}"
cat > .env << 'EOF'
# 前端端口
FRONTEND_PORT=5000

# 后端端口
BACKEND_PORT=8000

# API地址（使用服务器IP）
NEXT_PUBLIC_API_URL=http://localhost:8000
EOF

# 配置防火墙
echo -e "${YELLOW}配置防火墙...${NC}"
firewall-cmd --add-port=5000/tcp --permanent > /dev/null 2>&1
firewall-cmd --add-port=8000/tcp --permanent > /dev/null 2>&1
firewall-cmd --reload > /dev/null 2>&1

# 启动服务
echo -e "${YELLOW}启动服务...${NC}"
echo -e "${BLUE}正在构建Docker镜像，请稍候...${NC}"

# 清理旧的容器和镜像
docker-compose down > /dev/null 2>&1 || true
docker system prune -f > /dev/null 2>&1

# 启动服务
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
echo -e "${BLUE}===============================================${NC}"
echo -e "${YELLOW}常用命令：${NC}"
echo -e "${BLUE}查看日志：${NC} docker-compose logs -f"
echo -e "${BLUE}停止服务：${NC} docker-compose down"
echo -e "${BLUE}重启服务：${NC} docker-compose restart"
echo -e "${BLUE}查看状态：${NC} docker-compose ps"
echo -e "${GREEN}===============================================${NC}"