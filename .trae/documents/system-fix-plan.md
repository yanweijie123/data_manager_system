# 系统功能异常修复计划

## 概述

本次修复计划针对系统存在的数据加载失败、SQL终端功能异常、目录结构错误等问题进行全面排查与修复。

---

## 一、仓库研究结论

### 1.1 当前系统架构

**前端技术栈**:
- Next.js 16 (App Router)
- React 18
- TypeScript
- Tailwind CSS 4
- shadcn/ui 组件库
- Lucide 图标库

**后端技术栈**:
- FastAPI
- SQLAlchemy 2.0
- Pydantic 2.0
- SQLite/PostgreSQL/MySQL

### 1.2 已发现的问题

#### 问题1: SQL终端API端点错误
**位置**: `src/app/admin/sql/page.tsx:109`
- 当前调用: `fetch('/api/sql/execute')`
- 应该调用: `/api/sql/execute` (通过api.ts中的api代理)
- 错误响应: `<!DOCTYPE ...>` HTML页面 (404)

#### 问题2: SQL终端缺少数据源选择
**位置**: `src/app/admin/sql/page.tsx`
- 当前没有数据源选择UI
- executeQuery没有检查data_source_id
- 需要添加数据源列表获取和选择功能

#### 问题3: 缺少sqlApi定义
**位置**: `src/lib/api.ts`
- 没有定义sqlApi
- 需要添加完整的SQL终端API接口

#### 问题4: 菜单结构需要调整
**位置**: `src/components/layout/main-layout.tsx`
- 当前所有物联相关功能都在"数据管理"菜单下
- 需要调整为独立的"物联管理"菜单

---

## 二、修复模块和文件

### 2.1 数据加载功能修复

| 文件 | 修改内容 |
|------|----------|
| `src/app/admin/datasource/page.tsx` | 添加加载状态和更好的错误处理 |
| `src/app/admin/protocol/page.tsx` | 添加加载状态和更好的错误处理 |
| `src/app/admin/sensor/page.tsx` | 添加加载状态和更好的错误处理 |
| `src/app/admin/iot/page.tsx` | 添加加载状态和更好的错误处理 |

### 2.2 SQL终端功能修复

| 文件 | 修改内容 |
|------|----------|
| `src/lib/api.ts` | 添加sqlApi定义 |
| `src/app/admin/sql/page.tsx` | 完整重写，添加数据源选择、错误处理、语法验证 |

### 2.3 目录结构与权限管理

| 文件 | 修改内容 |
|------|----------|
| `src/components/layout/main-layout.tsx` | 调整菜单结构，添加物联管理菜单 |
| `src/components/layout/main-layout.tsx` | 添加菜单权限控制基础架构 |

---

## 三、实施步骤

### 阶段1: SQL终端修复 (优先级: 高)

#### 步骤1.1: 添加sqlApi到api.ts
- 添加 `sqlApi.execute()` 方法
- 添加 `sqlApi.getDataSources()` 方法
- 添加 `sqlApi.getTables()` 方法

#### 步骤1.2: 重写SQL终端页面
- 添加数据源选择下拉框
- 实现数据源选择前置检查
- 修复API调用方式（使用api.ts中的api代理）
- 添加SQL语法基础验证
- 完善错误提示

### 阶段2: 数据加载功能增强 (优先级: 中)

#### 步骤2.1: 为所有页面添加加载状态
- 添加loading状态显示
- 添加骨架屏或加载指示器
- 改进错误提示（toast + 页面内错误信息）

#### 步骤2.2: 增强错误处理
- 捕获并显示详细的错误信息
- 添加重试按钮
- 空状态展示

### 阶段3: 菜单结构调整 (优先级: 中)

#### 步骤3.1: 重新组织菜单
- 创建独立的"物联管理"菜单项
- 调整dataManagementItems移除物联相关项
- 添加iotManagementItems

#### 步骤3.2: 添加权限控制基础
- 创建菜单配置结构
- 添加基于角色的菜单可见性控制框架

### 阶段4: 测试与验证 (优先级: 高)

#### 步骤4.1: 单元测试
- 测试API函数调用
- 测试组件渲染
- 测试用户交互

