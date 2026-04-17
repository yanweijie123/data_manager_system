#!/bin/bash
# ===============================================
# GIS监控可视化系统 - 清理缓存并重新构建脚本
# ===============================================

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}===============================================${NC}"
echo -e "${BLUE}GIS监控可视化系统 - 清理缓存并重新构建${NC}"
echo -e "${BLUE}===============================================${NC}"

# 检查是否以root用户运行
if [ "$(id -u)" != "0" ]; then
    echo -e "${RED}错误：请使用root用户运行此脚本${NC}"
    exit 1
fi

cd /opt/cmdb

echo -e "${YELLOW}步骤1: 停止并删除所有容器...${NC}"
docker compose down -v

echo -e "${YELLOW}步骤2: 删除所有镜像...${NC}"
docker rmi -f $(docker images -q) || true

echo -e "${YELLOW}步骤3: 清理Docker系统缓存...${NC}"
docker system prune -af
docker builder prune -af

echo -e "${YELLOW}步骤4: 重新构建并启动服务...${NC}"
docker compose up -d --build

echo -e "${YELLOW}步骤5: 等待服务启动...${NC}"
sleep 30

echo -e "${YELLOW}步骤6: 检查服务状态...${NC}"
docker compose ps

# 获取服务器IP
SERVER_IP=$(hostname -I | awk '{print $1}')

echo -e "${GREEN}===============================================${NC}"
echo -e "${GREEN}重新构建完成！${NC}"
echo -e "${GREEN}===============================================${NC}"
echo -e "${BLUE}服务地址：${NC}"
echo -e "${GREEN}前端页面：${NC} http://${SERVER_IP}:5000"
echo -e "${GREEN}API文档：${NC} http://${SERVER_IP}:8000/docs"
echo -e "${GREEN}===============================================${NC}"