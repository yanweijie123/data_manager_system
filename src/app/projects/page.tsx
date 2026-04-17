'use client';

import { useState, useEffect } from 'react';
import { Plus, Folder, File, Settings, Trash2, Edit2, ChevronRight, ChevronDown, Search, Download, RefreshCw, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import MainLayout from '@/components/layout/main-layout';
import { cmdbApi, CMDBTable } from '@/lib/api';

interface TreeNode {
  id: number;
  name: string;
  type: 'folder' | 'file';
  parent_id?: number;
  parent_name?: string;
  children?: TreeNode[];
  expanded?: boolean;
}

export default function ProjectsPage() {
  const [treeData, setTreeData] = useState<TreeNode[]>([]);
  const [selectedNode, setSelectedNode] = useState<TreeNode | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState<'add_folder' | 'add_file' | 'rename'>('add_folder');
  const [formData, setFormData] = useState({ name: '', group_name: '' });
  const [currentNode, setCurrentNode] = useState<TreeNode | null>(null);
  const [allGroups, setAllGroups] = useState<string[]>([]);
  
  // 搜索和过滤状态
  const [searchKeyword, setSearchKeyword] = useState('');
  const [filterGroup, setFilterGroup] = useState('全部');

  useEffect(() => {
    fetchTreeData();
  }, []);

  const fetchTreeData = async () => {
    try {
      const res = await cmdbApi.getTables();
      const tables = res.data;
      
      // 构建树状结构
      const root: TreeNode = {
        id: 0,
        name: '根目录',
        type: 'folder',
        children: [],
        expanded: true,
      };

      // 创建所有节点
      const allNodes: TreeNode[] = [];
      
      // 创建文件夹节点
      tables.forEach(table => {
        // 判断是否为文件夹：icon为folder 或者 description包含"分组："
        const isFolder = table.icon === 'folder' || (table.description && table.description.startsWith('分组：'));
        if (isFolder) {
          allNodes.push({
            id: table.id,
            name: table.name,
            type: 'folder',
            parent_name: table.group_name || '根目录',
            children: [],
            expanded: false,
          });
        }
      });
      
      // 创建文件节点
      tables.forEach(table => {
        // 判断是否为文件：icon不为folder 且 description不包含"分组："
        const isFile = table.icon !== 'folder' && (!table.description || !table.description.startsWith('分组：'));
        if (isFile) {
          allNodes.push({
            id: table.id,
            name: table.name,
            type: 'file',
            parent_name: table.group_name || '根目录',
          });
        }
      });

      // 构建树形结构
      const buildTree = (parentName: string): TreeNode[] => {
        const result: TreeNode[] = [];
        
        // 先处理文件夹
        const folderNodes = allNodes.filter(node => node.type === 'folder' && node.parent_name === parentName);
        folderNodes.forEach(folder => {
          folder.children = buildTree(folder.name);
          result.push(folder);
        });
        
        // 再处理文件
        const fileNodes = allNodes.filter(node => node.type === 'file' && node.parent_name === parentName);
        result.push(...fileNodes);
        
        return result;
      };

      root.children = buildTree('根目录');
      setTreeData([root]);
      
      // 自动展开有子节点的文件夹
      const expandFoldersWithChildren = (nodes: TreeNode[]) => {
        nodes.forEach(node => {
          if (node.type === 'folder' && node.children && node.children.length > 0) {
            node.expanded = true;
            expandFoldersWithChildren(node.children);
          }
        });
      };
      expandFoldersWithChildren([root]);
      
      // 收集所有分组名称
      const groupsSet = new Set<string>();
      const collectGroups = (nodes: TreeNode[]) => {
        nodes.forEach(node => {
          if (node.type === 'folder') {
            groupsSet.add(node.name);
            if (node.children) {
              collectGroups(node.children);
            }
          }
        });
      };
      collectGroups([root]);
      setAllGroups(Array.from(groupsSet));
    } catch (error) {
      console.error('获取项目数据失败', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleNode = (nodeId: number) => {
    const updateTree = (nodes: TreeNode[]): TreeNode[] => {
      return nodes.map(node => {
        if (node.id === nodeId) {
          return { ...node, expanded: !node.expanded };
        }
        if (node.children) {
          return { ...node, children: updateTree(node.children) };
        }
        return node;
      });
    };
    setTreeData(updateTree(treeData));
  };

  const openAddFolderDialog = (parentNode: TreeNode) => {
    setCurrentNode(parentNode);
    setDialogType('add_folder');
    setFormData({ name: '', group_name: parentNode.name });
    setDialogOpen(true);
  };

  const openAddFileDialog = (parentNode: TreeNode) => {
    setCurrentNode(parentNode);
    setDialogType('add_file');
    setFormData({ name: '', group_name: parentNode.name });
    setDialogOpen(true);
  };

  const openRenameDialog = (node: TreeNode) => {
    setCurrentNode(node);
    setDialogType('rename');
    setFormData({ name: node.name, group_name: node.parent_name || '' });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) return;

    try {
      if (dialogType === 'add_folder') {
        // 创建分组文件夹
        await cmdbApi.createTable({
          name: formData.name,
          icon: 'folder',
          description: `分组：${formData.name}`,
          group_name: formData.group_name || currentNode?.name || '根目录',
        });
      } else if (dialogType === 'add_file') {
        // 创建数据表
        await cmdbApi.createTable({
          name: formData.name,
          icon: 'table',
          description: '',
          group_name: formData.group_name || currentNode?.name || '根目录',
        });
      } else if (dialogType === 'rename') {
        // 重命名节点
        if (currentNode) {
          await cmdbApi.updateTable(currentNode.id, {
            name: formData.name,
          });
        }
      }
      fetchTreeData();
      setDialogOpen(false);
    } catch (error) {
      console.error('保存失败', error);
    }
  };

  const handleDelete = async (node: TreeNode) => {
    if (confirm(`确定要删除"${node.name}"吗？`)) {
      try {
        if (node.type === 'folder') {
          // 删除分组时，将其下的文件移到父分组
          const tables = (await cmdbApi.getTables()).data;
          const filesInFolder = tables.filter(t => t.group_name === node.name);
          const parentName = node.parent_name || '根目录';
          
          for (const file of filesInFolder) {
            await cmdbApi.updateTable(file.id, { group_name: parentName });
          }
        }
        await cmdbApi.deleteTable(node.id);
        fetchTreeData();
      } catch (error) {
        console.error('删除失败', error);
      }
    }
  };

  const renderTree = (nodes: TreeNode[], level = 0) => {
    return nodes.map(node => (
      <div key={node.id}>
        <div 
          className={`flex items-center gap-2 py-2 px-3 hover:bg-muted/50 cursor-pointer ${
            selectedNode?.id === node.id ? 'bg-primary/10 border-l-2 border-primary' : ''
          }`}
          style={{ paddingLeft: `${12 + level * 20}px` }}
          onClick={() => setSelectedNode(node)}
        >
          {node.type === 'folder' ? (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleNode(node.id);
                }}
                className="p-0.5 hover:bg-background rounded flex-shrink-0"
              >
                {node.expanded ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
              <Folder className="h-4 w-4 text-blue-500 flex-shrink-0" />
            </>
          ) : (
            <>
              <span className="w-5 flex-shrink-0"></span>
              <File className="h-4 w-4 text-gray-500 flex-shrink-0" />
            </>
          )}
          <span className="flex-1 truncate">
            {node.name}
          </span>
          {node.type === 'folder' && node.children && node.children.length > 0 && (
            <Badge variant="secondary" className="text-xs flex-shrink-0">
              {node.children.length}
            </Badge>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-6 w-6 p-0 opacity-0 hover:opacity-100">
                <Settings className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {node.type === 'folder' && (
                <>
                  <DropdownMenuItem onClick={() => openAddFolderDialog(node)}>
                    <Plus className="h-4 w-4 mr-2" />
                    添加子分组
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => openAddFileDialog(node)}>
                    <Plus className="h-4 w-4 mr-2" />
                    添加数据表
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuItem onClick={() => openRenameDialog(node)}>
                <Edit2 className="h-4 w-4 mr-2" />
                重命名
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleDelete(node)}>
                <Trash2 className="h-4 w-4 mr-2" />
                删除
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {node.type === 'folder' && node.expanded && node.children && (
          <div>{renderTree(node.children, level + 1)}</div>
        )}
      </div>
    ));
  };

  return (
    <MainLayout>
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-semibold">资源列表</h1>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm">
              <Download className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={fetchTreeData}>
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button onClick={() => openAddFolderDialog(treeData[0])} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              添加分组
            </Button>
          </div>
        </div>

        {/* 搜索和过滤栏 */}
        <div className="flex gap-2 mb-4">
          <Select value={filterGroup} onValueChange={setFilterGroup}>
            <SelectTrigger className="w-24 h-8">
              <SelectValue placeholder="全部" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="全部">全部</SelectItem>
              {allGroups.map((group) => (
                <SelectItem key={group} value={group}>{group}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex-1 relative">
            <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="请输入关键字"
              className="pl-8 h-8"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
            />
          </div>
        </div>

        {/* 树形结构列表 */}
        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-4 text-center text-muted-foreground">加载中...</div>
            ) : (
              <div className="max-h-[600px] overflow-y-auto">
                {renderTree(treeData)}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 对话框 */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {dialogType === 'add_folder' && '添加分组'}
                {dialogType === 'add_file' && '添加数据表'}
                {dialogType === 'rename' && '重命名'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div>
                <Label>名称</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={dialogType === 'add_folder' ? '分组名称' : '数据表名称'}
                />
              </div>
              {dialogType === 'add_file' && (
                <div>
                  <Label>所属分组</Label>
                  <Select value={formData.group_name} onValueChange={(value) => setFormData({ ...formData, group_name: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="选择分组" />
                    </SelectTrigger>
                    <SelectContent>
                      {allGroups.map((group) => (
                        <SelectItem key={group} value={group}>{group}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>取消</Button>
              <Button onClick={handleSave}>保存</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
