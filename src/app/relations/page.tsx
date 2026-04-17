'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cmdbApi, CMDBTable, CMDBField } from '@/lib/api';
import MainLayout from '@/components/layout/main-layout';

interface Node {
  id: number;
  name: string;
  icon: string;
  x: number;
  y: number;
}

interface Edge {
  from: number;
  to: number;
  fromField: string;
  toField: string;
}

export default function RelationsPage() {
  const [tables, setTables] = useState<CMDBTable[]>([]);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<number | null>(null);

  useEffect(() => {
    fetchTables();
  }, []);

  const fetchTables = async () => {
    setLoading(true);
    try {
      const res = await cmdbApi.getTables();
      // 过滤掉分组文件夹，只显示真正的数据表
      const realTables = res.data.filter(table => 
        table.icon !== 'folder' && (!table.description || !table.description.startsWith('分组：'))
      );
      setTables(realTables);
      buildGraph(realTables);
    } catch (error) {
      console.error('获取数据表失败', error);
    } finally {
      setLoading(false);
    }
  };

  const buildGraph = (tableList: CMDBTable[]) => {
    const newNodes: Node[] = [];
    const newEdges: Edge[] = [];

    // 计算布局 - 圆形排列
    const centerX = 400;
    const centerY = 300;
    const radius = 200;

    tableList.forEach((table, index) => {
      const angle = (2 * Math.PI * index) / tableList.length - Math.PI / 2;
      newNodes.push({
        id: table.id,
        name: table.name,
        icon: table.icon || 'table',
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      });

      // 查找关联字段
      table.fields?.forEach((field: CMDBField) => {
        if (field.field_type === 'relation' && field.relation_table_id) {
          newEdges.push({
            from: table.id,
            to: field.relation_table_id,
            fromField: field.name,
            toField: 'id',
          });
        }
      });
    });

    setNodes(newNodes);
    setEdges(newEdges);
  };

  const getTableIcon = (icon: string) => {
    const icons: Record<string, string> = {
      server: '🖥️',
      app: '📱',
      key: '🔑',
      database: '🗄️',
      table: '📊',
    };
    return icons[icon] || '📋';
  };

  const filteredNodes = selectedTable
    ? nodes.filter((n) => {
        const connectedEdges = edges.filter(
          (e) => e.from === selectedTable || e.to === selectedTable
        );
        const connectedIds = new Set([
          selectedTable,
          ...connectedEdges.map((e) => (e.from === selectedTable ? e.to : e.from)),
        ]);
        return connectedIds.has(n.id);
      })
    : nodes;

  const filteredEdges = selectedTable
    ? edges.filter((e) => e.from === selectedTable || e.to === selectedTable)
    : edges;

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">加载中...</div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* 筛选器 */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg">关系图</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <Select
                value={selectedTable?.toString() || 'all'}
                onValueChange={(value) =>
                  setSelectedTable(value === 'all' ? null : parseInt(value))
                }
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="选择数据表筛选" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">显示全部</SelectItem>
                  {tables.map((table) => (
                    <SelectItem key={table.id} value={table.id.toString()}>
                      {getTableIcon(table.icon || 'table')} {table.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Badge variant="outline">
                {filteredNodes.length} 个表 / {filteredEdges.length} 个关联
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* 关系图 */}
        <Card className="bg-card border-border">
          <CardContent className="p-0">
            <div className="relative w-full h-[600px] bg-slate-900/50 rounded-lg overflow-hidden">
              <svg width="100%" height="100%" className="absolute inset-0">
                {/* 绘制连线 */}
                {filteredEdges.map((edge, index) => {
                  const fromNode = nodes.find((n) => n.id === edge.from);
                  const toNode = nodes.find((n) => n.id === edge.to);
                  if (!fromNode || !toNode) return null;

                  return (
                    <g key={index}>
                      <line
                        x1={fromNode.x}
                        y1={fromNode.y}
                        x2={toNode.x}
                        y2={toNode.y}
                        stroke="rgba(59, 130, 246, 0.5)"
                        strokeWidth="2"
                        strokeDasharray="5,5"
                      />
                      <text
                        x={(fromNode.x + toNode.x) / 2}
                        y={(fromNode.y + toNode.y) / 2 - 5}
                        fill="rgba(59, 130, 246, 0.8)"
                        fontSize="10"
                        textAnchor="middle"
                      >
                        {edge.fromField}
                      </text>
                    </g>
                  );
                })}

                {/* 绘制节点 */}
                {filteredNodes.map((node) => (
                  <g key={node.id}>
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={40}
                      fill="rgba(30, 41, 59, 0.9)"
                      stroke="rgba(59, 130, 246, 0.8)"
                      strokeWidth="2"
                      className="cursor-pointer hover:stroke-primary transition-colors"
                    />
                    <text
                      x={node.x}
                      y={node.y - 10}
                      fill="white"
                      fontSize="20"
                      textAnchor="middle"
                    >
                      {getTableIcon(node.icon)}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 15}
                      fill="white"
                      fontSize="12"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {node.name}
                    </text>
                  </g>
                ))}
              </svg>

              {filteredNodes.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-muted-foreground">
                    暂无数据，请先创建数据表并添加关联字段
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 关联列表 */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg">关联关系详情</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredEdges.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                暂无关联关系
              </div>
            ) : (
              <div className="space-y-2">
                {filteredEdges.map((edge, index) => {
                  const fromTable = tables.find((t) => t.id === edge.from);
                  const toTable = tables.find((t) => t.id === edge.to);
                  if (!fromTable || !toTable) return null;

                  return (
                    <div
                      key={index}
                      className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/50 border border-border"
                    >
                      <Badge variant="outline" className="bg-primary/10">
                        {getTableIcon(fromTable.icon || 'table')} {fromTable.name}
                      </Badge>
                      <span className="text-muted-foreground text-sm">
                        → {edge.fromField} →
                      </span>
                      <Badge variant="outline" className="bg-primary/10">
                        {getTableIcon(toTable.icon || 'table')} {toTable.name}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
