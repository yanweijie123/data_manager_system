# GIS监控平台增强功能规格说明书

## 一、背景与目标

### 1.1 项目背景
当前系统已具备基础的GIS监控功能（monitor模块），支持监控点管理、实时状态更新、WebSocket通信、地图可视化等能力。现需要在此基础上扩展以下功能：

1. **IoT感知设备数据集成** - 扩展现有监控点功能，支持多种IoT设备数据接入
2. **数据源管理模块** - 实现统一的数据源连接管理，支持多种数据库和API集成
3. **数据组织系统** - 构建树形结构的分组管理系统，支持拖拽排序

### 1.2 核心目标
- 建立统一的数据源管理框架，支持MySQL、PostgreSQL、SQL Server等主流关系型数据库
- 支持HTTP/HTTPS REST API数据源连接
- 实现树形分组管理，支持拖拽重排
- 与现有IoT监控功能无缝集成
- 提供连接池优化和自动重连机制

## 二、系统架构设计

### 2.1 技术栈
- **后端**: FastAPI (Python 3.8+)
- **前端**: Next.js 16 + React 18 + TypeScript
- **数据库**: SQLite (现有) + 外部数据源 (MySQL/PostgreSQL/SQL Server)
- **连接池**: SQLAlchemy + 数据库专用连接池
- **API框架**: Pydantic v2

### 2.2 模块架构

```
┌─────────────────────────────────────────────────────────┐
│                    前端展示层                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │ 监控主页    │  │ 数据源管理  │  │ 分组管理    │    │
│  └─────────────┘  └─────────────┘  └─────────────┘    │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│                    API网关层                            │
│  ┌─────────────────────────────────────────────────┐  │
│  │              /api/datasource/*                  │  │
│  │              /api/iot/*                         │  │
│  │              /api/groups/*                      │  │
│  └─────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│                    业务逻辑层                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │ 数据源服务   │  │ IoT服务     │  │ 分组服务    │    │
│  └─────────────┘  └─────────────┘  └─────────────┘    │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│                    数据访问层                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │ 本地数据库   │  │ 外部数据库   │  │ API客户端   │    │
│  └─────────────┘  └─────────────┘  └─────────────┘    │
└─────────────────────────────────────────────────────────┘
```

## 三、功能详细规格

### 3.1 数据源管理模块

#### 3.1.1 数据源类型支持
```typescript
type DataSourceType = 'mysql' | 'postgresql' | 'sqlserver' | 'http_api';

interface DataSource {
  id: number;
  name: string;                    // 数据源名称
  type: DataSourceType;           // 数据源类型
  host?: string;                  // 数据库主机
  port?: number;                  // 数据库端口
  database?: string;              // 数据库名称
  username?: string;              // 用户名（加密存储）
  password?: string;              // 密码（加密存储）
  api_url?: string;               // API地址（HTTP类型使用）
  api_key?: string;               // API密钥（HTTP类型使用）
  headers?: Record<string, string>; // 自定义请求头
  connection_timeout: number;     // 连接超时时间(秒)
  query_timeout: number;          // 查询超时时间(秒)
  pool_size: number;              // 连接池大小
  max_overflow: number;          // 最大溢出连接数
  status: 'active' | 'inactive' | 'error';
  last_test_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}
```

#### 3.1.2 数据源连接功能
**需求: 数据源连接管理**
- 系统 SHALL 提供创建、编辑、删除数据源配置的功能
- 系统 SHALL 支持测试数据库连接的功能
- 系统 SHALL 提供连接状态实时监控

**场景: 创建MySQL数据源**
- **WHEN** 用户点击"新建数据源"按钮
- **AND** 选择数据源类型为"MySQL"
- **THEN** 系统 SHALL 显示MySQL专用配置表单（主机、端口、数据库名、用户名、密码）
- **AND** 系统 SHALL 验证必填字段
- **WHEN** 用户填写完配置并点击"测试连接"
- **THEN** 系统 SHALL 尝试建立数据库连接
- **AND** 如果连接成功，显示绿色成功提示
- **AND** 如果连接失败，显示红色错误信息和失败原因
- **WHEN** 用户点击"保存"
- **THEN** 系统 SHALL 将配置加密存储到数据库
- **AND** 系统 SHALL 显示保存成功提示

