@echo off
chcp 65001 >nul
echo =========================================
echo    CMDB 系统本地开发启动
echo =========================================
echo.

:: 检查 Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo ❌ 未安装 Node.js，请先安装 Node.js 18+
    exit /b 1
)
for /f "tokens=*" %%i in ('node -v') do set NODE_VER=%%i
echo ✓ Node.js: %NODE_VER%

:: 检查 pnpm
where pnpm >nul 2>nul
if %errorlevel% neq 0 (
    echo 正在安装 pnpm...
    npm install -g pnpm
)
for /f "tokens=*" %%i in ('pnpm -v') do set PNPM_VER=%%i
echo ✓ pnpm: %PNPM_VER%

:: 检查 Python
where python >nul 2>nul
if %errorlevel% neq 0 (
    echo ❌ 未安装 Python，请先安装 Python 3.9+
    exit /b 1
)
for /f "tokens=*" %%i in ('python --version') do set PY_VER=%%i
echo ✓ %PY_VER%

echo.
echo =========================================
echo    安装依赖
echo =========================================

:: 安装前端依赖
if not exist "node_modules" (
    echo 安装前端依赖...
    pnpm install
)

:: 安装后端依赖
echo 检查后端依赖...
pip install -r backend/requirements.txt -q

echo.
echo =========================================
echo    启动服务
echo =========================================
echo.
echo 正在启动后端服务 (端口 8000)...
echo 正在启动前端服务 (端口 5000)...
echo.
echo 📌 访问地址：
echo    前端页面: http://localhost:5000
echo    API文档:  http://localhost:8000/docs
echo.
echo 📌 默认账户：
echo    用户名: admin
echo    密码:   admin123
echo.
echo =========================================
echo.

:: 启动后端（后台）
cd backend
start /b python main.py
cd ..

:: 等待后端启动
timeout /t 3 /nobreak >nul

:: 启动前端
pnpm dev
