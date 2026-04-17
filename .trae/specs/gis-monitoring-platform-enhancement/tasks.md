# GIS监控平台增强功能任务清单

## 第一阶段：数据库和模型层（后端基础）

### 任务1.1: 创建数据源相关数据库表和模型
- [x] 在 `backend/models.py` 中添加 DataSource 模型类
- [x] 在 `backend/models.py` 中添加 IoTDevice 模型类
- [x] 在 `backend/models.py` 中添加 DataGroup 模型类
- [x] 在 `backend/models.py` 中添加 DeviceData 模型类
- [x] 运行数据库迁移创建新表

### 任务1.2: 创建数据源相关Schema定义
- [x] 在 `backend/schemas.py` 中添加 DataSourceSchema (创建/更新/响应)
- [x] 在 `backend/schemas.py` 中添加 IoTDeviceSchema
- [x] 在 `backend/schemas.py` 中添加 DataGroupSchema
- [x] 在 `backend/schemas.py` 中添加 DataQuerySchema

## 第二阶段：后端API路由开发

### 任务2.1: 数据源管理API
- [x] 创建 `backend/routers/datasources.py` 路由文件
- [x] 实现 POST `/api/datasources` - 创建数据源
- [x] 实现 GET `/api/datasources` - 获取数据源列表
- [x] 实现 GET `/api/datasources/{id}` - 获取数据源详情
- [x] 实现 PUT `/api/datasources/{id}` - 更新数据源
- [x] 实现 DELETE `/api/datasources/{id}` - 删除数据源
- [x] 实现 POST `/api/datasources/{id}/test` - 测试连接
- [x] 实现 GET `/api/datasources/{id}/status` - 获取连接状态
- [x] 实现 POST `/api/datasources/{id}/reconnect` - 重新连接
- [x] 在 `backend/main.py` 中注册数据源路由

### 任务2.2: IoT设备管理API
- [x] 创建 `backend/routers/iot.py` 路由文件
- [x] 实现设备CRUD API端点
- [x] 实现设备数据上报API
- [x] 实现设备历史数据查询API
- [x] 在 `backend/main.py` 中注册IoT路由

### 任务2.3: 分组管理API
- [x] 创建 `backend/routers/groups.py` 路由文件
- [x] 实现分组树形结构API
- [x] 实现分组CRUD操作
- [x] 实现分组排序更新API
- [x] 在 `backend/main.py` 中注册分组路由

## 第三阶段：前端API客户端

### 任务3.1: 扩展API类型定义
- [x] 在 `src/lib/api.ts` 中添加 DataSource 相关类型
- [x] 在 `src/lib/api.ts` 中添加 IoTDevice 相关类型
- [x] 在 `src/lib/api.ts` 中添加 DataGroup 相关类型
- [x] 在 `src/lib/api.ts` 中添加数据源API函数

### 任务3.2: 创建数据源管理页面
- [x] 创建 `src/app/admin/datasource/page.tsx` 页面
- [x] 实现数据源列表展示组件
- [x] 实现数据源创建/编辑对话框
- [x] 实现数据源连接测试功能
- [x] 实现数据源删除确认对话框

### 任务3.3: 创建IoT设备管理页面
- [x] 创建 `src/app/admin/iot/page.tsx` 页面
- [x] 实现设备列表展示组件
- [x] 实现设备创建/编辑对话框
- [x] 实现设备数据预览组件

### 任务3.4: 创建分组管理组件
- [x] 创建树形分组组件 `src/components/datasource/group-tree.tsx`
- [x] 实现分组拖拽排序功能
- [x] 实现分组搜索和过滤功能

## 第四阶段：UI组件和集成

### 任务4.1: 数据源表单组件
- [x] 创建通用数据源配置表单组件
- [x] 实现MySQL配置表单
- [x] 实现PostgreSQL配置表单
- [x] 实现SQL Server配置表单
- [x] 实现HTTP API配置表单

### 任务4.2: 监控页面增强
- [ ] 在监控页面添加入口到数据源管理
- [ ] 在监控页面添加入口到IoT设备管理
- [ ] 集成设备数据到GIS地图展示

## 第五阶段：测试和文档

### 任务5.1: 后端单元测试
- [ ] 为数据源服务编写单元测试
- [ ] 为IoT服务编写单元测试
- [ ] 为分组服务编写单元测试

### 任务5.2: API集成测试
- [ ] 测试数据源CRUD API
- [ ] 测试设备CRUD API
- [ ] 测试分组管理API
- [ ] 测试跨数据源查询功能

## 任务依赖关系

```
[1.1] --> [1.2] --> [2.1] --> [3.1] --> [3.2] --> [4.1] --> [5.1]
              │           │          │
              │           │          └──────> [3.3] --> [4.3] --> [5.1]
              │           │
              │           └──────> [2.2] --> [3.1] --> [3.4] --> [4.2] --> [5.2]
              │
              └──────> [2.3] --> [3.1] ----------------> [5.2]
```

## 优先级说明

**P0 (最高)**: 数据源基础CRUD + 连接测试 ✅ 已完成
**P1 (高)**: 分组管理 + 基础IoT设备 ✅ 已完成
**P2 (中)**: 设备数据采集 + 前端页面 ✅ 已完成
**P3 (低)**: 高级功能和优化 ⏳ 待完成
