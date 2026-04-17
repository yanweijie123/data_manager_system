# Logo和Favicon自定义功能修复计划

## 问题分析

### 1. Logo预览问题
**原因**：
- `handleFile`函数设置的是`logoPreview`状态，但保存到localStorage的是base64编码的图片
- 预览使用本地状态而不是localStorage，导致切换Tab或其他操作后预览恢复默认状态
- 保存后提示"刷新页面后生效"，但实际上应该立即生效

**关键代码位置**：
- `admin/page.tsx` 第249-254行：`saveLogo`函数
- `admin/page.tsx` 第263-276行：`handleFile`函数
- `main-layout.tsx` 第129-156行：`updateLogo`函数

### 2. Favicon不生效问题
**原因**：
- `FaviconManager`组件使用`setInterval(updateFavicon, 500)`轮询更新
- 浏览器对favicon有强缓存机制，即使更新了localStorage，浏览器可能仍使用缓存的图标
- 需要更强制的方式更新favicon

**关键代码位置**：
- `favicon-manager.tsx` 第6-38行

### 3. 文件大小验证缺失
**原因**：
- 当前代码没有文件大小检测
- 大文件上传可能导致性能问题或失败

**关键代码位置**：
- `admin/page.tsx` 第263-276行：`handleFile`函数

## 修复方案

### 步骤 1: 修复Logo预览状态持久化
**修改文件**: `admin/page.tsx`

1. **添加useEffect监听localStorage变化**：
   - 在组件加载时从localStorage读取已保存的logo并设置到预览状态
   - 确保切换Tab后预览不会丢失

2. **修改handleFile函数**：
   - 上传时立即保存到localStorage（临时存储）
   - 添加状态标记区分"已保存"和"未保存"

### 步骤 2: 修复Favicon更新机制
**修改文件**: `favicon-manager.tsx`

1. **添加更强大的favicon更新机制**：
   - 移除旧的link元素并创建新的（绕过浏览器缓存）
   - 添加时间戳参数到favicon URL强制刷新
   - 监听localStorage变化并立即更新

2. **添加缓存清除提示**：
   - 如果检测到浏览器使用旧favicon，显示提示信息指导用户如何强制刷新

### 步骤 3: 添加文件大小验证
**修改文件**: `admin/page.tsx`

1. **添加文件大小常量**：
   ```javascript
   const MAX_FILE_SIZE = 500 * 1024; // 500KB
   const MAX_FAVICON_SIZE = 100 * 1024; // 100KB
   ```

2. **修改handleFile函数**：
   - 检查文件大小
   - 如果文件过大，显示错误提示并阻止上传
   - 提供合理的文件大小指导

### 步骤 4: 添加用户反馈和帮助信息
**修改文件**: `admin/page.tsx`

1. **添加保存成功反馈**：
   - 使用toast消息替代alert
   - 显示保存成功的明确提示

2. **添加帮助说明**：
   - Logo尺寸建议：建议尺寸和格式
   - Favicon尺寸建议：16x16, 32x32, 48x48等常用尺寸
   - 浏览器缓存清除指导

## 具体代码修改

### 修改1: favicon-manager.tsx
```typescript
// 更强大的favicon更新
const updateFavicon = () => {
  const savedFavicon = localStorage.getItem('app-favicon');
  const existingLink = document.querySelector("link[rel~='icon']") as HTMLLinkElement;

  // 如果已存在link元素，移除它以清除缓存
  if (existingLink) {
    existingLink.remove();
  }

  // 创建新的link元素
  const link = document.createElement('link');
  link.rel = 'icon';
  link.type = 'image/x-icon';

  if (savedFavicon) {
    // 添加时间戳强制刷新
    link.href = savedFavicon + '?t=' + new Date().getTime();
  } else {
    link.href = '/favicon.ico';
  }

  document.getElementsByTagName('head')[0].appendChild(link);
};
```

### 修改2: admin/page.tsx - handleFile函数
```typescript
const handleFile = (file: File, type: 'logo' | 'favicon') => {
  // 检查文件大小
  const maxSize = type === 'logo' ? 500 * 1024 : 100 * 1024;
  if (file.size > maxSize) {
    alert(`文件过大！${type === 'logo' ? 'Logo' : 'Favicon'}文件大小不能超过${maxSize / 1024}KB`);
    return;
  }

  const reader = new FileReader();
  reader.onloadend = () => {
    const result = reader.result as string;
    if (type === 'logo') {
      setLogoFile(file);
      setLogoPreview(result);
      // 同时保存到localStorage
      localStorage.setItem('app-logo-preview', result);
    } else {
      setFaviconFile(file);
      setFaviconPreview(result);
      localStorage.setItem('app-favicon-preview', result);
    }
  };
  reader.readAsDataURL(file);
};
```

### 修改3: admin/page.tsx - 添加初始化逻辑
```typescript
// 初始化时加载已保存的预览
useEffect(() => {
  const savedLogo = localStorage.getItem('app-logo-preview');
  const savedFavicon = localStorage.getItem('app-favicon-preview');
  if (savedLogo) setLogoPreview(savedLogo);
  if (savedFavicon) setFaviconPreview(savedFavicon);
}, []);
```

### 修改4: admin/page.tsx - Logo上传UI增强
```tsx
// 添加文件大小提示
<p className="text-xs text-muted-foreground mt-1">
  支持 PNG, JPG, SVG 格式，文件大小不超过500KB
</p>

// 添加帮助说明
<div className="p-3 bg-muted/30 rounded-lg text-sm">
  <p className="font-medium mb-1">Logo尺寸建议</p>
  <p className="text-muted-foreground">推荐使用正方形图片，如 128x128、256x256 像素</p>
</div>
```

## 测试验证
1. 运行 `npm run ts-check` 验证TypeScript
2. 手动测试：
   - 上传Logo并验证预览保持
   - 保存Logo并验证在侧边栏立即显示
   - 上传Favicon并验证浏览器标签页图标更新
   - 测试大文件拒绝功能
