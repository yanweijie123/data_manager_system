'use client';

import { useState, useEffect } from 'react';
import { Plus, BookOpen, Trash2, ChevronRight, ChevronDown, Search, Tag, Clock, Save, Sparkles, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { pageApi, Page } from '@/lib/api';
import MainLayout from '@/components/layout/main-layout';
import SimpleEditor from '@/components/simple-editor';

// 知识库树节点组件
function KnowledgeTreeNode({
  page,
  selectedId,
  onSelect,
  onRefresh,
  expanded,
  onToggle,
}: {
  page: Page;
  selectedId: number | null;
  onSelect: (page: Page) => void;
  onRefresh: () => void;
  expanded: Set<number>;
  onToggle: (id: number) => void;
}) {
  const hasChildren = page.children && page.children.length > 0;
  const isExpanded = expanded.has(page.id);

  return (
    <div>
      <div
        className={`flex items-center gap-2 px-3 py-2.5 cursor-pointer rounded-lg group transition-all ${
          selectedId === page.id 
            ? 'bg-primary/10 text-primary border border-primary/20' 
            : 'hover:bg-accent/50'
        }`}
        onClick={() => onSelect(page)}
      >
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggle(page.id);
            }}
            className="p-0.5 hover:bg-accent rounded"
          >
            {isExpanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
        ) : (
          <div className="w-5" />
        )}
        <span className="text-base">{page.icon || '📄'}</span>
        <span className="truncate flex-1 text-sm">{page.title}</span>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={async (e) => {
            e.stopPropagation();
            if (confirm('确定要删除这个文档吗？')) {
              try {
                await pageApi.delete(page.id);
                onRefresh();
              } catch (error) {
                console.error('删除失败', error);
              }
            }
          }}
        >
          <Trash2 className="h-3 w-3 text-muted-foreground hover:text-destructive" />
        </Button>
      </div>
      {hasChildren && isExpanded && (
        <div className="ml-6 border-l border-border/30 pl-1">
          {page.children!.map((child) => (
            <KnowledgeTreeNode
              key={child.id}
              page={child}
              selectedId={selectedId}
              onSelect={onSelect}
              onRefresh={onRefresh}
              expanded={expanded}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function KnowledgePage() {
  const [pages, setPages] = useState<Page[]>([]);
  const [selectedPage, setSelectedPage] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState<{
    title: string;
    icon: string;
    parent_id: number | undefined;
  }>({
    title: '',
    icon: '📄',
    parent_id: undefined,
  });
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [content, setContent] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentTag, setCurrentTag] = useState<string>('全部');
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importParentId, setImportParentId] = useState<number | undefined>(undefined);
  const [importLoading, setImportLoading] = useState(false);

  // 预设标签
  const tags = ['全部', '技术文档', '操作指南', '最佳实践', '常见问题', 'API文档'];

  useEffect(() => {
    fetchPages();
  }, []);

  // 当选中页面变化时，更新内容
  useEffect(() => {
    if (selectedPage) {
      setContent(selectedPage.content || []);
    }
  }, [selectedPage?.id]);

  const fetchPages = async () => {
    setLoading(true);
    try {
      const res = await pageApi.getTree();
      setPages(res.data);
    } catch (error) {
      console.error('获取知识库失败', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = (parentId: number | undefined = undefined) => {
    setFormData({
      title: '',
      icon: '📄',
      parent_id: parentId,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const res = await pageApi.create(formData);
      setDialogOpen(false);
      fetchPages();
      setSelectedPage(res.data);
    } catch (error) {
      console.error('创建失败', error);
    }
  };

  const handleToggle = (id: number) => {
    const newExpanded = new Set(expanded);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpanded(newExpanded);
  };

  const handleSaveContent = async () => {
    if (!selectedPage) return;
    setSaving(true);
    try {
      await pageApi.update(selectedPage.id, { content });
      setSelectedPage({ ...selectedPage, content });
      fetchPages();
    } catch (error) {
      console.error('保存失败', error);
    } finally {
      setSaving(false);
    }
  };

  const handleImport = (parentId?: number) => {
    setImportParentId(parentId);
    setImportDialogOpen(true);
  };

  const handleFileImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.md')) {
      alert('只支持Markdown文件(.md)');
      return;
    }

    setImportLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (importParentId !== undefined) {
        formData.append('parent_id', importParentId.toString());
      }

      const response = await fetch('/api/proxy?path=/pages/import', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const result = await response.json();
        alert(`文件导入成功！页面ID: ${result.page_id}`);
        setImportDialogOpen(false);
        fetchPages();
      } else {
        const error = await response.json();
        alert(`导入失败: ${error.detail || '未知错误'}`);
      }
    } catch (error) {
      console.error('导入失败', error);
      alert('导入失败，请重试');
    } finally {
      setImportLoading(false);
      event.target.value = '';
    }
  };

  // 过滤页面
  const filteredPages = pages.filter(page => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    const matchTitle = page.title.toLowerCase().includes(searchLower);
    const matchContent = page.content && JSON.stringify(page.content).toLowerCase().includes(searchLower);
    return matchTitle || matchContent;
  });

  return (
    <MainLayout>
      <div className="flex h-[calc(100vh-8rem)] gap-4">
        {/* 左侧：知识库树 */}
        <div className="w-72 border border-border/50 rounded-xl overflow-hidden bg-card/50 backdrop-blur-sm flex flex-col">
          {/* 标题区域 */}
          <div className="p-4 border-b border-border/50 bg-gradient-to-br from-primary/5 via-transparent to-transparent">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">知识库</h3>
              </div>
              <div className="flex gap-2">
                <Button 
                  size="sm" 
                  onClick={() => handleImport()}
                  className="h-8 bg-primary/10 hover:bg-primary/20 text-primary border-0"
                >
                  <Upload className="h-4 w-4" />
                </Button>
                <Button 
                  size="sm" 
                  onClick={() => handleCreate()}
                  className="h-8 bg-primary/10 hover:bg-primary/20 text-primary border-0"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
            
            {/* 搜索框 */}
            <div className="relative mt-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="搜索知识库..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-9 bg-background/50 border-border/50"
              />
            </div>
          </div>

          {/* 标签筛选 */}
          <div className="px-3 py-2 border-b border-border/30 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <Badge
                key={tag}
                variant={currentTag === tag ? 'default' : 'outline'}
                className="cursor-pointer text-xs px-2 py-0.5 transition-colors"
                onClick={() => setCurrentTag(tag)}
              >
                {tag}
              </Badge>
            ))}
          </div>

          {/* 文档列表 */}
          <div className="flex-1 overflow-auto p-2">
            {loading ? (
              <div className="text-center py-8 text-muted-foreground text-sm">加载中...</div>
            ) : filteredPages.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">暂无文档</p>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="mt-2 text-primary" 
                  onClick={() => handleCreate()}
                >
                  创建第一篇文档
                </Button>
              </div>
            ) : (
              filteredPages.map((page) => (
                <KnowledgeTreeNode
                  key={page.id}
                  page={page}
                  selectedId={selectedPage?.id || null}
                  onSelect={setSelectedPage}
                  onRefresh={fetchPages}
                  expanded={expanded}
                  onToggle={handleToggle}
                />
              ))
            )}
          </div>
        </div>

        {/* 右侧：编辑器 */}
        <div className="flex-1 border border-border/50 rounded-xl bg-card/50 backdrop-blur-sm overflow-hidden">
          {selectedPage ? (
            <div className="h-full flex flex-col">
              {/* 编辑器头部 */}
              <div className="p-4 border-b border-border/50 bg-gradient-to-r from-transparent via-primary/5 to-transparent">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{selectedPage.icon || '📄'}</span>
                    <div>
                      <h2 className="text-lg font-semibold">{selectedPage.title}</h2>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        <span>更新于 {new Date(selectedPage.updated_at).toLocaleString('zh-CN')}</span>
                      </div>
                    </div>
                  </div>
                  <Button 
                    size="sm" 
                    onClick={handleSaveContent}
                    disabled={saving}
                    className="bg-primary/10 hover:bg-primary/20 text-primary border-0"
                  >
                    <Save className="h-4 w-4 mr-1" />
                    {saving ? '保存中...' : '保存'}
                  </Button>
                </div>
              </div>

              {/* 编辑器内容 */}
              <div className="flex-1 overflow-auto p-4">
                <SimpleEditor
                  key={selectedPage.id}
                  initialContent={content}
                  onChange={setContent}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <div className="relative">
                <BookOpen className="h-16 w-16 mb-4 opacity-20" />
                <Sparkles className="h-6 w-6 absolute -top-1 -right-1 text-primary/40" />
              </div>
              <p className="text-lg font-medium mb-1">选择或创建文档</p>
              <p className="text-sm text-muted-foreground mb-4">开始记录你的知识</p>
              <Button 
                onClick={() => handleCreate()}
                className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70"
              >
                <Plus className="h-4 w-4 mr-2" />
                创建文档
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* 创建文档对话框 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="border-border/50 bg-card/95 backdrop-blur-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              创建新文档
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>标题 *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="输入文档标题"
                className="border-border/50 bg-background/50"
              />
            </div>
            <div className="space-y-2">
              <Label>图标</Label>
              <Input
                value={formData.icon}
                onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                placeholder="例如：📄、📝、📚、💡"
                className="border-border/50 bg-background/50"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="border-border/50">
              取消
            </Button>
            <Button 
              onClick={handleSubmit} 
              disabled={!formData.title}
              className="bg-gradient-to-r from-primary to-primary/80"
            >
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 导入文件对话框 */}
      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent className="border-border/50 bg-card/95 backdrop-blur-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-primary" />
              导入Markdown文件
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="border-2 border-dashed border-border/50 rounded-lg p-6 text-center">
              <input
                type="file"
                accept=".md"
                onChange={handleFileImport}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="cursor-pointer"
              >
                <div className="flex flex-col items-center gap-3">
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                    <Upload className="h-8 w-8 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">点击上传或拖拽文件</p>
                    <p className="text-xs text-muted-foreground mt-1">支持 .md 格式文件</p>
                  </div>
                </div>
              </label>
            </div>
            {importLoading && (
              <div className="text-center py-2">
                <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                  <span>导入中...</span>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setImportDialogOpen(false)} 
              className="border-border/50"
              disabled={importLoading}
            >
              取消
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
