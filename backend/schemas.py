from pydantic import BaseModel, field_validator, model_validator
from typing import Optional, List, Dict, Any
from datetime import datetime
import json

# ==================== 字段定义 ====================
class FieldBase(BaseModel):
    name: str
    field_type: str  # text/number/date/datetime/select/multi_select/relation/url/email/phone/checkbox/textarea/function
    options: Optional[List[str]] = []  # 下拉选项
    relation_table_id: Optional[int] = None  # 关联的表ID
    function_id: Optional[int] = None  # 关联的函数ID（当字段类型为function时使用）
    is_required: Optional[bool] = False
    is_unique: Optional[bool] = False
    default_value: Optional[str] = None
    order: Optional[int] = 0

class FieldCreate(FieldBase):
    pass

class FieldUpdate(BaseModel):
    name: Optional[str] = None
    field_type: Optional[str] = None
    options: Optional[List[str]] = None
    relation_table_id: Optional[int] = None
    function_id: Optional[int] = None
    is_required: Optional[bool] = None
    is_unique: Optional[bool] = None
    default_value: Optional[str] = None
    order: Optional[int] = None

class FieldResponse(FieldBase):
    id: int
    table_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

# ==================== 数据表 ====================
class TableBase(BaseModel):
    name: str
    icon: Optional[str] = "table"
    description: Optional[str] = None
    group_name: Optional[str] = "默认分组"
    order: Optional[int] = 0

class TableCreate(TableBase):
    fields: Optional[List[FieldCreate]] = []  # 创建时可以同时创建字段

class TableUpdate(BaseModel):
    name: Optional[str] = None
    icon: Optional[str] = None
    description: Optional[str] = None
    group_name: Optional[str] = None
    order: Optional[int] = None

