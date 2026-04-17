import axios from 'axios';

// 使用代理路由访问后端
export const api = axios.create({
  baseURL: '/api/proxy',
  paramsSerializer: {
    indexes: null,
  },
});

// 请求拦截器 - 添加路径参数和认证token
api.interceptors.request.use((config) => {
  // 添加路径参数
  if (config.url && !config.url.includes('path=')) {
    const originalPath = config.url;
    config.url = '';
    config.params = {
      ...config.params,
      path: originalPath,
    };
  }
  
  // 添加认证token
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('cmdb_token');
    if (token) {
      config.headers = config.headers || {};
      config.headers['Authorization'] = `Bearer ${token}`;
    }
  }
  
  return config;
});

// 响应拦截器 - 处理401未授权
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('cmdb_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ==================== 字段定义 ====================
export interface CMDBField {
  id: number;
  table_id: number;
  name: string;
  field_type: 'text' | 'number' | 'date' | 'datetime' | 'select' | 'multi_select' | 'relation' | 'url' | 'email' | 'phone' | 'checkbox' | 'textarea' | 'function' | 'file';
  options?: string[];
  relation_table_id?: number;
  function_id?: number;
  is_required?: boolean;
  is_unique?: boolean;
  default_value?: string;
  order: number;
  created_at: string;
}

export interface FieldCreate {
  name: string;
  field_type: string;
  options?: string[];
  relation_table_id?: number;
  function_id?: number;
  is_required?: boolean;
  is_unique?: boolean;
  default_value?: string;
  order?: number;
}

export interface FieldUpdate {
  name?: string;
  field_type?: string;
  options?: string[];
  relation_table_id?: number;
  function_id?: number;
  is_required?: boolean;
  is_unique?: boolean;
  default_value?: string;
  order?: number;
}

// ==================== 数据表 ====================
export interface CMDBTable {
  id: number;
  name: string;
  icon?: string;
  description?: string;
  group_name?: string;
  order: number;
  created_at: string;
  updated_at: string;
  fields?: CMDBField[];
}

export interface TableCreate {
  name: string;
  icon?: string;
  description?: string;
  group_name?: string;
  order?: number;
  fields?: FieldCreate[];
}

export interface TableUpdate {
  name?: string;
  icon?: string;
  description?: string;
  group_name?: string;
  order?: number;
}

export interface TableSummary {
  id: number;
  name: string;
  icon?: string;
  group_name?: string;
  record_count: number;
}

// ==================== 数据记录 ====================
export interface CMDBRecord {
  id: number;
  table_id: number;
  data: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface RecordCreate {
  data: Record<string, any>;
}

export interface RecordUpdate {
  data?: Record<string, any>;
}

export interface RecordDetail extends CMDBRecord {
  field_values?: Record<string, any>;
}

// ==================== 变更记录 ====================
export interface ChangeLog {
  id: number;
  table_id: number;
  record_id: number;
  field_id: number;
  field_name: string;
  old_value?: string;
  new_value?: string;
  change_reason?: string;
  changed_by?: string;
  changed_at: string;
}

// ==================== 关联选项 ====================
export interface RelationOption {
  id: number;
  label: string;
}

// ==================== 自定义函数 ====================
export interface CustomFunction {
  id: number;
  name: string;
  description?: string;
  code: string;
  trigger_type: 'manual' | 'scheduled' | 'on_change';
  trigger_config: Record<string, any>;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface FunctionTemplate {
  name: string;
  description: string;
  code: string;
  trigger_type: string;
}

// ==================== 提醒 ====================
export interface Alert {
  id: number;
  table_id?: number;
  record_id?: number;
  function_id?: number;
  message: string;
  severity: 'info' | 'warning' | 'error';
  is_read: number;
  created_at: string;
}

// ==================== 页面 ====================
export interface Page {
  id: number;
  title: string;
  content: any[];
  parent_id?: number;
  icon?: string;
  order: number;
  created_at: string;
  updated_at: string;
  children?: Page[];
}

// ==================== API方法 ====================
export const cmdbApi = {
  // 数据表
  getTables: () => api.get<CMDBTable[]>('/cmdb/tables'),
  getTablesSummary: () => api.get<TableSummary[]>('/cmdb/tables/summary'),
  getTable: (id: number) => api.get<CMDBTable>(`/cmdb/tables/${id}`),
  createTable: (data: TableCreate) => api.post<CMDBTable>('/cmdb/tables', data),
  updateTable: (id: number, data: TableUpdate) => api.put<CMDBTable>(`/cmdb/tables/${id}`, data),
  deleteTable: (id: number) => api.delete(`/cmdb/tables/${id}`),
  importTableFromExcel: (formData: FormData) => 
    api.post<CMDBTable>('/cmdb/tables/import-excel', formData),
  
  // 字段
  getFields: (tableId: number) => api.get<CMDBField[]>(`/cmdb/tables/${tableId}/fields`),
  createField: (tableId: number, data: FieldCreate) => api.post<CMDBField>(`/cmdb/tables/${tableId}/fields`, data),
  updateField: (id: number, data: FieldUpdate) => api.put<CMDBField>(`/cmdb/fields/${id}`, data),
  deleteField: (id: number) => api.delete(`/cmdb/fields/${id}`),
  reorderFields: (orders: {id: number, order: number}[]) => api.put('/cmdb/fields/reorder', orders),
  
  // 记录
  getRecords: (tableId: number, skip = 0, limit = 100) => 
    api.get<CMDBRecord[]>(`/cmdb/tables/${tableId}/records`, { params: { skip, limit } }),
  getRecord: (id: number) => api.get<RecordDetail>(`/cmdb/records/${id}`),
  createRecord: (tableId: number, data: RecordCreate) => api.post<CMDBRecord>(`/cmdb/tables/${tableId}/records`, data),
  updateRecord: (id: number, data: RecordUpdate) => api.put<CMDBRecord>(`/cmdb/records/${id}`, data),
  deleteRecord: (id: number) => api.delete(`/cmdb/records/${id}`),
  
  // 关联选项
  getRelationOptions: (tableId: number, search?: string) => 
    api.get<RelationOption[]>(`/cmdb/tables/${tableId}/relation-options`, { params: { search } }),
  
  // 变更历史
  getRecordHistory: (recordId: number) => api.get<ChangeLog[]>(`/cmdb/records/${recordId}/history`),
};

export const functionApi = {
  getAll: () => api.get<CustomFunction[]>('/functions'),
  getOne: (id: number) => api.get<CustomFunction>(`/functions/${id}`),
  create: (data: Partial<CustomFunction>) => api.post<CustomFunction>('/functions', data),
  update: (id: number, data: Partial<CustomFunction>) => api.put<CustomFunction>(`/functions/${id}`, data),
  delete: (id: number) => api.delete(`/functions/${id}`),
  execute: (id: number, tableId?: number, recordIds?: number[]) => 
    api.post(`/functions/${id}/execute`, recordIds, { params: { table_id: tableId } }),
  getTemplates: () => api.get<FunctionTemplate[]>('/functions/templates'),
};

export const alertApi = {
  getAll: (isRead?: number) => api.get<Alert[]>('/alerts', { params: { is_read: isRead } }),
  getUnreadCount: () => api.get<{ count: number }>('/alerts/unread-count'),
  create: (data: Partial<Alert>) => api.post<Alert>('/alerts', data),
  markAsRead: (id: number) => api.put(`/alerts/${id}/read`),
  markAllAsRead: () => api.put('/alerts/read-all'),
  delete: (id: number) => api.delete(`/alerts/${id}`),
};

export const pageApi = {
  getAll: (parentId?: number) => api.get<Page[]>('/pages', { params: { parent_id: parentId } }),
  getTree: () => api.get<Page[]>('/pages/tree'),
  getOne: (id: number) => api.get<Page>(`/pages/${id}`),
  create: (data: Partial<Page>) => api.post<Page>('/pages', data),
  update: (id: number, data: Partial<Page>) => api.put<Page>(`/pages/${id}`, data),
  delete: (id: number) => api.delete(`/pages/${id}`),
};

// ==================== 用户 ====================
export interface User {
  id: number;
  username: string;
  email: string;
  nickname?: string;
  avatar?: string;
  role: 'admin' | 'user';
  is_active: number;
  last_login?: string;
  created_at: string;
  updated_at: string;
}

export interface UserLogin {
  username: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

// ==================== 系统配置 ====================
export interface SystemConfig {
  id: number;
  key: string;
  value?: string;
  description?: string;
}

export interface AIConfig {
  provider: string;
  api_key: string;
  api_base: string;
  model: string;
  enabled: boolean;
}

// ==================== 操作日志 ====================
export interface OperationLog {
  id: number;
  user_id?: number;
  username?: string;
  action: string;
  module?: string;
  resource_type?: string;
  resource_id?: number;
  detail?: string;
  ip_address?: string;
  created_at: string;
}

// ==================== 分组 ====================
export interface TableGroup {
  name: string;
  count: number;
}

// ==================== 认证API ====================
export const authApi = {
  login: (data: UserLogin) => api.post<TokenResponse>('/auth/login', data),
  register: (data: { username: string; email: string; password: string; nickname?: string }) => 
    api.post<User>('/auth/register', data),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get<User>('/auth/me'),
  updateMe: (data: { nickname?: string; avatar?: string; password?: string }) => 
    api.put<User>('/auth/me', data),
  checkAuth: () => api.get<{ authenticated: boolean; user?: User }>('/auth/check'),
};

// ==================== 系统API ====================
export const systemApi = {
  getConfigs: () => api.get<SystemConfig[]>('/system/configs'),
  getConfig: (key: string) => api.get<{ key: string; value: string | null }>(`/system/configs/${key}`),
  setConfig: (key: string, value: string) => api.put(`/system/configs/${key}`, null, { params: { value } }),
  
  getAIConfig: () => api.get<AIConfig>('/system/ai-config'),
  setAIConfig: (config: AIConfig) => api.put('/system/ai-config', config),
  
  getUsers: () => api.get<User[]>('/system/users'),
  toggleUserStatus: (userId: number) => api.put(`/system/users/${userId}/status`),
  
  getLogs: (params?: { skip?: number; limit?: number; module?: string; action?: string }) => 
    api.get<{ items: OperationLog[]; total: number }>('/system/logs', { params }),
};

// ==================== AI API ====================
export const aiApi = {
  chat: (message: string, context?: Record<string, any>) => 
    api.post<{ response: string }>('/ai/chat', { message, context }),
  analyze: (data: Record<string, any>) => 
    api.post<{ analysis: string }>('/ai/analyze', data),
  testConfig: (config: AIConfig) => 
    api.post<{ success: boolean; message: string; response?: string }>('/ai/test', config),
};

// ==================== 数据源 ====================
export interface DataSource {
  id: number;
  name: string;
  type: 'mysql' | 'postgresql' | 'sqlserver' | 'http_api';
  host?: string;
  port?: number;
  database_name?: string;
  username?: string;
  api_url?: string;
  api_key?: string;
  headers?: Record<string, string>;
  connection_timeout: number;
  query_timeout: number;
  pool_size: number;
  max_overflow: number;
  status: 'active' | 'inactive' | 'error';
  last_test_at?: string;
  last_error?: string;
  created_at: string;
  updated_at: string;
}

export interface DataSourceCreate {
  name: string;
  type: 'mysql' | 'postgresql' | 'sqlserver' | 'http_api';
  host?: string;
  port?: number;
  database_name?: string;
  username?: string;
  password?: string;
  api_url?: string;
  api_key?: string;
  headers?: Record<string, string>;
  connection_timeout?: number;
  query_timeout?: number;
  pool_size?: number;
  max_overflow?: number;
}

export interface DataSourceUpdate {
  name?: string;
  type?: 'mysql' | 'postgresql' | 'sqlserver' | 'http_api';
  host?: string;
  port?: number;
  database_name?: string;
  username?: string;
  password?: string;
  api_url?: string;
  api_key?: string;
  headers?: Record<string, string>;
  connection_timeout?: number;
  query_timeout?: number;
  pool_size?: number;
  max_overflow?: number;
  status?: string;
}

export interface DataSourceTestRequest {
  type: string;
  host?: string;
  port?: number;
  database_name?: string;
  username?: string;
  password?: string;
  api_url?: string;
  api_key?: string;
  headers?: Record<string, string>;
  connection_timeout?: number;
}

export interface DataSourceTestResponse {
  success: boolean;
  message: string;
  server_version?: string;
}

// ==================== IoT设备 ====================
export interface IoTDevice {
  id: number;
  name: string;
  code: string;
  device_type: 'camera' | 'sensor' | 'gateway' | 'actuator';
  data_source_id?: number;
  data_table_id?: number;
  parameters: Record<string, any>;
  status: 'online' | 'offline' | 'warning' | 'error';
  last_data_at?: string;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface IoTDeviceCreate {
  name: string;
  code: string;
  device_type: 'camera' | 'sensor' | 'gateway' | 'actuator';
  data_source_id?: number;
  data_table_id?: number;
  parameters?: Record<string, any>;
  metadata?: Record<string, any>;
}

export interface IoTDeviceUpdate {
  name?: string;
  code?: string;
  device_type?: 'camera' | 'sensor' | 'gateway' | 'actuator';
  data_source_id?: number;
  data_table_id?: number;
  parameters?: Record<string, any>;
  metadata?: Record<string, any>;
  status?: string;
}

export interface IoTDeviceDataCreate {
  data: Record<string, any>;
  timestamp?: string;
}

export interface IoTDeviceData {
  id: number;
  device_id: number;
  data: Record<string, any>;
  timestamp: string;
  created_at: string;
}

// ==================== 分组 ====================
export interface DataGroup {
  id: number;
  name: string;
  parent_id?: number;
  type: 'datasource' | 'device' | 'folder';
  icon?: string;
  order: number;
  created_at: string;
  updated_at: string;
}

export interface DataGroupCreate {
  name: string;
  parent_id?: number;
  type?: 'datasource' | 'device' | 'folder';
  icon?: string;
  order?: number;
}

export interface DataGroupUpdate {
  name?: string;
  parent_id?: number;
  type?: 'datasource' | 'device' | 'folder';
  icon?: string;
  order?: number;
}

export interface DataGroupTree extends DataGroup {
  children: DataGroupTree[];
}

export interface DataGroupReorderRequest {
  groups: Array<{
    id: number;
    parent_id?: number;
    order: number;
  }>;
}

// ==================== API 函数 ====================

// 数据源API
export const datasourceApi = {
  create: async (data: DataSourceCreate): Promise<DataSource> => {
    const res = await api.post('/api/datasources', data);
    return res.data;
  },
  
  list: async (skip = 0, limit = 100): Promise<DataSource[]> => {
    const res = await api.get('/api/datasources', { params: { skip, limit } });
    return res.data;
  },
  
  get: async (id: number): Promise<DataSource> => {
    const res = await api.get(`/api/datasources/${id}`);
    return res.data;
  },
  
  update: async (id: number, data: DataSourceUpdate): Promise<DataSource> => {
    const res = await api.put(`/api/datasources/${id}`, data);
    return res.data;
  },
  
  delete: async (id: number): Promise<void> => {
    await api.delete(`/api/datasources/${id}`);
  },
  
  test: async (id: number): Promise<DataSourceTestResponse> => {
    const res = await api.post(`/api/datasources/${id}/test`);
    return res.data;
  },
  
  getStatus: async (id: number): Promise<{status: string; last_test_at?: string; last_error?: string}> => {
    const res = await api.get(`/api/datasources/${id}/status`);
    return res.data;
  },
  
  reconnect: async (id: number): Promise<{message: string}> => {
    const res = await api.post(`/api/datasources/${id}/reconnect`);
    return res.data;
  },
};

// IoT设备API
export const iotDeviceApi = {
  create: async (data: IoTDeviceCreate): Promise<IoTDevice> => {
    const res = await api.post('/api/iot/devices', data);
    return res.data;
  },
  
  list: async (params?: {
    skip?: number;
    limit?: number;
    data_source_id?: number;
    device_type?: string;
    status?: string;
  }): Promise<IoTDevice[]> => {
    const res = await api.get('/api/iot/devices', { params });
    return res.data;
  },
  
  get: async (id: number): Promise<IoTDevice> => {
    const res = await api.get(`/api/iot/devices/${id}`);
    return res.data;
  },
  
  update: async (id: number, data: IoTDeviceUpdate): Promise<IoTDevice> => {
    const res = await api.put(`/api/iot/devices/${id}`, data);
    return res.data;
  },
  
  delete: async (id: number): Promise<void> => {
    await api.delete(`/api/iot/devices/${id}`);
  },
  
  uploadData: async (id: number, data: IoTDeviceDataCreate): Promise<IoTDeviceData> => {
    const res = await api.post(`/api/iot/devices/${id}/data`, data);
    return res.data;
  },
  
  getData: async (id: number, params?: {
    skip?: number;
    limit?: number;
    start_time?: string;
    end_time?: string;
  }): Promise<IoTDeviceData[]> => {
    const res = await api.get(`/api/iot/devices/${id}/data`, { params });
    return res.data;
  },
};

// 分组API
export const groupApi = {
  create: async (data: DataGroupCreate): Promise<DataGroup> => {
    const res = await api.post('/api/groups', data);
    return res.data;
  },
  
  getTree: async (): Promise<DataGroupTree[]> => {
    const res = await api.get('/api/groups');
    return res.data;
  },
  
  get: async (id: number): Promise<DataGroup> => {
    const res = await api.get(`/api/groups/${id}`);
    return res.data;
  },
  
  update: async (id: number, data: DataGroupUpdate): Promise<DataGroup> => {
    const res = await api.put(`/api/groups/${id}`, data);
    return res.data;
  },
  
  delete: async (id: number): Promise<void> => {
    await api.delete(`/api/groups/${id}`);
  },
  
  reorder: async (data: DataGroupReorderRequest): Promise<{message: string}> => {
    const res = await api.put('/api/groups/reorder', data);
    return res.data;
  },
};

// ==================== 协议管理 ====================
export interface Protocol {
  id: number;
  name: string;
  code: string;
  version: string;
  description?: string;
  protocol_type: string;
  transport_layer: string;
  port?: number;
  host?: string;
  auth_type: string;
  config?: Record<string, any>;
  spec_document?: Record<string, any>;
  test_script?: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface ProtocolCreate {
  name: string;
  code: string;
  version?: string;
  description?: string;
  protocol_type: string;
  transport_layer?: string;
  port?: number;
  host?: string;
  auth_type?: string;
  config?: Record<string, any>;
  spec_document?: Record<string, any>;
  test_script?: string;
  is_active?: number;
}

export interface ProtocolUpdate {
  name?: string;
  code?: string;
  version?: string;
  description?: string;
  protocol_type?: string;
  transport_layer?: string;
  port?: number;
  host?: string;
  auth_type?: string;
  config?: Record<string, any>;
  spec_document?: Record<string, any>;
  test_script?: string;
  is_active?: number;
}

export interface ProtocolTestRequest {
  protocol_type: string;
  host?: string;
  port?: number;
  config?: Record<string, any>;
}

export interface ProtocolTestResponse {
  success: boolean;
  message: string;
  response_time?: number;
}

// 协议API
export const protocolApi = {
  create: async (data: ProtocolCreate): Promise<Protocol> => {
    const res = await api.post('/api/protocols', data);
    return res.data;
  },
  
  list: async (params?: {
    skip?: number;
    limit?: number;
    protocol_type?: string;
    is_active?: number;
  }): Promise<Protocol[]> => {
    const res = await api.get('/api/protocols', { params });
    return res.data;
  },
  
  get: async (id: number): Promise<Protocol> => {
    const res = await api.get(`/api/protocols/${id}`);
    return res.data;
  },
  
  update: async (id: number, data: ProtocolUpdate): Promise<Protocol> => {
    const res = await api.put(`/api/protocols/${id}`, data);
    return res.data;
  },
  
  delete: async (id: number): Promise<void> => {
    await api.delete(`/api/protocols/${id}`);
  },
  
  test: async (data: ProtocolTestRequest): Promise<ProtocolTestResponse> => {
    const res = await api.post('/api/protocols/test', data);
    return res.data;
  },
  
  getSensors: async (id: number): Promise<any[]> => {
    const res = await api.get(`/api/protocols/${id}/sensors`);
    return res.data;
  },
};

// ==================== 物联传感器 ====================
export interface Sensor {
  id: number;
  name: string;
  code: string;
  sensor_type: string;
  manufacturer?: string;
  model?: string;
  serial_number?: string;
  protocol_id?: number;
  data_source_id?: number;
  latitude?: string;
  longitude?: string;
  location?: string;
  install_date?: string;
  parameters?: Record<string, any>;
  metadata?: Record<string, any>;
  is_active: number;
  status: string;
  last_data_at?: string;
  last_comm_at?: string;
  created_at: string;
  updated_at: string;
}

export interface SensorCreate {
  name: string;
  code: string;
  sensor_type: string;
  manufacturer?: string;
  model?: string;
  serial_number?: string;
  protocol_id?: number;
  data_source_id?: number;
  latitude?: string;
  longitude?: string;
  location?: string;
  install_date?: string;
  parameters?: Record<string, any>;
  metadata?: Record<string, any>;
  is_active?: number;
}

export interface SensorUpdate {
  name?: string;
  code?: string;
  sensor_type?: string;
  manufacturer?: string;
  model?: string;
  serial_number?: string;
  protocol_id?: number;
  data_source_id?: number;
  latitude?: string;
  longitude?: string;
  location?: string;
  install_date?: string;
  parameters?: Record<string, any>;
  metadata?: Record<string, any>;
  status?: string;
  is_active?: number;
}

export interface SensorDataCreate {
  data: Record<string, any>;
  quality?: string;
  timestamp?: string;
}

export interface SensorData {
  id: number;
  sensor_id: number;
  data: Record<string, any>;
  quality: string;
  timestamp: string;
  created_at: string;
}

export interface SensorAlertCreate {
  alert_type: string;
  severity?: string;
  threshold_value?: string;
  actual_value?: string;
  message: string;
}

export interface SensorAlert {
  id: number;
  sensor_id: number;
  alert_type: string;
  severity: string;
  threshold_value?: string;
  actual_value?: string;
  message: string;
  is_resolved: number;
  resolved_at?: string;
  resolved_by?: string;
  created_at: string;
}

export interface SensorStatistics {
  total: number;
  online: number;
  offline: number;
  warning: number;
  error: number;
  by_type: Record<string, number>;
}

// ==================== SQL终端 ====================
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

export interface SQLDataSource {
  id: number;
  name: string;
  type: string;
  status: string;
  host: string;
  port: number;
  database_name: string;
}

// 传感器API
export const sensorApi = {
  create: async (data: SensorCreate): Promise<Sensor> => {
    const res = await api.post('/api/sensors', data);
    return res.data;
  },
  
  list: async (params?: {
    skip?: number;
    limit?: number;
    protocol_id?: number;
    data_source_id?: number;
    sensor_type?: string;
    status?: string;
    is_active?: number;
    search?: string;
  }): Promise<Sensor[]> => {
    const res = await api.get('/api/sensors', { params });
    return res.data;
  },
  
  get: async (id: number): Promise<Sensor> => {
    const res = await api.get(`/api/sensors/${id}`);
    return res.data;
  },
  
  update: async (id: number, data: SensorUpdate): Promise<Sensor> => {
    const res = await api.put(`/api/sensors/${id}`, data);
    return res.data;
  },
  
  delete: async (id: number): Promise<void> => {
    await api.delete(`/api/sensors/${id}`);
  },
  
  getStatistics: async (): Promise<SensorStatistics> => {
    const res = await api.get('/api/sensors/statistics');
    return res.data;
  },
  
  uploadData: async (id: number, data: SensorDataCreate): Promise<SensorData> => {
    const res = await api.post(`/api/sensors/${id}/data`, data);
    return res.data;
  },
  
  getData: async (id: number, params?: {
    skip?: number;
    limit?: number;
    start_time?: string;
    end_time?: string;
    quality?: string;
  }): Promise<SensorData[]> => {
    const res = await api.get(`/api/sensors/${id}/data`, { params });
    return res.data;
  },
  
  getAlerts: async (id: number, params?: {
    skip?: number;
    limit?: number;
    is_resolved?: number;
    severity?: string;
  }): Promise<SensorAlert[]> => {
    const res = await api.get(`/api/sensors/${id}/alerts`, { params });
    return res.data;
  },
  
  createAlert: async (id: number, data: SensorAlertCreate): Promise<SensorAlert> => {
    const res = await api.post(`/api/sensors/${id}/alerts`, data);
    return res.data;
  },
  
  resolveAlert: async (id: number, alertId: number, resolvedBy?: string): Promise<SensorAlert> => {
    const res = await api.put(`/api/sensors/${id}/alerts/${alertId}/resolve`, { resolved_by: resolvedBy });
    return res.data;
  },
  
  updateStatus: async (id: number, status: string): Promise<{message: string; status: string}> => {
    const res = await api.post(`/api/sensors/${id}/status`, null, { params: { status } });
    return res.data;
  },
};

// ==================== SQL终端API ====================
export const sqlApi = {
  execute: async (data: SQLExecuteRequest): Promise<SQLExecuteResponse> => {
    const res = await api.post('/api/sql/execute', data);
    return res.data;
  },
  
  getDataSources: async (): Promise<SQLDataSource[]> => {
    const res = await api.get('/api/sql/data-sources');
    return res.data;
  },
  
  getTables: async (dataSourceId: number): Promise<string[]> => {
    const res = await api.get('/api/sql/tables', { params: { data_source_id: dataSourceId } });
    return res.data;
  },
};
