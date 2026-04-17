#!/bin/bash
set -Eeuo pipefail

COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"
cd "${COZE_WORKSPACE_PATH}"

# 🔥 关键：Docker 构建时 禁止 重新安装依赖！
# 本地开发可以保留，Docker 里必须注释掉下面这行
# echo "Installing frontend dependencies..."
# pnpm install --prefer-frozen-lockfile --prefer-offline --loglevel debug --reporter=append-only

echo "Installing backend dependencies..."
cd "${COZE_WORKSPACE_PATH}/backend"
if [ -f "requirements.txt" ]; then
    pip install -r requirements.txt --quiet 2>/dev/null || true
fi
cd "${COZE_WORKSPACE_PATH}"

echo "Building the frontend..."
# 🔥 直接用 pnpm 调用，不要用 npx（npx 会临时下载，破坏环境）
pnpm next build

echo "Build completed successfully!"