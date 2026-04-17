'use client';

import * as React from 'react';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { groupApi, DataGroupTree, DataGroupCreate, DataGroupUpdate } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  ChevronRightIcon,
  ChevronDownIcon,
  FolderIcon,
  FolderOpenIcon,
  PlusIcon,
  SearchIcon,
  MoreHorizontalIcon,
  PencilIcon,
  Trash2Icon,
  GripVerticalIcon,
  ChevronRight,
  CheckIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface GroupTreeProps {
  onSelect?: (group: DataGroupTree) => void;
  selectedId?: number;
  showActions?: boolean;
}

interface TreeNode extends DataGroupTree {
  isExpanded?: boolean;
  isDragOver?: boolean;
  dropPosition?: 'before' | 'after' | 'inside';
}

interface EditingState {
  id: number;
  name: string;
}

const GroupTreeNode: React.FC<{
  node: TreeNode;
  level: number;
  selectedId?: number;
  showActions?: boolean;
  searchQuery: string;
  onToggle: (id: number) => void;
  onSelect: (group: DataGroupTree) => void;
  onDragStart: (e: React.DragEvent, node: TreeNode) => void;
  onDragOver: (e: React.DragEvent, node: TreeNode, position: 'before' | 'after' | 'inside') => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent, node: TreeNode, position: 'before' | 'after' | 'inside') => void;
  onRename: (id: number, name: string) => void;
  onDelete: (id: number) => void;
  onAddChild: (parentId: number) => void;
}> = ({
  node,
  level,
  selectedId,
  showActions,
  searchQuery,
  onToggle,
  onSelect,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onRename,
  onDelete,
  onAddChild,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(node.name);
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = selectedId === node.id;
  const isDragOver = node.isDragOver;
  const dropPosition = node.dropPosition;

  useEffect(() => {
    setEditName(node.name);
  }, [node.name]);

  const highlightText = (text: string) => {
    if (!searchQuery) return text;
    const parts = text.split(new RegExp(`(${searchQuery})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === searchQuery.toLowerCase() ? (
        <mark key={i} className="bg-yellow-200 dark:bg-yellow-800 rounded px-0.5">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(node.id));
    onDragStart(e, node);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const height = rect.height;
    let position: 'before' | 'after' | 'inside' = 'inside';
    if (y < height * 0.25) {
      position = 'before';
    } else if (y > height * 0.75) {
      position = 'after';
    } else {
      position = 'inside';
    }
    onDragOver(e, node, position);
  };

  const handleDoubleClick = () => {
    setIsEditing(true);
  };

  const handleEditSubmit = () => {
    if (editName.trim() && editName !== node.name) {
      onRename(node.id, editName.trim());
    }
    setIsEditing(false);
  };

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleEditSubmit();
    } else if (e.key === 'Escape') {
      setEditName(node.name);
      setIsEditing(false);
    }
  };

  const getDropIndicatorClass = () => {
    if (!isDragOver) return '';
    if (dropPosition === 'before') return 'border-t-2 border-primary';
    if (dropPosition === 'after') return 'border-b-2 border-primary';
    if (dropPosition === 'inside') return 'ring-2 ring-primary ring-inset bg-primary/10';
    return '';
  };

  return (
    <div className={cn('select-none', getDropIndicatorClass())}>
      <div
        className={cn(
          'flex items-center gap-1 px-2 py-1.5 rounded-md cursor-pointer transition-colors',
          isSelected && 'bg-accent text-accent-foreground',
          !isSelected && 'hover:bg-accent/50',
          isDragOver && dropPosition === 'inside' && 'bg-primary/20'
        )}
        style={{ paddingLeft: `${level * 20 + 8}px` }}
        draggable
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={onDragLeave}
        onDrop={(e) => onDrop(e, node, dropPosition || 'inside')}
        onClick={() => onSelect(node)}
        onDoubleClick={handleDoubleClick}
      >
        <GripVerticalIcon className="size-4 text-muted-foreground cursor-grab shrink-0" />
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggle(node.id);
            }}
            className="p-0.5 hover:bg-accent rounded"
          >
            {node.isExpanded ? (
              <ChevronDownIcon className="size-4 text-muted-foreground" />
            ) : (
              <ChevronRightIcon className="size-4 text-muted-foreground" />
            )}
          </button>
        ) : (
          <span className="w-5" />
        )}
        {node.isExpanded ? (
          <FolderOpenIcon className="size-4 text-yellow-500 shrink-0" />
        ) : (
          <FolderIcon className="size-4 text-yellow-500 shrink-0" />
        )}
        {isEditing ? (
          <Input
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onBlur={handleEditSubmit}
            onKeyDown={handleEditKeyDown}
            onClick={(e) => e.stopPropagation()}
            className="h-6 py-0 px-1 text-sm flex-1"
            autoFocus
          />
        ) : (
          <span className="text-sm flex-1 truncate">{highlightText(node.name)}</span>
        )}
        {showActions && !isEditing && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="opacity-0 group-hover:opacity-100 h-6 w-6"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreHorizontalIcon className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onAddChild(node.id)}>
                <PlusIcon className="size-4 mr-2" />
                添加子分组
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setIsEditing(true)}>
                <PencilIcon className="size-4 mr-2" />
                重命名
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => onDelete(node.id)}
              >
                <Trash2Icon className="size-4 mr-2" />
                删除
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {hasChildren && node.isExpanded && (
        <div>
          {node.children.map((child) => (
            <GroupTreeNode
              key={child.id}
              node={child as TreeNode}
              level={level + 1}
              selectedId={selectedId}
              showActions={showActions}
              searchQuery={searchQuery}
              onToggle={onToggle}
              onSelect={onSelect}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onRename={onRename}
              onDelete={onDelete}
              onAddChild={onAddChild}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export function GroupTree({ onSelect, selectedId, showActions = true }: GroupTreeProps) {
  const [groups, setGroups] = useState<TreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingGroup, setEditingGroup] = useState<EditingState | null>(null);
  const [deletingGroup, setDeletingGroup] = useState<DataGroupTree | null>(null);
  const [creatingGroup, setCreatingGroup] = useState<{ parentId?: number; name: string } | null>(null);
  const [dragOverNode, setDragOverNode] = useState<{ id: number; position: 'before' | 'after' | 'inside' } | null>(null);
  const [draggingNode, setDraggingNode] = useState<TreeNode | null>(null);

  const loadGroups = useCallback(async () => {
    try {
      setLoading(true);
      const data = await groupApi.getTree();
      const treeWithState = addExpandState(data);
      setGroups(treeWithState);
    } catch (error) {
      console.error('Failed to load groups:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const addExpandState = (nodes: DataGroupTree[]): TreeNode[] => {
    return nodes.map((node) => ({
      ...node,
      isExpanded: true,
      children: node.children ? addExpandState(node.children) : [],
    }));
  };

  const toggleExpand = useCallback((id: number) => {
    setGroups((prev) => toggleNodeExpand(prev, id));
  }, []);

  const toggleNodeExpand = (nodes: TreeNode[], id: number): TreeNode[] => {
    return nodes.map((node) => {
      if (node.id === id) {
        return { ...node, isExpanded: !node.isExpanded };
      }
      if (node.children) {
        return { ...node, children: toggleNodeExpand(node.children, id) };
      }
      return node;
    });
  };

  const findNode = useCallback((nodes: TreeNode[], id: number): TreeNode | null => {
    for (const node of nodes) {
      if (node.id === id) return node;
      if (node.children) {
        const found = findNode(node.children, id);
        if (found) return found;
      }
    }
    return null;
  }, []);

  const handleDragStart = useCallback((e: React.DragEvent, node: TreeNode) => {
    setDraggingNode(node);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, node: TreeNode, position: 'before' | 'after' | 'inside') => {
    e.preventDefault();
    if (draggingNode && draggingNode.id === node.id) return;
    setDragOverNode({ id: node.id, position });
    setGroups((prev) => markDropTarget(prev, node.id, position));
  }, [draggingNode]);

  const markDropTarget = (nodes: TreeNode[], targetId: number, position: 'before' | 'after' | 'inside'): TreeNode[] => {
    return nodes.map((node) => {
      const newNode = { ...node };
      if (node.id === targetId) {
        newNode.isDragOver = true;
        newNode.dropPosition = position;
      } else {
        newNode.isDragOver = false;
        newNode.dropPosition = undefined;
      }
      if (newNode.children) {
        newNode.children = markDropTarget(newNode.children, targetId, position);
      }
      return newNode;
    });
  };

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    const related = e.relatedTarget as HTMLElement;
    if (!e.currentTarget.contains(related)) {
      setDragOverNode(null);
      setGroups((prev) => clearDropTargets(prev));
    }
  }, []);

  const clearDropTargets = (nodes: TreeNode[]): TreeNode[] => {
    return nodes.map((node) => ({
      ...node,
      isDragOver: false,
      dropPosition: undefined,
      children: node.children ? clearDropTargets(node.children) : [],
    }));
  };

  const handleDrop = useCallback(async (e: React.DragEvent, targetNode: TreeNode, position: 'before' | 'after' | 'inside') => {
    e.preventDefault();
    if (!draggingNode) return;

    const sourceId = draggingNode.id;
    if (sourceId === targetNode.id) {
      setDraggingNode(null);
      setDragOverNode(null);
      setGroups((prev) => clearDropTargets(prev));
      return;
    }

    let newParentId: number | undefined;
    let newOrder: number;

    if (position === 'inside') {
      newParentId = targetNode.id;
      newOrder = 0;
    } else {
      newParentId = targetNode.parent_id;
      newOrder = position === 'before' ? targetNode.order : targetNode.order + 1;
    }

    const sourceNode = findNode(groups, sourceId);
    if (!sourceNode) return;

    const oldParentId = sourceNode.parent_id;

    let updatedGroups = removeNodeFromTree(groups, sourceId);
    updatedGroups = insertNodeIntoTree(updatedGroups, sourceNode, newParentId, newOrder);
    updatedGroups = reorderSiblings(updatedGroups);
    updatedGroups = clearDropTargets(updatedGroups);
    setGroups(updatedGroups);

    try {
      await groupApi.reorder({
        groups: collectReorderData(updatedGroups),
      });
    } catch (error) {
      console.error('Failed to reorder:', error);
      loadGroups();
    }

    setDraggingNode(null);
    setDragOverNode(null);
  }, [draggingNode, findNode, groups, loadGroups]);

  const removeNodeFromTree = (nodes: TreeNode[], id: number): TreeNode[] => {
    return nodes
      .filter((node) => node.id !== id)
      .map((node) => ({
        ...node,
        children: node.children ? removeNodeFromTree(node.children, id) : [],
      }));
  };

  const insertNodeIntoTree = (
    nodes: TreeNode[],
    nodeToInsert: TreeNode,
    newParentId: number | undefined,
    order: number
  ): TreeNode[] => {
    const insert = (list: TreeNode[]): TreeNode[] => {
      const result: TreeNode[] = [];
      let inserted = false;
      let currentOrder = 0;

      for (const node of list) {
        if (!inserted && node.parent_id === newParentId) {
          if (currentOrder >= order) {
            result.push({ ...nodeToInsert, parent_id: newParentId, order: currentOrder });
            inserted = true;
            currentOrder++;
          }
        }
        result.push({ ...node, order: currentOrder });
        currentOrder++;
        if (!inserted && node.id === newParentId) {
          result.push({ ...nodeToInsert, parent_id: newParentId, order: currentOrder });
          inserted = true;
          currentOrder++;
        }
      }

      if (!inserted) {
        result.push({ ...nodeToInsert, parent_id: newParentId, order: order });
      }

      return result.map((node) => ({
        ...node,
        children: node.children ? insert(node.children) : [],
      }));
    };

    return insert(nodes);
  };

  const reorderSiblings = (nodes: TreeNode[]): TreeNode[] => {
    const parentMap = new Map<number | undefined, TreeNode[]>();
    const nodeMap = new Map<number, TreeNode>();

    const collectByParent = (list: TreeNode[], parentId: number | undefined) => {
      if (!parentMap.has(parentId)) {
        parentMap.set(parentId, []);
      }
      for (const node of list) {
        parentMap.get(parentId)!.push(node);
        nodeMap.set(node.id, node);
        if (node.children) {
          collectByParent(node.children, node.id);
        }
      }
    };

    collectByParent(nodes, undefined);

    const reorder = (list: TreeNode[]): TreeNode[] => {
      const sorted = [...list].sort((a, b) => a.order - b.order);
      return sorted.map((node) => ({
        ...node,
        children: node.children ? reorder(node.children) : [],
      }));
    };

    const reorderParent = (parentId: number | undefined): TreeNode[] => {
      const siblings = parentMap.get(parentId) || [];
      const sorted = [...siblings].sort((a, b) => a.order - b.order);
      sorted.forEach((node, index) => {
        node.order = index;
      });
      parentMap.set(parentId, sorted);
      return sorted;
    };

    for (const parentId of parentMap.keys()) {
      reorderParent(parentId);
    }

    const rebuild = (parentId: number | undefined): TreeNode[] => {
      const siblings = parentMap.get(parentId) || [];
      return siblings.map((node) => {
        const children = node.children ? rebuild(node.id) : [];
        return { ...node, children };
      });
    };

    return rebuild(undefined);
  };

  const collectReorderData = (nodes: TreeNode[], parentId?: number): Array<{ id: number; parent_id?: number; order: number }> => {
    const result: Array<{ id: number; parent_id?: number; order: number }> = [];
    const sorted = [...nodes].sort((a, b) => a.order - b.order);
    sorted.forEach((node, index) => {
      result.push({ id: node.id, parent_id: node.parent_id, order: index });
      if (node.children) {
        result.push(...collectReorderData(node.children, node.id));
      }
    });
    return result;
  };

  const handleRename = async (id: number, name: string) => {
    try {
      await groupApi.update(id, { name });
      setEditingGroup(null);
      loadGroups();
    } catch (error) {
      console.error('Failed to rename:', error);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await groupApi.delete(id);
      setDeletingGroup(null);
      loadGroups();
    } catch (error) {
      console.error('Failed to delete:', error);
    }
  };

  const handleCreate = async () => {
    if (!creatingGroup || !creatingGroup.name.trim()) return;
    try {
      await groupApi.create({
        name: creatingGroup.name.trim(),
        parent_id: creatingGroup.parentId,
        type: 'datasource',
      });
      setCreatingGroup(null);
      loadGroups();
    } catch (error) {
      console.error('Failed to create:', error);
    }
  };

  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return groups;

    const filterNodes = (nodes: TreeNode[], query: string): TreeNode[] => {
      return nodes
        .map((node) => {
          const matches = node.name.toLowerCase().includes(query.toLowerCase());
          const filteredChildren = node.children ? filterNodes(node.children, query) : [];
          if (matches || filteredChildren.length > 0) {
            return { ...node, children: filteredChildren };
          }
          return null;
        })
        .filter((node): node is TreeNode => node !== null);
    };

    return filterNodes(groups, searchQuery);
  }, [groups, searchQuery]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-4">
        <div className="text-muted-foreground text-sm">加载中...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 p-2 border-b">
        <div className="relative flex-1">
          <SearchIcon className="absolute left-2 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="搜索分组..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setCreatingGroup({ parentId: undefined, name: '' })}
        >
          <PlusIcon className="size-4 mr-1" />
          新建
        </Button>
      </div>

      <div className="flex-1 overflow-auto p-2">
        {filteredGroups.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <FolderIcon className="size-12 mb-2 opacity-50" />
            <p className="text-sm">{searchQuery ? '未找到匹配的分组' : '暂无分组'}</p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {filteredGroups.map((node) => (
              <GroupTreeNode
                key={node.id}
                node={node}
                level={0}
                selectedId={selectedId}
                showActions={showActions}
                searchQuery={searchQuery}
                onToggle={toggleExpand}
                onSelect={(group) => onSelect?.(group)}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onRename={handleRename}
                onDelete={(id) => {
                  const group = findNode(groups, id);
                  if (group) setDeletingGroup(group);
                }}
                onAddChild={(parentId) => setCreatingGroup({ parentId, name: '' })}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!creatingGroup} onOpenChange={(open) => !open && setCreatingGroup(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{creatingGroup?.parentId ? '添加子分组' : '新建分组'}</DialogTitle>
            <DialogDescription>输入分组名称</DialogDescription>
          </DialogHeader>
          <Input
            placeholder="分组名称"
            value={creatingGroup?.name || ''}
            onChange={(e) => setCreatingGroup((prev) => prev ? { ...prev, name: e.target.value } : null)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreatingGroup(null)}>
              取消
            </Button>
            <Button onClick={handleCreate} disabled={!creatingGroup?.name.trim()}>
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deletingGroup} onOpenChange={(open) => !open && setDeletingGroup(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
            <DialogDescription>
              确定要删除分组 &quot;{deletingGroup?.name}&quot; 吗？此操作不可恢复。
              {deletingGroup?.children && deletingGroup.children.length > 0 && (
                <span className="block mt-2 text-destructive">
                  警告：此分组包含 {deletingGroup.children.length} 个子分组，它们也将被删除。
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingGroup(null)}>
              取消
            </Button>
            <Button variant="destructive" onClick={() => deletingGroup && handleDelete(deletingGroup.id)}>
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
