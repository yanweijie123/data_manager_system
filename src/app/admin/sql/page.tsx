'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import MainLayout from '@/components/layout/main-layout';
import { 
  Play, 
  Save, 
  Clock, 
  Trash2, 
  Copy, 
  CheckCircle2, 
  XCircle, 
  Loader2,
  Search,
  Database,
  Table,
  RefreshCw,
  History,
  BookOpen,
  AlertCircle
} from 'lucide-react';
import { sqlApi, SQLExecuteRequest, SQLExecuteResponse, SQLDataSource } from '@/lib/api';

interface QueryHistory {
  id: string;
  sql: string;
  executed_at: string;
  success: boolean;
  row_count?: number;
  error?: string;
  data_source_id?: number;
  data_source_name?: string;
}

interface QueryResult {
  columns: string[];
  rows: Record<string, any>[];
  row_count: number;
  execution_time: number;
}

interface SavedQuery {
  id: string;
  name: string;
  sql: string;
  description?: string;
  created_at: string;
}

export default function SQLConsolePage() {
  const [sql, setSql] = useState('SELECT * FROM sensors LIMIT 10;');
  const [results, setResults] = useState<QueryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<QueryHistory[]>([]);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [savedQueries, setSavedQueries] = useState<SavedQuery[]>([]);
  const [queryName, setQueryName] = useState('');
  const [queryDescription, setQueryDescription] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  
  const [dataSources, setDataSources] = useState<SQLDataSource[]>([]);
  const [selectedDataSource, setSelectedDataSource] = useState<string>('');
  const [tables, setTables] = useState<string[]>([]);
  const [loadingDataSources, setLoadingDataSources] = useState(false);
  const [loadingTables, setLoadingTables] = useState(false);

  useEffect(() => {
    loadHistory();
    loadSavedQueries();
    loadDataSources();
  }, []);

  useEffect(() => {
    if (selectedDataSource) {
      loadTables(parseInt(selectedDataSource));
    } else {
      setTables([]);
    }
  }, [selectedDataSource]);

  const loadHistory = () => {
    try {
      const saved = localStorage.getItem('sql-query-history');
      if (saved) {
        setHistory(JSON.parse(saved));
      }
    } catch {
      setHistory([]);
    }
  };

  const loadSavedQueries = () => {
    try {
      const saved = localStorage.getItem('sql-saved-queries');
      if (saved) {
        setSavedQueries(JSON.parse(saved));
      }
    } catch {
      setSavedQueries([]);
    }
  };

  const loadDataSources = async () => {
    try {
      setLoadingDataSources(true);
      const data = await sqlApi.getDataSources();
      setDataSources(data);
    } catch (error) {
      console.error('Failed to load data sources:', error);
      toast.error('加载数据源失败');
    } finally {
      setLoadingDataSources(false);
    }
  };

  const loadTables = async (dataSourceId: number) => {
    try {
      setLoadingTables(true);
      const data = await sqlApi.getTables(dataSourceId);
      setTables(data);
    } catch (error) {
      console.error('Failed to load tables:', error);
      toast.error('加载表列表失败');
    } finally {
      setLoadingTables(false);
    }
  };

  const saveToHistory = (query: QueryHistory) => {
    const updated = [query, ...history.filter(h => h.id !== query.id)].slice(0, 50);
    setHistory(updated);
    localStorage.setItem('sql-query-history', JSON.stringify(updated));
  };

  const validateSQL = (sql: string): { valid: boolean; message?: string } => {
    const trimmed = sql.trim();
    
    if (!trimmed) {
      return { valid: false, message: '请输入SQL语句' };
    }

    const dangerousKeywords = ['DROP', 'TRUNCATE', 'DELETE', 'ALTER', 'INSERT', 'UPDATE', 'GRANT', 'REVOKE', 'EXEC', 'EXECUTE'];
    const sqlUpper = trimmed.toUpperCase();
    
    for (const keyword of dangerousKeywords) {
      const pattern = new RegExp('\\b' + keyword + '\\b');
      if (pattern.test(sqlUpper)) {
        return { valid: false, message: `不允许执行危险SQL语句: ${keyword}` };
      }
    }

    const allowedPrefixes = ['SELECT', 'SHOW', 'DESCRIBE', 'EXPLAIN'];
    const hasValidPrefix = allowedPrefixes.some(prefix => sqlUpper.startsWith(prefix));
    
    if (!hasValidPrefix) {
      return { valid: false, message: '只允许执行 SELECT、SHOW、DESCRIBE、EXPLAIN 语句' };
    }

    return { valid: true };
  };

  const executeQuery = async () => {
    const validation = validateSQL(sql);
    if (!validation.valid) {
      toast.error(validation.message);
      return;
    }

    if (!selectedDataSource) {
      toast.error('请先选择数据源');
      return;
    }

    setLoading(true);
    setError(null);
    setResults(null);

    const startTime = Date.now();
    const queryId = `q-${Date.now()}`;
    const dataSource = dataSources.find(ds => ds.id === parseInt(selectedDataSource));

    try {
      const request: SQLExecuteRequest = {
        sql,
        data_source_id: parseInt(selectedDataSource),
        limit: 1000
      };

      const data: SQLExecuteResponse = await sqlApi.execute(request);

      const executionTime = Date.now() - startTime;
      
      const queryHistory: QueryHistory = {
        id: queryId,
        sql,
        executed_at: new Date().toISOString(),
        success: true,
        row_count: data.row_count || 0,
        data_source_id: parseInt(selectedDataSource),
        data_source_name: dataSource?.name
      };
      saveToHistory(queryHistory);

      setResults({
        columns: data.columns || [],
        rows: data.rows || [],
        row_count: data.row_count || 0,
        execution_time: executionTime,
      });

      toast.success(`查询成功，返回 ${data.row_count || 0} 行，耗时 ${executionTime}ms`);
    } catch (err: any) {
      const executionTime = Date.now() - startTime;
      
      const queryHistory: QueryHistory = {
        id: queryId,
        sql,
        executed_at: new Date().toISOString(),
        success: false,
        error: err.response?.data?.detail || err.message || '查询执行失败',
        data_source_id: parseInt(selectedDataSource),
        data_source_name: dataSource?.name
      };
      saveToHistory(queryHistory);

      const errorMsg = err.response?.data?.detail || err.message || '查询执行失败';
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const saveQuery = () => {
    if (!queryName.trim()) {
      toast.error('请输入查询名称');
      return;
    }

    const newQuery: SavedQuery = {
      id: `sq-${Date.now()}`,
      name: queryName,
      sql,
      description: queryDescription,
      created_at: new Date().toISOString(),
    };

    const updated = [newQuery, ...savedQueries.filter(q => q.id !== newQuery.id)];
    setSavedQueries(updated);
    localStorage.setItem('sql-saved-queries', JSON.stringify(updated));
    
    setShowSaveDialog(false);
    setQueryName('');
    setQueryDescription('');
    toast.success('查询已保存');
  };

  const loadQuery = (query: SavedQuery | QueryHistory) => {
    setSql(query.sql);
    if ('data_source_id' in query && query.data_source_id) {
      setSelectedDataSource(query.data_source_id.toString());
    }
    toast.success('查询已加载');
  };

  const deleteQuery = (id: string) => {
    const updated = savedQueries.filter(q => q.id !== id);
    setSavedQueries(updated);
    localStorage.setItem('sql-saved-queries', JSON.stringify(updated));
    toast.success('查询已删除');
  };

  const deleteHistoryItem = (id: string) => {
    const updated = history.filter(h => h.id !== id);
    setHistory(updated);
    localStorage.setItem('sql-query-history', JSON.stringify(updated));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('已复制到剪贴板');
  };

  const filteredHistory = history.filter(h => 
    h.sql.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredSavedQueries = savedQueries.filter(q => 
    q.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    q.sql.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">SQL终端</h1>
            <p className="text-muted-foreground mt-1">执行SQL查询和管理数据</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-3 space-y-6">
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center justify-between">
                  <span>SQL编辑器</span>
                  <div className="flex items-center gap-2">
                    {loadingDataSources ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Select value={selectedDataSource} onValueChange={setSelectedDataSource}>
                        <SelectTrigger className="w-[250px]">
                          <SelectValue placeholder="选择数据源" />
                        </SelectTrigger>
                        <SelectContent>
                          {dataSources.map((ds) => (
                            <SelectItem key={ds.id} value={ds.id.toString()}>
                              <div className="flex items-center gap-2">
                                <Database className="h-4 w-4" />
                                <span>{ds.name}</span>
                                <Badge variant="secondary" className="ml-2">{ds.type}</Badge>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <Button onClick={loadDataSources} variant="outline" size="sm">
                      <RefreshCw className="h-4 w-4 mr-2" />
                      刷新
                    </Button>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4">
                  <div>
                    <Label>SQL语句</Label>
                    <textarea
                      value={sql}
                      onChange={(e) => setSql(e.target.value)}
                      className="w-full h-40 font-mono text-sm p-4 border rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                      placeholder="输入SQL语句..."
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                      只允许执行 SELECT、SHOW、DESCRIBE、EXPLAIN 语句
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={executeQuery} disabled={loading || !selectedDataSource}>
                        {loading ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4 mr-2" />
                        )}
                        执行
                      </Button>
                      <Button onClick={() => setShowSaveDialog(true)} variant="outline">
                        <Save className="h-4 w-4 mr-2" />
                        保存
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {error && (
              <Card className="border-destructive">
                <CardHeader className="pb-2">
                  <CardTitle className="text-destructive flex items-center gap-2">
                    <AlertCircle className="h-5 w-5" />
                    执行错误
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-destructive">{error}</p>
                </CardContent>
              </Card>
            )}

            {results && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Table className="h-5 w-5" />
                      查询结果
                    </span>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>{results.row_count} 行</span>
                      <span>{results.execution_time}ms</span>
                      <Button variant="ghost" size="sm" onClick={() => copyToClipboard(JSON.stringify(results.rows, null, 2))}>
                        <Copy className="h-4 w-4 mr-2" />
                        复制
                      </Button>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          {results.columns.map((col) => (
                            <th key={col} className="text-left py-2 px-3 font-medium">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {results.rows.map((row, idx) => (
                          <tr key={idx} className="border-b hover:bg-muted/50">
                            {results.columns.map((col) => (
                              <td key={col} className="py-2 px-3">
                                {row[col] !== null && row[col] !== undefined 
                                  ? String(row[col])
                                  : <span className="text-muted-foreground italic">NULL</span>
                                }
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}

            {selectedDataSource && tables.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2">
                    {loadingTables ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Table className="h-5 w-5" />
                    )}
                    表列表
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {tables.map((table) => (
                      <Badge 
                        key={table} 
                        variant="secondary" 
                        className="cursor-pointer hover:bg-muted"
                        onClick={() => setSql(`SELECT * FROM ${table} LIMIT 10;`)}
                      >
                        {table}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Search className="h-4 w-4" />
                  搜索
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Input
                  placeholder="搜索查询..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </CardContent>
            </Card>

            <Tabs defaultValue="history" className="w-full">
              <TabsList className="w-full">
                <TabsTrigger value="history" className="flex-1">
                  <History className="h-4 w-4 mr-2" />
                  历史
                </TabsTrigger>
                <TabsTrigger value="saved" className="flex-1">
                  <BookOpen className="h-4 w-4 mr-2" />
                  保存
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="history" className="space-y-2 mt-4">
                {filteredHistory.length === 0 ? (
                  <Card>
                    <CardContent className="py-8 text-center text-muted-foreground">
                      暂无查询历史
                    </CardContent>
                  </Card>
                ) : (
                  filteredHistory.map((item) => (
                    <Card key={item.id} className="cursor-pointer hover:bg-muted/50">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0" onClick={() => loadQuery(item)}>
                            <div className="flex items-center gap-2 mb-1">
                              {item.success ? (
                                <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
                              ) : (
                                <XCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
                              )}
                              {item.data_source_name && (
                                <Badge variant="outline" className="text-xs">
                                  {item.data_source_name}
                                </Badge>
                              )}
                              {item.row_count !== undefined && item.success && (
                                <span className="text-xs text-muted-foreground">
                                  {item.row_count} 行
                                </span>
                              )}
                            </div>
                            <code className="text-xs block truncate text-muted-foreground">
                              {item.sql}
                            </code>
                            <div className="text-xs text-muted-foreground mt-1">
                              {new Date(item.executed_at).toLocaleString()}
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteHistoryItem(item.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </TabsContent>
              
              <TabsContent value="saved" className="space-y-2 mt-4">
                {filteredSavedQueries.length === 0 ? (
                  <Card>
                    <CardContent className="py-8 text-center text-muted-foreground">
                      暂无保存的查询
                    </CardContent>
                  </Card>
                ) : (
                  filteredSavedQueries.map((item) => (
                    <Card key={item.id} className="cursor-pointer hover:bg-muted/50">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0" onClick={() => loadQuery(item)}>
                            <div className="font-medium mb-1">{item.name}</div>
                            {item.description && (
                              <div className="text-sm text-muted-foreground mb-1">
                                {item.description}
                              </div>
                            )}
                            <code className="text-xs block truncate text-muted-foreground">
                              {item.sql}
                            </code>
                            <div className="text-xs text-muted-foreground mt-1">
                              {new Date(item.created_at).toLocaleString()}
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteQuery(item.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>保存查询</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="queryName">查询名称 *</Label>
              <Input
                id="queryName"
                value={queryName}
                onChange={(e) => setQueryName(e.target.value)}
                placeholder="输入查询名称"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="queryDesc">描述（可选）</Label>
              <Input
                id="queryDesc"
                value={queryDescription}
                onChange={(e) => setQueryDescription(e.target.value)}
                placeholder="输入查询描述"
              />
            </div>
            <div className="p-3 bg-muted/30 rounded-lg">
              <div className="text-xs text-muted-foreground mb-1">SQL语句预览</div>
              <pre className="text-xs font-mono truncate whitespace-nowrap overflow-hidden">
                {sql}
              </pre>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>
              取消
            </Button>
            <Button onClick={saveQuery}>
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
