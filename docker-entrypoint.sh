#!/bin/sh
set -e

# 等待后端服务启动
echo "Waiting for backend service..."
until wget --no-verbose --tries=1 --spider ${BACKEND_URL:-http://backend:8000}/ 2>/dev/null; do
  echo "Backend is unavailable - sleeping"
  sleep 2
done
echo "Backend is up!"

# 启动前端服务
exec "$@"