#### 3.1.3 HTTP/HTTPS API连接
**需求: REST API集成**
- 系统 SHALL 支持配置HTTP/HTTPS端点
- 系统 SHALL 支持自定义请求头和认证信息
- 系统 SHALL 支持GET/POST请求方法
- 系统 SHALL 支持配置轮询间隔

**场景: 配置HTTP API数据源**
- **WHEN** 用户选择数据源类型为"HTTP API"
- **THEN** 系统 SHALL 显示API配置表单（URL、认证方式、请求头、轮询间隔）
- **WHEN** 用户配置完API端点并点击"测试"
- **THEN** 系统 SHALL 发送测试请求到指定URL
- **AND** 显示响应状态码和返回数据预览

#### 3.1.4 连接池管理
**需求: 连接池优化**
- 系统 SHALL 为每个数据源维护独立的连接池
- 系统 SHALL 支持配置连接池大小（默认10）
- 系统 SHALL 支持配置最大溢出连接数（默认20）
- 系统 SHALL 实现连接超时和查询超时控制
- 系统 SHALL 实现自动重连机制（失败后每30秒重试一次）

**需求: 连接状态监控**
- 系统 SHALL 实时显示每个数据源的连接状态
- 系统 SHALL 记录最后成功连接时间
- 系统 SHALL 记录连接错误信息
- 系统 SHALL 在连接恢复时自动移除错误状态

### 3.2 IoT感知设备数据集成

#### 3.2.1 设备数据类型扩展
```typescript
interface IoTDevice {
  id: number;
  name: string;
  code: string;                      // 设备编码
  device_type: 'camera' | 'sensor' | 'gateway' | 'actuator';
  data_source_id: number;           // 关联的数据源ID
  data_table_id?: number;           // 关联的数据表ID（用于存储设备数据）
  parameters: {                      // 设备特定参数
    protocol?: 'mqtt' | 'http' | 'modbus' | 'opcua';
    topic?: string;                 // MQTT主题
    interval?: number;              // 数据采集间隔(秒)
    format?: string;                // 数据格式
  };
  status: 'online' | 'offline' | 'warning' | 'error';
  last_data_at: string | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}
```

#### 3.2.2 设备数据采集
**需求: 实时数据采集**
- 系统 SHALL 支持从已配置的数据源定时采集设备数据
- 系统 SHALL 支持MQTT协议订阅设备主题
- 系统 SHALL 支持HTTP轮询方式采集数据
- 系统 SHALL 将采集的数据存储到指定数据表

**场景: 配置设备数据采集**
- **WHEN** 用户选择已配置的数据源
- **AND** 配置设备采集参数（协议、主题、间隔）
- **THEN** 系统 SHALL 根据配置自动建立数据采集任务
- **WHEN** 设备有数据上报
- **THEN** 系统 SHALL 解析数据并写入关联数据表
- **AND** 系统 SHALL 更新设备状态为"online"
- **WHEN** 设备超过配置时间无数据
- **THEN** 系统 SHALL 更新设备状态为"offline"
- **AND** 系统 SHALL 生成离线告警

### 3.3 数据组织系统（树形分组）

#### 3.3.1 分组数据结构
```typescript
interface DataGroup {
  id: number;
  name: string;
  parent_id: number | null;         // 父分组ID，null表示根分组
  type: 'datasource' | 'device' | 'folder';  // 分组类型
  icon?: string;                    // 分组图标
  order: number;                   // 排序序号
  expanded: boolean;               // 是否展开（前端状态）
  children?: DataGroup[];          // 子分组
  created_at: string;
  updated_at: string;
}
```

#### 3.3.2 树形分组管理
**需求: 分组CRUD操作**
- 系统 SHALL 支持创建子分组
- 系统 SHALL 支持重命名分组
- 系统 SHALL 支持删除分组（需确认，包含子分组时一并删除）
- 系统 SHALL 支持调整分组顺序

