# CMDB 配置管理数据库系统

一个类似 Notion 的配置管理数据库系统，支持自定义数据表、字段类型、字段关联、函数提醒等功能。

## ✨ 功能特性

- 📊 **自定义数据表** - 灵活创建各种资产管理表
- 🔗 **字段关联** - 支持表之间的关联关系
- 📈 **关系图可视化** - 直观展示数据关联
- 🤖 **AI 助手** - 智能对话辅助操作
- 📚 **知识库** - 文档管理与编辑
- ⚡ **自定义函数** - 扩展自动化操作
- 🔔 **提醒功能** - 重要事项及时通知
- 🎨 **现代 UI** - 基于 shadcn/ui 的精美界面

## 🚀 快速开始

### 方式一：Docker 部署（推荐）

```bash
# 1. 克隆项目
git clone <your-repo-url>
cd cmdb

# 2. 启动服务
docker compose up -d

# 3. 查看状态
docker compose ps
```

### 方式二：本地开发

**macOS/Linux:**
```bash
./start-local.sh
```

**Windows:**
```bash
start-local.bat
```

### 方式三：手动启动

```bash
# 1. 安装依赖
pnpm install
pip install -r backend/requirements.txt

# 2. 启动后端（终端1）
cd backend && python main.py

# 3. 启动前端（终端2）
pnpm dev
```

### 访问地址

| 服务 | 地址 |
|------|------|
| 前端页面 | http://localhost:5000 |
| API 文档 | http://localhost:8000/docs |

### 默认账户

- 用户名: `admin`
- 密码: `admin123`

## 📖 详细文档

完整的部署和配置教程请查看：[部署教程](./docs/DEPLOY.md)

## 🛠️ 技术栈

### 前端
- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS 4
- shadcn/ui

### 后端
- Python 3.9+
- FastAPI
- SQLAlchemy
- SQLite

## 📁 项目结构

```
cmdb/
├── src/                    # 前端源码
│   ├── app/               # 页面路由
│   ├── components/        # 组件
│   └── lib/               # 工具库
│
├── backend/               # 后端源码
│   ├── main.py           # 入口
│   ├── routers/          # API 路由
│   ├── models.py         # 数据模型
│   └── cmdb.db           # SQLite 数据库
│
├── docs/                  # 文档
│   └── DEPLOY.md         # 部署教程
│
├── docker-compose.yml    # Docker 编排
├── Dockerfile            # 前端镜像
└── backend/Dockerfile    # 后端镜像
```

## 📋 环境要求

### Docker 部署
| 软件 | 版本 |
|------|------|
| Docker | >= 20.x |
| Docker Compose | >= 2.x |

### 本地开发
| 软件 | 版本 |
|------|------|
| Node.js | >= 18.x |
| pnpm | >= 8.x |
| Python | >= 3.9 |

## 🔧 配置

### 环境变量

创建 `.env.local` 文件：
```bash
# 后端地址
NEXT_PUBLIC_API_URL=http://localhost:8000

# 后端端口
PYTHON_PORT=8000
```

### AI 配置

1. 登录系统 → 系统管理 → AI配置
2. 填写 API Key 和模型信息
3. 测试连接并保存

## 📝 常用命令

### Docker
```bash
docker compose up -d        # 启动
docker compose down         # 停止
docker compose logs -f      # 查看日志
docker compose restart      # 重启
```

### 本地开发
```bash
pnpm dev                    # 开发
pnpm build                  # 构建
pnpm start                  # 生产运行
npx tsc --noEmit            # 类型检查
```

## 📄 License

MIT