#### 步骤4.2: 集成测试
- 端到端数据流测试
- 错误场景测试
- 边界条件测试

#### 步骤4.3: 系统测试
- 跨浏览器兼容性测试
- 响应式布局测试
- 性能测试

---

## 四、依赖关系与考虑事项

### 4.1 现有依赖
- 无需新增依赖
- 利用现有的shadcn/ui组件
- 使用现有的api.ts结构

### 4.2 技术考虑
1. **API一致性**: 确保所有API调用通过api.ts中的api实例
2. **错误处理**: 统一的错误处理模式
3. **用户体验**: 加载状态、空状态、错误状态的完整展示
4. **向后兼容**: 保持现有功能不被破坏

### 4.3 风险处理

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| 后端API未完全实现 | 高 | 检查并确保后端路由正确 |
| 数据库表不存在 | 中 | 提供数据库迁移脚本 |
| 菜单结构变化影响用户习惯 | 低 | 渐进式变更，提供清晰标识 |

---

## 五、修复文件详情

### 5.1 src/lib/api.ts 修改

**添加内容**:
```typescript
export const sqlApi = {
  execute: async (data: SQLExecuteRequest): Promise<SQLExecuteResponse> => {
    const res = await api.post('/api/sql/execute', data);
    return res.data;
  },
  
  getDataSources: async (): Promise<DataSource[]> => {
    const res = await api.get('/api/sql/data-sources');
    return res.data;
  },
  
  getTables: async (dataSourceId: number): Promise<string[]> => {
    const res = await api.get('/api/sql/tables', { params: { data_source_id: dataSourceId } });
    return res.data;
  },
};
```

**添加类型定义**:
```typescript
export interface SQLExecuteRequest {
  sql: string;
  data_source_id?: number;
  limit?: number;
}

export interface SQLExecuteResponse {
  columns: string[];
  rows: Record<string, any>[];
  row_count: number;
  execution_time: number;
}
```

### 5.2 src/app/admin/sql/page.tsx 完全重写

**新增功能**:
- 数据源选择下拉框
- 表列表展示
- SQL编辑器增强
- 执行前验证
- 更好的错误展示
- 加载状态

### 5.3 src/components/layout/main-layout.tsx 修改

**新菜单结构**:
```typescript
const dataManagementItems = [
  { href: '/admin/datasource', label: '数据源管理', icon: Database },
  { href: '/admin/sql', label: 'SQL终端', icon: FileCode },
];

const iotManagementItems = [
  { href: '/admin/protocol', label: '协议管理', icon: Server },
  { href: '/admin/sensor', label: '物联设备', icon: Wifi },
  { href: '/admin/iot', label: 'IoT设备', icon: Layers },
];
```

---

## 六、验收标准

### 6.1 功能验收
- [ ] SQL终端可以正常选择数据源
- [ ] SQL执行不再返回HTML错误
- [ ] 所有数据列表页面有加载状态
- [ ] 所有数据列表页面有错误状态和重试
- [ ] 菜单结构调整为数据管理和物联管理两个分类

### 6.2 代码质量验收
- [ ] TypeScript编译通过 (npx tsc --noEmit)
- [ ] 无ESLint错误
- [ ] 代码符合现有风格规范

### 6.3 用户体验验收
- [ ] 加载状态清晰可见
- [ ] 错误信息明确易懂
- [ ] 操作流程直观流畅
- [ ] 响应式布局正常

---

## 七、时间估算

| 阶段 | 预计时间 |
|------|----------|
| 阶段1: SQL终端修复 | 2小时 |
| 阶段2: 数据加载增强 | 1.5小时 |
| 阶段3: 菜单结构调整 | 1小时 |
| 阶段4: 测试与验证 | 1.5小时 |
| **总计** | **6小时** |

---

## 八、后续优化建议

1. **完善权限管理**: 实现完整的RBAC权限系统
2. **操作日志**: 添加详细的用户操作审计日志
3. **性能监控**: 集成性能监控和错误追踪
4. **单元测试**: 添加完整的单元测试覆盖
5. **E2E测试**: 添加端到端测试