**需求: 拖拽重排**
- 系统 SHALL 支持拖拽分组到其他分组下（成为子节点）
- 系统 SHALL 支持拖拽分组到同级不同位置（排序）
- 系统 SHALL 在拖拽时显示放置预览
- 系统 SHALL 在拖拽释放后自动保存新结构

**场景: 拖拽重排分组**
- **WHEN** 用户拖拽分组A
- **THEN** 系统 SHALL 高亮可放置的目标位置
- **WHEN** 用户将A拖拽到B上方
- **THEN** 系统 SHALL 显示排序预览（实线表示排序位置，虚线框表示嵌套位置）
- **WHEN** 用户释放鼠标
- **THEN** 系统 SHALL 调用API更新分组顺序
- **AND** 如果API失败，显示错误提示并回滚UI状态

**需求: 搜索和过滤**
- 系统 SHALL 支持在树中搜索分组名称
- 系统 SHALL 支持按类型过滤分组
- 系统 SHALL 高亮匹配搜索条件的分组
- 系统 SHALL 自动展开包含匹配结果的父分组

### 3.4 数据源与设备集成

#### 3.4.1 统一数据访问接口
**需求: 数据查询接口**
- 系统 SHALL 提供统一的数据查询API
- 系统 SHALL 支持跨数据源的数据查询
- 系统 SHALL 支持分页、排序、过滤

```typescript
interface DataQueryRequest {
  data_source_id: number;
  table_name?: string;
  api_endpoint?: string;
  filters?: {
    field: string;
    operator: 'eq' | 'ne' | 'gt' | 'lt' | 'like' | 'in';
    value: any;
  }[];
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

interface DataQueryResponse {
  data: any[];
  total: number;
  page: number;
  page_size: number;
}
```

## 四、API接口设计

### 4.1 数据源管理API
```
POST   /api/datasources           - 创建数据源
GET    /api/datasources           - 获取数据源列表
GET    /api/datasources/{id}      - 获取数据源详情
PUT    /api/datasources/{id}      - 更新数据源
DELETE /api/datasources/{id}      - 删除数据源
POST   /api/datasources/{id}/test - 测试数据源连接
GET    /api/datasources/{id}/status - 获取连接状态
POST   /api/datasources/{id}/reconnect - 重新连接
```

### 4.2 设备管理API
```
POST   /api/iot/devices           - 创建设备
GET    /api/iot/devices            - 获取设备列表
GET    /api/iot/devices/{id}      - 获取设备详情
PUT    /api/iot/devices/{id}      - 更新设备
DELETE /api/iot/devices/{id}      - 删除设备
POST   /api/iot/devices/{id}/data - 上报设备数据
GET    /api/iot/devices/{id}/data - 获取设备历史数据
```

### 4.3 分组管理API
```
POST   /api/groups                - 创建分组
GET    /api/groups                - 获取分组树
GET    /api/groups/{id}           - 获取分组详情
PUT    /api/groups/{id}            - 更新分组
DELETE /api/groups/{id}           - 删除分组
PUT    /api/groups/reorder         - 批量更新分组顺序
```

### 4.4 数据查询API
```
POST   /api/data/query            - 执行跨数据源查询
GET    /api/data/tables/{source_id} - 获取数据源表列表
GET    /api/data/schema/{source_id}/{table} - 获取表结构
```

## 五、数据库设计

### 5.1 新增数据表

#### 数据源配置表 (data_sources)
```sql
CREATE TABLE data_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE,
    type VARCHAR(20) NOT NULL,  -- mysql/postgresql/sqlserver/http_api
    host VARCHAR(255),
    port INTEGER,
    database_name VARCHAR(100),
    username VARCHAR(100),
    encrypted_password TEXT,      -- AES加密存储
    api_url TEXT,
    api_key TEXT,
    headers TEXT,                  -- JSON
    connection_timeout INTEGER DEFAULT 30,
    query_timeout INTEGER DEFAULT 60,
    pool_size INTEGER DEFAULT 10,
    max_overflow INTEGER DEFAULT 20,
    status VARCHAR(20) DEFAULT 'inactive',
    last_test_at DATETIME,
    last_error TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

#### IoT设备表 (iot_devices)
```sql
CREATE TABLE iot_devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(100) NOT NULL UNIQUE,
    device_type VARCHAR(20) NOT NULL,
    data_source_id INTEGER REFERENCES data_sources(id),
    data_table_id INTEGER REFERENCES cmdb_tables(id),
    parameters TEXT,              -- JSON
    status VARCHAR(20) DEFAULT 'offline',
    last_data_at DATETIME,
    metadata TEXT,                -- JSON
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

