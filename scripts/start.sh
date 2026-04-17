#!/bin/bash
set -Eeuo pipefail

COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"
PORT=5000
DEPLOY_RUN_PORT="${DEPLOY_RUN_PORT:-$PORT}"
PYTHON_PORT="${PYTHON_PORT:-8000}"

# 启动后端 Python 服务
start_backend() {
    echo "Starting Python backend on port ${PYTHON_PORT}..."
    cd "${COZE_WORKSPACE_PATH}/backend"
    
    # 确保 Python 依赖已安装
    if [ -f "requirements.txt" ]; then
        pip install -r requirements.txt --quiet 2>/dev/null || true
    fi
    
    # 在后台启动 Python 服务
    nohup python main.py > /app/work/logs/bypass/python-api.log 2>&1 &
    PYTHON_PID=$!
    echo "Python backend started with PID: ${PYTHON_PID}"
    
    # 等待后端启动
    sleep 3
    
    # 检查后端是否正常启动
    if curl -s "http://localhost:${PYTHON_PORT}/" > /dev/null 2>&1; then
        echo "Python backend is running on port ${PYTHON_PORT}"
    else
        echo "Warning: Python backend may not have started correctly"
    fi
    
    cd "${COZE_WORKSPACE_PATH}"
}

# 启动前端服务
start_frontend() {
    echo "Starting HTTP service on port ${DEPLOY_RUN_PORT} for deploy..."
    npx next start --port ${DEPLOY_RUN_PORT}
}

# 主流程
echo "Starting services..."
start_backend
start_frontend
