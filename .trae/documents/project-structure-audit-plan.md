# 项目全面结构检查与修复计划

## 概述

基于 Karpathy Guidelines 对项目进行全面审查，共发现 **93个问题**（后端57个，前端36个）。按照"先修复致命问题，再修复严重问题"的原则，制定以下修复计划。

## 修复优先级定义

- **P0 致命**: 运行时必崩，功能完全不可用
- **P1 严重**: 安全漏洞、数据错误、核心功能失效
- **P2 中等**: 逻辑错误、体验问题、代码质量

---

## 阶段1: 修复致命错误 (P0)

### 任务1.1: 修复 sql.py 导入错误
- **文件**: `backend/routers/sql.py:11`
- **问题**: `from routers.auth import get_current_admin_user` 但 auth.py 中只有 `get_current_user`
- **修复**: 改为 `from routers.auth import get_current_user`，或在 auth.py 中添加 `get_current_admin_user`
- **验证**: Python import 无报错

### 任务1.2: 修复 sql.py 访问不存在的属性 data_source.password
- **文件**: `backend/routers/sql.py:79-80, 150-151`
- **问题**: DataSource 模型中字段名是 `encrypted_password`，但 sql.py 使用 `data_source.password`
- **修复**: 改为 `data_source.encrypted_password`，并使用 `decrypt_password` 解密后使用
- **验证**: SQL终端可正常连接数据源

### 任务1.3: 修复 sensors.py 中 db.func.count 用法错误
- **文件**: `backend/routers/sensors.py:95`
- **问题**: `db.func.count(Sensor.id)` 中 `db` 是 Session 对象，没有 `func` 属性
- **修复**: 添加 `from sqlalchemy import func`，改用 `func.count(Sensor.id)`
- **验证**: `/api/sensors/statistics` 端点正常返回

### 任务1.4: 修复 protocol/page.tsx 使用原生 fetch 绕过代理
- **文件**: `src/app/admin/protocol/page.tsx`
- **问题**: 所有API调用使用 `fetch('/api/protocols')` 而非 `protocolApi`，绕过认证和代理
- **修复**: 替换为 `protocolApi` 调用，移除本地重复的 Protocol 接口定义
- **验证**: 协议管理页面可正常加载和操作

### 任务1.5: 修复 sensor/page.tsx 使用原生 fetch 绕过代理
- **文件**: `src/app/admin/sensor/page.tsx`
- **问题**: 同任务1.4，所有API调用绕过代理和认证
- **修复**: 替换为 `sensorApi` 调用，移除本地重复的 Sensor/Protocol 接口
- **验证**: 传感器管理页面可正常加载和操作

---

## 阶段2: 修复严重问题 (P1)

### 任务2.1: 修复主题 CSS 变量名不一致
- **文件**: `src/components/layout/main-layout.tsx:135-137` vs `src/app/admin/page.tsx:204-206`
- **问题**: main-layout 设置 `--theme-primary`，admin/page 设置 `--primary`，两处变量名不同
- **修复**: 统一使用 `--primary` 系列变量名（与 globals.css 中的 CSS 变量一致）
- **验证**: 主题切换后颜色正确生效

### 任务2.2: 修复 API 返回值风格不一致
- **文件**: `src/lib/api.ts`
- **问题**: 旧API（cmdbApi等）返回 AxiosResponse，新API（datasourceApi等）返回解包数据
- **修复**: 统一所有API函数返回 `res.data`（解包后的数据），更新所有调用方
- **验证**: 所有API调用方无需 `.data` 取值

### 任务2.3: 添加 401 响应拦截器
- **文件**: `src/lib/api.ts`
- **问题**: 缺少响应拦截器，token过期时不会自动跳转登录页
- **修复**: 添加 axios 响应拦截器，401时清除token并跳转登录页
- **验证**: token过期后自动跳转到登录页

### 任务2.4: 修复编辑时丢失 JSON 字段数据
- **文件**: `src/app/admin/protocol/page.tsx`, `src/app/admin/sensor/page.tsx`
- **问题**: 编辑时 config/spec_document/parameters/metadata 始终设为空JSON
- **修复**: 打开编辑对话框时加载实际数据
- **验证**: 编辑后保存不丢失原有配置数据

