# CMDB 系统本地部署教程

## 目录
- [环境要求](#环境要求)
- [Docker 部署（推荐）](#docker-部署推荐)
- [本地开发部署](#本地开发部署)
- [详细部署步骤](#详细部署步骤)
- [配置说明](#配置说明)
- [常见问题](#常见问题)

---

## 环境要求

### Docker 部署（推荐）

| 软件 | 版本要求 | 说明 |
|------|---------|------|
| Docker | >= 20.x | 容器运行环境 |
| Docker Compose | >= 2.x | 容器编排工具 |

### 本地开发部署

| 软件 | 版本要求 | 说明 |
|------|---------|------|
| Node.js | >= 18.x (推荐 20.x+) | 前端运行环境 |
| pnpm | >= 8.x | 包管理器 |
| Python | >= 3.9 (推荐 3.11+) | 后端运行环境 |
| Git | >= 2.x | 代码管理 |

### 系统支持
- macOS 10.15+
- Windows 10/11 (WSL2 推荐)
- Ubuntu 20.04+ / Debian 11+

---

## Docker 部署（推荐）

### 前置条件

确保已安装 Docker 和 Docker Compose：

```bash
# 检查 Docker 版本
docker --version

# 检查 Docker Compose 版本
docker compose version
```

### 快速启动

```bash
# 1. 克隆项目
git clone <your-repo-url>
cd cmdb

# 2. 复制环境配置
cp .env.docker .env

# 3. 构建并启动（首次启动）
docker compose up -d --build

# 4. 查看服务状态
docker compose ps

# 5. 查看日志
docker compose logs -f
```

### 访问地址

| 服务 | 地址 |
|------|------|
| 前端页面 | http://localhost:5000 |
| API 文档 | http://localhost:8000/docs |

### 默认账户

- 用户名: `admin`
- 密码: `admin123`

### Docker 常用命令

```bash
# 启动服务
docker compose up -d

# 停止服务
docker compose down

# 重启服务
docker compose restart

# 查看日志
docker compose logs -f

# 查看特定服务日志
docker compose logs -f backend
docker compose logs -f frontend

# 进入容器
docker compose exec backend bash
docker compose exec frontend sh

# 重新构建
docker compose up -d --build

# 停止并删除所有数据
docker compose down -v
```

### 数据持久化

数据库文件会自动挂载到宿主机：
- 位置: `./backend/cmdb.db`
- 备份: 直接复制该文件即可

```bash
# 备份数据库
cp ./backend/cmdb.db ./backup/cmdb_$(date +%Y%m%d).db

# 恢复数据库
cp ./backup/cmdb_20240101.db ./backend/cmdb.db
docker compose restart
```

### 修改端口

编辑 `.env` 文件：
```bash
# 前端端口
FRONTEND_PORT=3000

# 后端端口
BACKEND_PORT=8080

# 公开的 API 地址
NEXT_PUBLIC_API_URL=http://localhost:8080
```

重启服务：
```bash
docker compose down
docker compose up -d
```

---

## 本地开发部署

### 一键启动（推荐）

```bash
# 1. 克隆项目
git clone <your-repo-url>
cd cmdb

# 2. 安装前端依赖
pnpm install

# 3. 安装后端依赖
cd backend
pip install -r requirements.txt
cd ..

# 4. 启动服务（两个终端窗口）

# 终端1 - 启动后端
cd backend && python main.py

# 终端2 - 启动前端
pnpm dev

# 5. 访问系统
# 前端：http://localhost:5000
# 后端API文档：http://localhost:8000/docs
```

### 默认登录账户
- **用户名**: `admin`
- **密码**: `admin123`

---

## 详细部署步骤

### 第一步：安装 Node.js

#### macOS
```bash
# 使用 Homebrew
brew install node@20

# 或使用 nvm（推荐）
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.zshrc
nvm install 20
nvm use 20
```

#### Windows
```bash
# 下载安装包：https://nodejs.org/
# 或使用 winget
winget install OpenJS.NodeJS.LTS

# 或使用 Chocolatey
choco install nodejs-lts
```

#### Ubuntu/Debian
```bash
# 使用 NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# 安装 pnpm
npm install -g pnpm
```

### 第二步：安装 Python

#### macOS
```bash
# 使用 Homebrew
brew install python@3.11

# 或使用 pyenv（推荐）
brew install pyenv
pyenv install 3.11.0
pyenv global 3.11.0
```

#### Windows
```bash
# 下载安装包：https://www.python.org/downloads/
# 或使用 winget
winget install Python.Python.3.11

# 安装时勾选 "Add Python to PATH"
```

#### Ubuntu/Debian
```bash
sudo apt update
sudo apt install python3.11 python3-pip python3-venv
```

### 第三步：安装 pnpm

```bash
npm install -g pnpm

# 验证安装
pnpm --version
```

### 第四步：克隆项目

```bash
git clone <your-repo-url>
cd cmdb
```

### 第五步：安装依赖

#### 前端依赖
```bash
# 在项目根目录
pnpm install
```

#### 后端依赖
```bash
cd backend

# 方式1：直接安装
pip install -r requirements.txt

# 方式2：使用虚拟环境（推荐）
python -m venv venv

# macOS/Linux
source venv/bin/activate

# Windows
.\venv\Scripts\activate

pip install -r requirements.txt

cd ..
```

### 第六步：配置环境变量（可选）

创建 `.env.local` 文件：
```bash
# 后端API地址（默认 http://localhost:8000）
NEXT_PUBLIC_API_URL=http://localhost:8000

# Python后端端口（默认 8000）
PYTHON_PORT=8000
```

### 第七步：启动服务

#### 方式一：分别启动（开发推荐）

**终端1 - 启动后端**
```bash
cd backend
python main.py
```

输出示例：
```
INFO:     Started server process [12345]
INFO:     Waiting for application startup.
✓ 已创建默认管理员账户: admin / admin123
✓ 已创建示例数据表：服务器、应用系统、账号密码
INFO:     Uvicorn running on http://0.0.0.0:8000
```

**终端2 - 启动前端**
```bash
# 项目根目录
pnpm dev
```

输出示例：
```
   ▲ Next.js 16.1.1
   - Local:        http://localhost:5000
   - Environments: .env.local

 ✓ Starting...
 ✓ Ready in 2.3s
```

#### 方式二：生产模式启动

```bash
# 构建
pnpm build

# 启动（会同时启动前后端）
pnpm start
```

### 第八步：访问系统

| 服务 | 地址 | 说明 |
|------|------|------|
| 前端页面 | http://localhost:5000 | 主界面 |
| API文档 | http://localhost:8000/docs | Swagger UI |
| API备用文档 | http://localhost:8000/redoc | ReDoc |

---

## 配置说明

### 后端配置

#### 数据库配置
项目使用 SQLite 数据库，无需额外配置：
- **数据库文件**: `backend/cmdb.db`
- **自动创建**: 首次启动时自动创建

#### 端口配置
修改 `backend/main.py`：
```python
if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PYTHON_PORT", "8000"))  # 修改默认端口
    uvicorn.run(app, host="0.0.0.0", port=port)
```

### 前端配置

#### API代理配置
修改 `src/app/api/proxy/route.ts`：
```typescript
const API_BASE_URL = 'http://localhost:8000';  // 后端地址
```

#### 前端端口配置
修改 `.env.local`：
```
PORT=5000
```

### AI 功能配置

1. 登录系统后访问 **系统管理 > AI配置**
2. 填写配置信息：

| 字段 | 说明 |
|------|------|
| AI提供商 | OpenAI / Azure / 自定义 |
| API Key | API密钥 |
| API Base URL | 自定义API地址（可选） |
| 模型 | 如 gpt-4, gpt-3.5-turbo |

3. 点击 **测试连接** 验证配置
4. 点击 **保存配置**
5. 开启 **启用AI助手**

---

## 项目结构

```
cmdb/
├── src/                    # 前端源码
│   ├── app/               # Next.js App Router
│   │   ├── api/           # API路由（代理）
│   │   ├── admin/         # 系统管理页面
│   │   ├── knowledge/     # 知识库页面
│   │   └── page.tsx       # 首页
│   ├── components/        # React组件
│   │   ├── ui/           # shadcn/ui组件
│   │   └── layout/       # 布局组件
│   └── lib/              # 工具库
│       ├── api.ts        # API封装
│       └── auth.ts       # 认证工具
│
├── backend/               # 后端源码
│   ├── main.py           # 入口文件
│   ├── database.py       # 数据库配置
│   ├── models.py         # 数据模型
│   ├── schemas.py        # Pydantic模型
│   ├── routers/          # API路由
│   │   ├── auth.py       # 认证
│   │   ├── cmdb.py       # CMDB核心
│   │   ├── ai.py         # AI接口
│   │   └── system.py     # 系统管理
│   ├── cmdb.db           # SQLite数据库
│   └── requirements.txt  # Python依赖
│
├── scripts/              # 部署脚本
│   ├── build.sh         # 构建脚本
│   └── start.sh         # 启动脚本
│
└── .coze                 # 部署配置
```

---

## 常见问题

### Q1: 端口被占用怎么办？

**查找占用进程：**
```bash
# macOS/Linux
lsof -i :5000
lsof -i :8000

# Windows
netstat -ano | findstr :5000
```

**终止进程：**
```bash
# macOS/Linux
kill -9 <PID>

# Windows
taskkill /PID <PID> /F
```

**或修改端口：**
- 前端：修改 `.env.local` 中的 `PORT`
- 后端：设置环境变量 `PYTHON_PORT=8001`

### Q2: 数据库在哪里？

数据库文件位于 `backend/cmdb.db`，是 SQLite 格式。

**查看数据：**
```bash
# 安装 sqlite3
# macOS: brew install sqlite
# Ubuntu: sudo apt install sqlite3

sqlite3 backend/cmdb.db
sqlite> .tables
sqlite> SELECT * FROM users;
```

**重置数据库：**
```bash
# 删除数据库文件，重启服务会自动创建
rm backend/cmdb.db
```

### Q3: 忘记管理员密码？

```bash
# 进入后端目录
cd backend

# 使用Python重置
python -c "
from database import SessionLocal
from models import User
from routers.auth import hash_password

db = SessionLocal()
user = db.query(User).filter(User.username == 'admin').first()
user.password_hash = hash_password('newpassword')
db.commit()
print('密码已重置为: newpassword')
"
```

### Q4: 前端无法连接后端？

1. **检查后端是否启动：**
   ```bash
   curl http://localhost:8000/
   # 应返回: {"message":"CMDB API v2.0",...}
   ```

2. **检查防火墙：**
   ```bash
   # macOS
   sudo pfctl -d
   
   # Ubuntu
   sudo ufw disable
   ```

3. **检查代理配置：**
   查看 `src/app/api/proxy/route.ts` 中的 `API_BASE_URL`

### Q5: Windows 下启动报错？

1. **使用 PowerShell 管理员模式**

2. **启用脚本执行：**
   ```powershell
   Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
   ```

3. **Python 路径问题：**
   ```powershell
   # 使用 py 命令
   py -m pip install -r backend/requirements.txt
   py backend/main.py
   ```

### Q6: 如何备份数据？

```bash
# 备份数据库
cp backend/cmdb.db backend/cmdb_backup_$(date +%Y%m%d).db

# 或导出SQL
sqlite3 backend/cmdb.db .dump > backup.sql
```

### Q7: 如何部署到服务器？

1. **使用 PM2 管理进程：**
   ```bash
   npm install -g pm2
   
   # 启动后端
   pm2 start "cd backend && python main.py" --name cmdb-api
   
   # 启动前端
   pm2 start "pnpm start" --name cmdb-web
   ```

2. **使用 Docker（推荐）：**
   ```dockerfile
   # Dockerfile 示例
   FROM node:20-alpine
   WORKDIR /app
   COPY . .
   RUN pnpm install
   RUN cd backend && pip install -r requirements.txt
   EXPOSE 5000 8000
   CMD ["sh", "-c", "cd backend && python main.py & pnpm start"]
   ```

### Q8: 如何更新系统？

```bash
# 拉取最新代码
git pull

# 更新前端依赖
pnpm install

# 更新后端依赖
cd backend && pip install -r requirements.txt

# 重启服务
```

### Q9: Docker 容器无法启动？

**检查日志：**
```bash
docker compose logs
```

**常见问题：**
```bash
# 1. 端口被占用
# 修改 .env 文件中的端口配置

# 2. 权限问题（Linux）
sudo chown -R $USER:$USER .

# 3. 重新构建
docker compose down -v
docker compose up -d --build --force-recreate
```

### Q10: Docker 如何更新系统？

```bash
# 1. 拉取最新代码
git pull

# 2. 重新构建并启动
docker compose down
docker compose up -d --build

# 3. 查看日志确认
docker compose logs -f
```

### Q11: 如何在 Docker 中执行命令？

```bash
# 进入后端容器
docker compose exec backend bash

# 进入前端容器
docker compose exec frontend sh

# 在容器中执行 Python 命令
docker compose exec backend python -c "
from database import SessionLocal
from models import User
from routers.auth import hash_password

db = SessionLocal()
user = db.query(User).filter(User.username == 'admin').first()
print(f'Admin found: {user.username}')
"
```

### Q12: Docker 部署如何配置反向代理？

使用 Nginx 反向代理：

```nginx
# /etc/nginx/sites-available/cmdb
server {
    listen 80;
    server_name your-domain.com;

    # 前端
    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # API
    location /api/ {
        proxy_pass http://localhost:8000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## 技术支持

如有问题，请提交 Issue 或联系开发团队。
