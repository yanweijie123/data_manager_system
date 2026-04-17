# 项目Bug修复计划

## 项目概述

这是一个CMDB（配置管理数据库）系统，包含：
- **前端**: Next.js 16 + React 19 + TypeScript + Tailwind CSS
- **后端**: FastAPI + SQLite + SQLAlchemy
- **功能模块**: 数据表管理、字段管理、记录管理、自定义函数、用户认证、系统配置、监控等

## 已修复的Bug

### 1. ✅ schemas.py 重复字段定义
- **文件**: `backend/schemas.py`
- **问题**: `TableUpdate` 类中有重复的字段定义（icon、description、order 各出现两次）
- **状态**: 已修复

### 2. ✅ main.py 特殊字符编码问题
- **文件**: `backend/main.py`
- **问题**: 使用 `✓` 特殊字符导致 Windows 控制台编码错误
- **状态**: 已修复（替换为 `[OK]`）

### 3. ✅ 分组获取条件不一致
- **文件**: `src/app/page.tsx`
- **问题**: 数据表清单页面和分组管理页面获取分组的条件不一致
- **状态**: 已修复

## 待修复的Bug

### 4. 🔴 后端API缺少function_id字段保存
- **文件**: `backend/routers/cmdb.py`
- **位置**: `create_field` 函数（约第192-207行）
- **问题**: 创建字段时没有保存 `function_id` 字段
- **影响**: 函数类型字段无法正常工作
- **修复方案**: 在 `CMDBField` 创建时添加 `function_id=field_data.function_id`

### 5. 🔴 Pydantic v2 兼容性问题
- **文件**: `backend/routers/auth.py`
- **位置**: 第110行
- **问题**: 使用了 Pydantic v1 的 `from_orm` 方法，在 Pydantic v2 中已被弃用
- **影响**: 可能导致登录响应出错
- **修复方案**: 将 `UserResponse.from_orm(user)` 改为 `UserResponse.model_validate(user)`

### 6. 🟡 前端API代理本地开发问题
- **文件**: `src/app/api/proxy/route.ts`
- **位置**: 第3行
- **问题**: `API_BASE_URL` 默认值是 `http://backend:8000`，本地开发时无法连接
- **影响**: 本地开发需要手动设置环境变量
- **修复方案**: 将默认值改为 `http://localhost:8000`

### 7. 🟡 前端useEffect依赖问题
- **文件**: `src/app/admin/page.tsx`
- **位置**: 第37-44行
- **问题**: `useEffect` 依赖了 `activeTab` 和 `router`，但 `fetchData` 函数在每次渲染时都会重新创建，可能导致不必要的请求
- **影响**: 可能导致性能问题和重复请求
- **修复方案**: 使用 `useCallback` 包装 `fetchData` 函数

### 8. 🟡 函数执行安全风险
- **文件**: `backend/routers/functions.py` 和 `backend/routers/cmdb.py`
- **问题**: 使用 `exec()` 执行用户自定义代码，存在安全风险
- **影响**: 恶意代码可能被执行
- **修复方案**: 
  - 已有部分安全措施（SAFE_BUILTINS）
  - 建议添加更多限制（如禁止文件操作、网络请求等）

### 9. 🟢 Token存储问题
- **文件**: `backend/routers/auth.py`
- **位置**: 第28行
- **问题**: 使用内存存储 token（`tokens_db = {}`），服务重启后所有用户需要重新登录
- **影响**: 服务重启后用户体验下降
- **修复方案**: 
  - 短期：可接受（开发环境）
  - 长期：建议使用 Redis 或数据库存储

### 10. 🟢 前端函数页面变量说明不准确
- **文件**: `src/app/functions/page.tsx`
- **位置**: 第362-375行
- **问题**: 变量说明中写的是 `assets`，但实际应该是 `records`
- **影响**: 用户可能困惑
- **修复方案**: 更新说明文字

## 实施步骤

### 步骤1：修复高优先级Bug（🔴）
1. 修复 `cmdb.py` 中 `function_id` 字段保存问题
2. 修复 `auth.py` 中 Pydantic v2 兼容性问题

### 步骤2：修复中优先级Bug（🟡）
1. 修复前端API代理默认地址
2. 优化前端useEffect依赖
3. 评估函数执行安全风险

### 步骤3：修复低优先级Bug（🟢）
1. 更新前端函数页面变量说明
2. 评估Token存储方案

## 验收标准

- [ ] 所有高优先级Bug已修复
- [ ] TypeScript类型检查通过
- [ ] 后端服务器正常启动
- [ ] 前端页面正常加载
- [ ] 基本功能测试通过
