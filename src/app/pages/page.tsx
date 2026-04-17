'use client';

import { useState, useEffect } from 'react';
import { Plus, FileText, Trash2, ChevronRight, ChevronDown, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { pageApi, Page } from '@/lib/api';
import MainLayout from '@/components/layout/main-layout';
import SimpleEditor from '@/components/simple-editor';

// 页面树节点组件
function PageTreeNode({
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
        className={`flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-accent rounded-lg group ${
          selectedId === page.id ? 'bg-primary/10 text-primary' : ''
        }`}
        onClick={() => onSelect(page)}
      >
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggle(page.id);
            }}
            className="p-0.5"
          >
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        ) : (
          <div className="w-5" />
        )}
        <span className="text-sm">{page.icon || '📄'}</span>
        <span className="truncate flex-1">{page.title}</span>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 opacity-0 group-hover:opacity-100"
          onClick={async (e) => {
            e.stopPropagation();
            if (confirm('确定要删除这个页面吗？')) {
              try {
                await pageApi.delete(page.id);
                onRefresh();
              } catch (error) {
                console.error('删除失败', error);
              }
            }
          }}
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
      {hasChildren && isExpanded && (
        <div className="ml-6">
          {page.children!.map((child) => (
            <PageTreeNode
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

export default function PagesPage() {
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
      console.error('获取页面失败', error);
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
      // 更新本地状态
      setSelectedPage({ ...selectedPage, content });
      // 刷新列表
      fetchPages();
    } catch (error) {
      console.error('保存失败', error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <MainLayout>
      <div className="flex h-[calc(100vh-8rem)] gap-4">
        {/* 左侧：页面树 */}
        <div className="w-64 border rounded-lg overflow-hidden bg-card flex flex-col">
          <div className="p-4 border-b flex items-center justify-between">
            <h3 className="font-semibold">文档</h3>
            <Button size="sm" onClick={() => handleCreate()}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex-1 overflow-auto p-2">
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">加载中...</div>
            ) : pages.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>暂无页面</p>
                <Button className="mt-2" size="sm" onClick={() => handleCreate()}>
                  创建第一个页面
                </Button>
              </div>
            ) : (
              pages.map((page) => (
                <PageTreeNode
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
        <div className="flex-1 border rounded-lg bg-card overflow-hidden">
          {selectedPage ? (
            <div className="h-full flex flex-col">
              <div className="p-4 border-b flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{selectedPage.icon || '📄'}</span>
                  <h2 className="text-lg font-semibold">{selectedPage.title}</h2>
                </div>
                <Button 
                  size="sm" 
                  onClick={handleSaveContent}
                  disabled={saving}
                >
                  <Save className="h-4 w-4 mr-1" />
                  {saving ? '保存中...' : '保存'}
                </Button>
              </div>
              <div className="flex-1 overflow-auto">
                <SimpleEditor
                  key={selectedPage.id}
                  initialContent={content}
                  onChange={setContent}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <FileText className="h-12 w-12 mb-4" />
              <p>选择一个页面或创建新页面</p>
              <Button className="mt-4" onClick={() => handleCreate()}>
                创建页面
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* 创建页面对话框 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>创建新页面</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>标题 *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="输入页面标题"
              />
            </div>
            <div className="space-y-2">
              <Label>图标</Label>
              <Input
                value={formData.icon}
                onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                placeholder="例如：📄、📝、📚"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSubmit} disabled={!formData.title}>
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