#### 分组表 (data_groups)
```sql
CREATE TABLE data_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL,
    parent_id INTEGER REFERENCES data_groups(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL DEFAULT 'folder',
    icon VARCHAR(50),
    "order" INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

#### 设备数据记录表 (device_data)
```sql
CREATE TABLE device_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id INTEGER NOT NULL REFERENCES iot_devices(id) ON DELETE CASCADE,
    data JSON NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_device_data_device_timestamp ON device_data(device_id, timestamp);
```

## 六、安全设计

### 6.1 凭据管理
- 所有数据库密码使用AES-256加密存储
- API密钥支持加密存储
- 敏感信息不在日志中输出
- 前端不存储明文密码

### 6.2 访问控制
- 数据源配置仅管理员可管理
- 设备数据按分组授权访问
- API请求需携带认证Token

### 6.3 连接安全
- 支持SSL/TLS加密连接（MySQL、PostgreSQL）
- 证书验证可选
- HTTP API支持HTTPS

## 七、性能优化

### 7.1 连接池配置
```python
# 每个数据源独立连接池
pool_config = {
    "pool_size": 10,           # 基础连接数
    "max_overflow": 20,        # 最大溢出数
    "pool_timeout": 30,        # 获取连接超时
    "pool_recycle": 3600,      # 连接回收时间(秒)
    "pool_pre_ping": True,      # 连接前检测
}
```

### 7.2 缓存策略
- 数据源表结构缓存：5分钟
- 查询结果缓存：按配置（默认不缓存）
- 分组树缓存：实时更新

### 7.3 并发控制
- 最大并发查询数：50
- 单查询最大执行时间：60秒
- 连接建立超时：30秒

## 八、影响范围

### 8.1 受影响的现有文件
- `backend/main.py` - 添加新路由
- `backend/models.py` - 添加新数据模型
- `backend/schemas.py` - 添加新Schema定义
- `backend/routers/` - 新增路由模块
- `src/lib/api.ts` - 添加新的API客户端函数
- `src/app/monitor/page.tsx` - 扩展监控页面功能

### 8.2 新增文件
- `backend/routers/datasources.py` - 数据源管理路由
- `backend/routers/iot.py` - IoT设备管理路由
- `backend/routers/groups.py` - 分组管理路由
- `backend/services/datasource_service.py` - 数据源业务逻辑
- `backend/services/iot_service.py` - IoT业务逻辑
- `src/app/admin/datasource/page.tsx` - 数据源管理页面
- `src/app/admin/iot/page.tsx` - IoT设备管理页面
- `src/components/datasource/*` - 数据源相关组件
- `src/components/iot/*` - IoT相关组件

## 九、测试计划

### 9.1 单元测试
- 数据源连接测试（每种类型）
- 分组CRUD测试
- 设备数据采集测试

### 9.2 集成测试
- 端到端数据查询流程
- 多数据源联合查询
- 设备数据自动采集流程

### 9.3 性能测试
- 连接池并发压力测试
- 大数据量查询性能
- 长连接稳定性

## 十、部署要求

### 10.1 环境依赖
- Python 3.8+
- Node.js 18+
- MySQL客户端库（可选）
- PostgreSQL客户端库（可选）

### 10.2 配置项
```yaml
# .env.local
DATASOURCE_POOL_SIZE=10
DATASOURCE_MAX_OVERFLOW=20
DATASOURCE_CONNECTION_TIMEOUT=30
DATASOURCE_QUERY_TIMEOUT=60
IOT_DATA_RETENTION_DAYS=30
```