class TableResponse(TableBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class TableWithFields(TableResponse):
    fields: List[FieldResponse] = []

class TableSummary(BaseModel):
    id: int
    name: str
    icon: Optional[str]
    group_name: Optional[str] = "默认分组"
    record_count: int = 0

# ==================== 数据记录 ====================
class RecordBase(BaseModel):
    data: Dict[str, Any] = {}  # {field_id: value}

class RecordCreate(RecordBase):
    pass

class RecordUpdate(BaseModel):
    data: Optional[Dict[str, Any]] = None

class RecordResponse(RecordBase):
    id: int
    table_id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class RecordWithTable(RecordResponse):
    table: Optional[TableResponse] = None

class RecordDetail(RecordResponse):
    # 展开的字段值，包含关联数据
    field_values: Dict[str, Any] = {}

# ==================== 变更记录 ====================
class ChangeLogBase(BaseModel):
    table_id: int
    record_id: int
    field_id: int
    field_name: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    change_reason: Optional[str] = None
    changed_by: Optional[str] = None

class ChangeLogCreate(ChangeLogBase):
    pass

class ChangeLogResponse(ChangeLogBase):
    id: int
    changed_at: datetime
    
    class Config:
        from_attributes = True

# ==================== 自定义函数 ====================
class CustomFunctionBase(BaseModel):
    name: str
    description: Optional[str] = None
    code: str
    trigger_type: Optional[str] = "manual"
    trigger_config: Optional[Dict[str, Any]] = {}
    is_active: Optional[int] = 1

class CustomFunctionCreate(CustomFunctionBase):
    pass

class CustomFunctionUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    code: Optional[str] = None
    trigger_type: Optional[str] = None
    trigger_config: Optional[Dict[str, Any]] = None
    is_active: Optional[int] = None

class CustomFunctionResponse(CustomFunctionBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class FunctionExecutionResult(BaseModel):
    success: bool
    result: Optional[Any] = None
    error: Optional[str] = None
    alerts: List[Dict[str, Any]] = []

# ==================== 提醒 ====================
class AlertBase(BaseModel):
    table_id: Optional[int] = None
    record_id: Optional[int] = None
    function_id: Optional[int] = None
    message: str
    severity: Optional[str] = "info"

class AlertCreate(AlertBase):
    pass

class AlertResponse(AlertBase):
    id: int
    is_read: int
    created_at: datetime
    
    class Config:
        from_attributes = True

# ==================== 页面 ====================
class PageBase(BaseModel):
    title: str
    content: Optional[List[Dict[str, Any]]] = []
    parent_id: Optional[int] = None
    icon: Optional[str] = None
    order: Optional[int] = 0

class PageCreate(PageBase):
    pass

class PageUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[List[Dict[str, Any]]] = None
    parent_id: Optional[int] = None
    icon: Optional[str] = None
    order: Optional[int] = None

class PageResponse(PageBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class PageWithChildren(PageResponse):
    children: List["PageResponse"] = []

# ==================== 关联数据 ====================
class RelationOption(BaseModel):
    """关联字段的可选项"""
    id: int
    label: str  # 显示的标签（通常是主字段或名称字段）


# ==================== 用户 ====================
class UserBase(BaseModel):
    username: str
    email: str
    nickname: Optional[str] = None
    avatar: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    nickname: Optional[str] = None
    avatar: Optional[str] = None
    password: Optional[str] = None

class UserResponse(UserBase):
    id: int
    role: str
    is_active: int
    last_login: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class UserLogin(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# ==================== 系统配置 ====================
class SystemConfigBase(BaseModel):
    key: str
    value: Optional[str] = None
    description: Optional[str] = None

class SystemConfigCreate(SystemConfigBase):
    pass

class SystemConfigUpdate(BaseModel):
    value: Optional[str] = None
    description: Optional[str] = None

class SystemConfigResponse(SystemConfigBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

# AI配置
class AIConfig(BaseModel):
    provider: str = "openai"  # openai/azure/custom
    api_key: str = ""
    api_base: str = ""
    model: str = "gpt-4"
    enabled: bool = False

# ==================== 操作日志 ====================
class OperationLogBase(BaseModel):
    action: str
    module: Optional[str] = None
    resource_type: Optional[str] = None
    resource_id: Optional[int] = None
    detail: Optional[str] = None

class OperationLogCreate(OperationLogBase):
    pass

class OperationLogResponse(OperationLogBase):
    id: int
    user_id: Optional[int] = None
    username: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True

# ==================== 分组 ====================
class TableGroup(BaseModel):
    name: str
    count: int


# ==================== GIS监控点位 ====================
class MonitorPointBase(BaseModel):
    name: str
    code: str
    category: Optional[str] = "摄像头"
    latitude: str
    longitude: str
    address: Optional[str] = None
    status: Optional[str] = "offline"
    is_online: Optional[bool] = False
    stream_url: Optional[str] = None
    snapshot_url: Optional[str] = None
    parameters: Optional[Dict[str, Any]] = {}
    description: Optional[str] = None
    icon: Optional[str] = "camera"
    group_name: Optional[str] = "默认分组"

class MonitorPointCreate(MonitorPointBase):
    pass

class MonitorPointUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    category: Optional[str] = None
    latitude: Optional[str] = None
    longitude: Optional[str] = None
    address: Optional[str] = None
    status: Optional[str] = None
    is_online: Optional[bool] = None
    stream_url: Optional[str] = None
    snapshot_url: Optional[str] = None
    parameters: Optional[Dict[str, Any]] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    group_name: Optional[str] = None

class MonitorPointResponse(MonitorPointBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class MonitorPointSummary(BaseModel):
    id: int
    name: str
    code: str
    category: Optional[str]
    latitude: str
    longitude: str
    status: Optional[str]
    is_online: Optional[bool]
    icon: Optional[str]
    group_name: Optional[str]
    
    class Config:
        from_attributes = True


# ==================== 监控状态 ====================
class MonitorStatusBase(BaseModel):
    point_id: int
    is_online: Optional[bool] = False
    status: Optional[str] = None
    cpu_usage: Optional[str] = None
    memory_usage: Optional[str] = None
    disk_usage: Optional[str] = None
    network_speed: Optional[str] = None
    parameters: Optional[Dict[str, Any]] = {}

class MonitorStatusCreate(MonitorStatusBase):
    pass

class MonitorStatusResponse(MonitorStatusBase):
    id: int
    recorded_at: datetime
    
    class Config:
        from_attributes = True


# ==================== 监控报警 ====================
class MonitorAlertBase(BaseModel):
    point_id: int
    alert_type: str
    severity: Optional[str] = "warning"
    message: str
    parameters: Optional[Dict[str, Any]] = {}

class MonitorAlertCreate(MonitorAlertBase):
    pass

class MonitorAlertUpdate(BaseModel):
    is_read: Optional[bool] = None
    is_resolved: Optional[bool] = None
    resolved_by: Optional[str] = None

class MonitorAlertResponse(MonitorAlertBase):
    id: int
    is_read: bool
    is_resolved: bool
    resolved_at: Optional[datetime] = None
    resolved_by: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True


# ==================== 视频流 ====================
class VideoStreamBase(BaseModel):
    point_id: int
    stream_type: Optional[str] = "rtsp"
    stream_url: str
    stream_key: Optional[str] = None
    is_recording: Optional[bool] = False
    recording_path: Optional[str] = None
    parameters: Optional[Dict[str, Any]] = {}

class VideoStreamCreate(VideoStreamBase):
    pass

class VideoStreamUpdate(BaseModel):
    stream_type: Optional[str] = None
    stream_url: Optional[str] = None
    stream_key: Optional[str] = None
    is_recording: Optional[bool] = None
    recording_path: Optional[str] = None
    parameters: Optional[Dict[str, Any]] = None

class VideoStreamResponse(VideoStreamBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


# ==================== 监控统计 ====================
class MonitorStatistics(BaseModel):
    total_points: int
    online_points: int
    offline_points: int
    alert_count: int
    categories: Dict[str, int]
    groups: Dict[str, int]


# ==================== 测试连接 ====================
class TestConnectionRequest(BaseModel):
    stream_url: str


class TestConnectionResponse(BaseModel):
    success: bool
    message: str
    details: Optional[Dict[str, Any]] = None

# ==================== 数据源 ====================
class DataSourceBase(BaseModel):
    name: str
    type: str
    host: Optional[str] = None
    port: Optional[int] = None
    database_name: Optional[str] = None
    username: Optional[str] = None
    password: Optional[str] = None
    api_url: Optional[str] = None
    api_key: Optional[str] = None
    headers: Optional[Dict[str, str]] = {}
    connection_timeout: Optional[int] = 30
    query_timeout: Optional[int] = 60
    pool_size: Optional[int] = 10
    max_overflow: Optional[int] = 20

class DataSourceCreate(DataSourceBase):
    pass

class DataSourceUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    host: Optional[str] = None
    port: Optional[int] = None
    database_name: Optional[str] = None
    username: Optional[str] = None
    password: Optional[str] = None
    api_url: Optional[str] = None
    api_key: Optional[str] = None
    headers: Optional[Dict[str, str]] = None
    connection_timeout: Optional[int] = None
    query_timeout: Optional[int] = None
    pool_size: Optional[int] = None
    max_overflow: Optional[int] = None
    status: Optional[str] = None

class DataSourceResponse(BaseModel):
    id: int
    name: str
    type: str
    host: Optional[str] = None
    port: Optional[int] = None
    database_name: Optional[str] = None
    username: Optional[str] = None
    api_url: Optional[str] = None
    api_key: Optional[str] = None
    headers: Optional[Dict[str, str]] = {}
    connection_timeout: Optional[int] = 30
    query_timeout: Optional[int] = 60
    pool_size: Optional[int] = 10
    max_overflow: Optional[int] = 20
    status: str
    last_test_at: Optional[datetime] = None
    last_error: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

    @model_validator(mode='before')
    @classmethod
    def map_encrypted_password(cls, values):
        if hasattr(values, 'encrypted_password'):
            if hasattr(values, 'headers') and isinstance(values.headers, str):
                try:
                    setattr(values, 'headers', json.loads(values.headers))
                except:
                    setattr(values, 'headers', {})
        return values

    @field_validator('headers', mode='before')
    @classmethod
    def parse_headers_json(cls, v):
        if isinstance(v, str):
            try:
                return json.loads(v)
            except:
                return {}
        return v or {}

class DataSourceTestRequest(BaseModel):
    type: str
    host: Optional[str] = None
    port: Optional[int] = None
    database_name: Optional[str] = None
    username: Optional[str] = None
    password: Optional[str] = None
    api_url: Optional[str] = None
    api_key: Optional[str] = None
    headers: Optional[Dict[str, str]] = {}
    connection_timeout: Optional[int] = 30

class DataSourceTestResponse(BaseModel):
    success: bool
    message: str
    server_version: Optional[str] = None

# ==================== IoT设备 ====================
class IoTDeviceBase(BaseModel):
    name: str
    code: str
    device_type: str
    data_source_id: Optional[int] = None
    data_table_id: Optional[int] = None
    parameters: Optional[Dict[str, Any]] = {}
    metadata: Optional[Dict[str, Any]] = {}

class IoTDeviceCreate(IoTDeviceBase):
    pass

class IoTDeviceUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    device_type: Optional[str] = None
    data_source_id: Optional[int] = None
    data_table_id: Optional[int] = None
    parameters: Optional[Dict[str, Any]] = None
    metadata: Optional[Dict[str, Any]] = None
    status: Optional[str] = None

class IoTDeviceResponse(IoTDeviceBase):
    id: int
    status: str
    last_data_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

    @model_validator(mode='before')
    @classmethod
    def map_device_metadata(cls, values):
        if hasattr(values, 'device_metadata'):
            values_dict = {}
            for field in ['id', 'name', 'code', 'device_type', 'data_source_id', 'data_table_id', 'status', 'last_data_at', 'created_at', 'updated_at']:
                val = getattr(values, field, None)
                if val is not None:
                    values_dict[field] = val
            params = getattr(values, 'parameters', None)
            values_dict['parameters'] = params if params is not None else {}
            meta = getattr(values, 'device_metadata', None)
            values_dict['metadata'] = meta if meta is not None else {}
            return values_dict
        return values

    @field_validator('parameters', 'metadata', mode='before')
    @classmethod
    def parse_json_fields(cls, v):
        if isinstance(v, str):
            try:
                return json.loads(v)
            except:
                return {}
        return v or {}

class IoTDeviceDataCreate(BaseModel):
    data: Dict[str, Any]
    timestamp: Optional[datetime] = None

class IoTDeviceDataResponse(BaseModel):
    id: int
    device_id: int
    data: Dict[str, Any]
    timestamp: datetime
    created_at: datetime

    class Config:
        from_attributes = True

# ==================== 分组 ====================
class DataGroupBase(BaseModel):
    name: str
    parent_id: Optional[int] = None
    type: Optional[str] = 'folder'
    icon: Optional[str] = None
    order: Optional[int] = 0

class DataGroupCreate(DataGroupBase):
    pass

class DataGroupUpdate(BaseModel):
    name: Optional[str] = None
    parent_id: Optional[int] = None
    type: Optional[str] = None
    icon: Optional[str] = None
    order: Optional[int] = None

class DataGroupResponse(DataGroupBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class DataGroupTreeResponse(BaseModel):
    id: int
    name: str
    parent_id: Optional[int] = None
    type: str
    icon: Optional[str] = None
    order: int
    children: List['DataGroupTreeResponse'] = []

    class Config:
        from_attributes = True

class DataGroupReorderRequest(BaseModel):
    groups: List[Dict[str, Any]]

# ==================== 数据查询 ====================
class DataQueryFilter(BaseModel):
    field: str
    operator: str
    value: Any

class DataQueryRequest(BaseModel):
    data_source_id: int
    table_name: Optional[str] = None
    api_endpoint: Optional[str] = None
    filters: Optional[List[DataQueryFilter]] = []
    page: Optional[int] = 1
    page_size: Optional[int] = 100
    sort_by: Optional[str] = None
    sort_order: Optional[str] = 'asc'

class DataQueryResponse(BaseModel):
    data: List[Dict[str, Any]]
    total: int
    page: int
    page_size: int


# ==================== 协议管理 ====================
class ProtocolBase(BaseModel):
    name: str
    code: str
    version: Optional[str] = "1.0"
    description: Optional[str] = None
    protocol_type: str
    transport_layer: Optional[str] = "tcp"
    port: Optional[int] = None
    host: Optional[str] = None
    auth_type: Optional[str] = "none"
    config: Optional[Dict[str, Any]] = {}
    spec_document: Optional[Dict[str, Any]] = {}
    test_script: Optional[str] = None
    is_active: Optional[int] = 1

class ProtocolCreate(ProtocolBase):
    pass

class ProtocolUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    version: Optional[str] = None
    description: Optional[str] = None
    protocol_type: Optional[str] = None
    transport_layer: Optional[str] = None
    port: Optional[int] = None
    host: Optional[str] = None
    auth_type: Optional[str] = None
    config: Optional[Dict[str, Any]] = None
    spec_document: Optional[Dict[str, Any]] = None
    test_script: Optional[str] = None
    is_active: Optional[int] = None

class ProtocolResponse(ProtocolBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

    @field_validator('config', 'spec_document', mode='before')
    @classmethod
    def parse_json_fields(cls, v):
        if isinstance(v, str):
            try:
                return json.loads(v)
            except:
                return {}
        return v or {}

class ProtocolTestRequest(BaseModel):
    protocol_type: str
    host: Optional[str] = None
    port: Optional[int] = None
    config: Optional[Dict[str, Any]] = {}

class ProtocolTestResponse(BaseModel):
    success: bool
    message: str
    response_time: Optional[float] = None


# ==================== 物联传感器 ====================
class SensorBase(BaseModel):
    name: str
    code: str
    sensor_type: str
    manufacturer: Optional[str] = None
    model: Optional[str] = None
    serial_number: Optional[str] = None
    protocol_id: Optional[int] = None
    data_source_id: Optional[int] = None
    latitude: Optional[str] = None
    longitude: Optional[str] = None
    location: Optional[str] = None
    install_date: Optional[datetime] = None
    parameters: Optional[Dict[str, Any]] = {}
    metadata: Optional[Dict[str, Any]] = {}
    is_active: Optional[int] = 1

class SensorCreate(SensorBase):
    pass

class SensorUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    sensor_type: Optional[str] = None
    manufacturer: Optional[str] = None
    model: Optional[str] = None
    serial_number: Optional[str] = None
    protocol_id: Optional[int] = None
    data_source_id: Optional[int] = None
    latitude: Optional[str] = None
    longitude: Optional[str] = None
    location: Optional[str] = None
    install_date: Optional[datetime] = None
    parameters: Optional[Dict[str, Any]] = None
    metadata: Optional[Dict[str, Any]] = None
    status: Optional[str] = None
    is_active: Optional[int] = None

class SensorResponse(SensorBase):
    id: int
    status: str
    last_data_at: Optional[datetime] = None
    last_comm_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

    @model_validator(mode='before')
    @classmethod
    def map_sensor_metadata(cls, values):
        if hasattr(values, 'sensor_metadata'):
            values_dict = {}
            for field in ['id', 'name', 'code', 'sensor_type', 'manufacturer', 'model', 'serial_number', 'protocol_id', 'data_source_id', 'latitude', 'longitude', 'location', 'install_date', 'status', 'is_active', 'last_data_at', 'last_comm_at', 'created_at', 'updated_at']:
                val = getattr(values, field, None)
                if val is not None:
                    values_dict[field] = val
            params = getattr(values, 'parameters', None)
            values_dict['parameters'] = params if params is not None else {}
            meta = getattr(values, 'sensor_metadata', None)
            values_dict['metadata'] = meta if meta is not None else {}
            return values_dict
        return values

    @field_validator('parameters', 'metadata', mode='before')
    @classmethod
    def parse_json_fields(cls, v):
        if isinstance(v, str):
            try:
                return json.loads(v)
            except:
                return {}
        return v or {}

class SensorDataCreate(BaseModel):
    data: Dict[str, Any]
    quality: Optional[str] = "good"
    timestamp: Optional[datetime] = None

class SensorDataResponse(BaseModel):
    id: int
    sensor_id: int
    data: Dict[str, Any]
    quality: str
    timestamp: datetime
    created_at: datetime

    class Config:
        from_attributes = True

class SensorAlertCreate(BaseModel):
    alert_type: str
    severity: Optional[str] = "warning"
    threshold_value: Optional[str] = None
    actual_value: Optional[str] = None
    message: str

class SensorAlertResponse(BaseModel):
    id: int
    sensor_id: int
    alert_type: str
    severity: str
    threshold_value: Optional[str] = None
    actual_value: Optional[str] = None
    message: str
    is_resolved: int
    resolved_at: Optional[datetime] = None
    resolved_by: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class SensorAlertResolve(BaseModel):
    resolved_by: Optional[str] = None

class SensorStatistics(BaseModel):
    total: int
    online: int
    offline: int
    warning: int
    error: int
    by_type: Dict[str, int]


# ==================== SQL终端 ====================
class SQLExecuteRequest(BaseModel):
    sql: str
    data_source_id: Optional[int] = None
    limit: Optional[int] = 1000


class SQLExecuteResponse(BaseModel):
    columns: List[str]
    rows: List[Dict[str, Any]]
    row_count: int
    execution_time: float

class SQLDataSource(BaseModel):
    id: int
    name: str
    type: str
    status: str
    host: Optional[str] = None
    port: Optional[int] = None
    database_name: Optional[str] = None
