#!/bin/bash
# CMDB 本地开发快速启动脚本

echo "========================================="
echo "   CMDB 系统本地开发启动"
echo "========================================="
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "❌ 未安装 Node.js，请先安装 Node.js 18+"
    exit 1
fi
echo "✓ Node.js: $(node -v)"

# 检查 pnpm
if ! command -v pnpm &> /dev/null; then
    echo "❌ 未安装 pnpm，正在安装..."
    npm install -g pnpm
fi
echo "✓ pnpm: $(pnpm -v)"

# 检查 Python
if ! command -v python3 &> /dev/null; then
    echo "❌ 未安装 Python，请先安装 Python 3.9+"
    exit 1
fi
echo "✓ Python: $(python3 --version)"

echo ""
echo "========================================="
echo "   安装依赖"
echo "========================================="

# 安装前端依赖
if [ ! -d "node_modules" ]; then
    echo "安装前端依赖..."
    pnpm install
fi

# 安装后端依赖
if [ ! -d "backend/.venv" ] && [ ! -d "backend/venv" ]; then
    echo "安装后端依赖..."
    pip install -r backend/requirements.txt -q
fi

echo ""
echo "========================================="
echo "   启动服务"
echo "========================================="
echo ""
echo "正在启动后端服务 (端口 8000)..."
echo "正在启动前端服务 (端口 5000)..."
echo ""
echo "📌 访问地址："
echo "   前端页面: http://localhost:5000"
echo "   API文档:  http://localhost:8000/docs"
echo ""
echo "📌 默认账户："
echo "   用户名: admin"
echo "   密码:   admin123"
echo ""
echo "========================================="
echo ""

# 启动后端（后台）
cd backend
python main.py > /app/work/logs/bypass/backend.log 2>&1 &
BACKEND_PID=$!
cd ..

# 等待后端启动
sleep 3

# 启动前端
pnpm dev