### 任务2.5: 修复空字典 JSON 序列化问题
- **文件**: `backend/routers/iot.py:72-74`, `backend/routers/sensors.py:121-123`, `backend/routers/protocols.py:85-88`
- **问题**: `if update_data["parameters"]` 中空字典 `{}` 是 falsy，不会触发 json.dumps
- **修复**: 改为 `if "parameters" in update_data and update_data["parameters"] is not None`
- **验证**: 可以将 JSON 字段清空为 `{}`

### 任务2.6: 修复数据库连接字符串密码未转义
- **文件**: `backend/routers/datasources.py:53`, `backend/routers/sql.py:88-92`
- **问题**: 密码包含特殊字符时破坏连接字符串
- **修复**: 使用 `urllib.parse.quote_plus` 转义密码
- **验证**: 密码含 `@:/` 等字符时可正常连接

---

## 阶段3: 修复中等问题 (P2)

### 任务3.1: 修复 admin/page.tsx 默认Tab不匹配
- **文件**: `src/app/admin/page.tsx:50`
- **问题**: 默认Tab是 'users'，但UI第一个Tab是 'datamanage'
- **修复**: 改为默认 'datamanage'

### 任务3.2: 修复 admin/page.tsx 使用 alert() 而非 toast
- **文件**: `src/app/admin/page.tsx:133, 136, 232`
- **问题**: 使用原生 alert()，与其他页面风格不一致
- **修复**: 替换为 toast.success/toast.error

### 任务3.3: 修复 sql/page.tsx localStorage 解析缺少异常处理
- **文件**: `src/app/admin/sql/page.tsx:95-103`
- **问题**: JSON.parse 可能抛出异常导致页面崩溃
- **修复**: 添加 try-catch 包裹

### 任务3.4: 修复 datasource/page.tsx 统计图表除零风险
- **文件**: `src/app/admin/datasource/page.tsx:503`
- **问题**: stats.total 为 0 时产生 NaN
- **修复**: 添加 `Math.max(stats.total, 1)` 保护

### 任务3.5: 修复 main-layout.tsx 顶部栏标题不匹配管理子页面
- **文件**: `src/components/layout/main-layout.tsx:432`
- **问题**: 子页面路径时标题显示"个人知识管理系统"
- **修复**: 添加管理子页面的标题映射

### 任务3.6: 移除未使用的导入
- **文件**: 多个前端文件
- **问题**: 未使用的导入（Key, Filter, CheckCircle, X 等）
- **修复**: 移除未使用的导入

### 任务3.7: 修复 main-layout.tsx Logo 轮询效率低下
- **文件**: `src/components/layout/main-layout.tsx:173`
- **问题**: 每500ms轮询localStorage检查Logo变化
- **修复**: 移除轮询，仅依赖 storage 事件监听

### 任务3.8: 修复 iot/page.tsx 布局溢出
- **文件**: `src/app/admin/iot/page.tsx:264`
- **问题**: 在MainLayout内使用 h-screen 导致双重滚动条
- **修复**: 改为 h-full 或移除固定高度

---

## 阶段4: 最终验证

### 任务4.1: TypeScript 检查
- 运行 `npx tsc --noEmit` 确保无类型错误

### 任务4.2: 功能验证
- 数据源管理页面可正常加载、创建、编辑、删除
- 协议管理页面可正常加载和操作
- 传感器管理页面可正常加载和操作
- SQL终端可选择数据源并执行查询
- 主题切换功能正常生效
- 物联管理菜单正确显示

---

## 不在本次修复范围内的问题

以下问题需要更大范围的架构改动，建议后续单独处理：

1. 安全漏洞（#6-#13）- 需要架构级安全审计
2. 路由注册缺失（#14-#15 assets/relations）- 需要先创建对应模型
3. 数据库模型优化（#27-#32）- 需要数据库迁移
4. Token管理改进（#53）- 需要引入Redis
5. 弃用API替换（#45-#47）- 低优先级
6. 缺少response_model注解（#52）- 逐步补充
