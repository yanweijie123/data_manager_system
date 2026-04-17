from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, JSON, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base


# 自定义数据表
class CMDBTable(Base):
    __tablename__ = "cmdb_tables"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)  # 表名
    icon = Column(String(50), default="table")  # 图标
    description = Column(Text)  # 描述
    group_name = Column(String(100), default="默认分组")  # 分组名称
    order = Column(Integer, default=0)  # 排序
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关系 - 明确指定外键
    fields = relationship("CMDBField", back_populates="table", cascade="all, delete-orphan", foreign_keys="CMDBField.table_id")
    records = relationship("CMDBRecord", back_populates="table", cascade="all, delete-orphan")


# 字段定义
class CMDBField(Base):
    __tablename__ = "cmdb_fields"
    
    id = Column(Integer, primary_key=True, index=True)
    table_id = Column(Integer, ForeignKey("cmdb_tables.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(100), nullable=False)  # 字段名
    field_type = Column(String(50), nullable=False)  # 字段类型: text/number/date/datetime/select/multi_select/relation/url/email/phone/checkbox/textarea/function
    options = Column(JSON, default=list)  # 下拉选项等配置
    relation_table_id = Column(Integer, ForeignKey("cmdb_tables.id", ondelete="SET NULL"), nullable=True)  # 关联的表ID
    relation_field_id = Column(Integer, ForeignKey("cmdb_fields.id", ondelete="SET NULL"), nullable=True)  # 双向关联的反向字段
    function_id = Column(Integer, ForeignKey("custom_functions.id", ondelete="SET NULL"), nullable=True)  # 关联的函数ID（当字段类型为function时使用）
    is_required = Column(Boolean, default=False)  # 是否必填
    is_unique = Column(Boolean, default=False)  # 是否唯一
    default_value = Column(Text)  # 默认值
    order = Column(Integer, default=0)  # 排序
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # 关系 - 明确指定外键
    table = relationship("CMDBTable", back_populates="fields", foreign_keys=[table_id])
    function = relationship("CustomFunction", foreign_keys=[function_id])


# 数据记录
class CMDBRecord(Base):
    __tablename__ = "cmdb_records"
    
    id = Column(Integer, primary_key=True, index=True)
    table_id = Column(Integer, ForeignKey("cmdb_tables.id", ondelete="CASCADE"), nullable=False)
    data = Column(JSON, default=dict)  # 存储字段值 {field_id: value}
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关系
    table = relationship("CMDBTable", back_populates="records")


# 变更记录
class ChangeLog(Base):
    __tablename__ = "change_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    table_id = Column(Integer, ForeignKey("cmdb_tables.id", ondelete="CASCADE"))
    record_id = Column(Integer, ForeignKey("cmdb_records.id", ondelete="CASCADE"))
    field_id = Column(Integer)  # 字段ID
    field_name = Column(String(100))  # 字段名（冗余存储，方便查询）
    old_value = Column(Text)  # 旧值
    new_value = Column(Text)  # 新值
    change_reason = Column(Text)  # 变更原因
    changed_by = Column(String(100))  # 变更人
    changed_at = Column(DateTime, default=datetime.utcnow)


# 自定义函数表
class CustomFunction(Base):
    __tablename__ = "custom_functions"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    description = Column(Text)
    code = Column(Text, nullable=False)
    trigger_type = Column(String(20))  # manual/scheduled/on_change
    trigger_config = Column(JSON, default=dict)
    is_active = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


# 提醒记录表
class Alert(Base):
    __tablename__ = "alerts"
    
    id = Column(Integer, primary_key=True, index=True)
    table_id = Column(Integer, ForeignKey("cmdb_tables.id", ondelete="SET NULL"))
    record_id = Column(Integer, ForeignKey("cmdb_records.id", ondelete="SET NULL"))
    function_id = Column(Integer, ForeignKey("custom_functions.id", ondelete="SET NULL"))
    message = Column(Text, nullable=False)
    severity = Column(String(20), default="info")  # info/warning/error
    is_read = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)


# 页面/文档表
class Page(Base):
    __tablename__ = "pages"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    content = Column(JSON, default=list)
    parent_id = Column(Integer, ForeignKey("pages.id"), nullable=True)
    icon = Column(String(50))
    order = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关系
    children = relationship("Page", backref="parent", remote_side=[id])


# 用户表
class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    email = Column(String(100), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    nickname = Column(String(50))
    avatar = Column(String(255))
    role = Column(String(20), default="user")  # admin/user
    is_active = Column(Integer, default=1)
    last_login = Column(DateTime)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


# 系统配置表
class SystemConfig(Base):
    __tablename__ = "system_configs"
    
    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(100), unique=True, nullable=False, index=True)
    value = Column(Text)
    description = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


# 操作日志表
class OperationLog(Base):
    __tablename__ = "operation_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    username = Column(String(50))
    action = Column(String(50), nullable=False)  # create/update/delete/login等
    module = Column(String(50))  # cmdb/user/system等
    resource_type = Column(String(50))  # table/field/record等
    resource_id = Column(Integer)
    detail = Column(Text)  # JSON格式的详细信息
    ip_address = Column(String(50))
    user_agent = Column(String(255))
    created_at = Column(DateTime, default=datetime.utcnow)


# GIS监控点位表
class MonitorPoint(Base):
    __tablename__ = "monitor_points"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    code = Column(String(50), unique=True, nullable=False, index=True)
    category = Column(String(50), default="摄像头")
    latitude = Column(String(20), nullable=False)
    longitude = Column(String(20), nullable=False)
    address = Column(String(255))
    status = Column(String(20), default="offline")
    is_online = Column(Boolean, default=False)
    stream_url = Column(String(255))
    snapshot_url = Column(String(255))
    parameters = Column(JSON, default=dict)
    description = Column(Text)
    icon = Column(String(50), default="camera")
    group_name = Column(String(100), default="默认分组")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


# 监控状态记录表
class MonitorStatus(Base):
    __tablename__ = "monitor_statuses"
    
    id = Column(Integer, primary_key=True, index=True)
    point_id = Column(Integer, ForeignKey("monitor_points.id", ondelete="CASCADE"), nullable=False)
    is_online = Column(Boolean, default=False)
    status = Column(String(20))
    cpu_usage = Column(String(10))
    memory_usage = Column(String(10))
    disk_usage = Column(String(10))
    network_speed = Column(String(20))
    parameters = Column(JSON, default=dict)
    recorded_at = Column(DateTime, default=datetime.utcnow, index=True)


# 监控报警表
class MonitorAlert(Base):
    __tablename__ = "monitor_alerts"
    
    id = Column(Integer, primary_key=True, index=True)
    point_id = Column(Integer, ForeignKey("monitor_points.id", ondelete="CASCADE"), nullable=False)
    alert_type = Column(String(50), nullable=False)
    severity = Column(String(20), default="warning")
    message = Column(Text, nullable=False)
    parameters = Column(JSON, default=dict)
    is_read = Column(Boolean, default=False)
    is_resolved = Column(Boolean, default=False)
    resolved_at = Column(DateTime)
    resolved_by = Column(String(50))
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


# 视频流配置表
class VideoStream(Base):
    __tablename__ = "video_streams"
    
    id = Column(Integer, primary_key=True, index=True)
    point_id = Column(Integer, ForeignKey("monitor_points.id", ondelete="CASCADE"), nullable=False)
    stream_type = Column(String(20), default="rtsp")
    stream_url = Column(String(255), nullable=False)
    stream_key = Column(String(100))
    is_recording = Column(Boolean, default=False)
    recording_path = Column(String(255))
    parameters = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


# 数据源配置表
class DataSource(Base):
    __tablename__ = "data_sources"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)
    type = Column(String(20), nullable=False)
    host = Column(String(255))
    port = Column(Integer)
    database_name = Column(String(100))
    username = Column(String(100))
    encrypted_password = Column(Text)
    api_url = Column(Text)
    api_key = Column(Text)
    headers = Column(Text)
    connection_timeout = Column(Integer, default=30)
    query_timeout = Column(Integer, default=60)
    pool_size = Column(Integer, default=10)
    max_overflow = Column(Integer, default=20)
    status = Column(String(20), default='inactive')
    last_test_at = Column(DateTime)
    last_error = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    devices = relationship("IoTDevice", back_populates="data_source")


# IoT设备表
class IoTDevice(Base):
    __tablename__ = "iot_devices"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    code = Column(String(100), nullable=False, unique=True)
    device_type = Column(String(20), nullable=False)
    data_source_id = Column(Integer, ForeignKey("data_sources.id", ondelete="SET NULL"))
    data_table_id = Column(Integer, ForeignKey("cmdb_tables.id", ondelete="SET NULL"))
    parameters = Column(Text)
    status = Column(String(20), default='offline')
    last_data_at = Column(DateTime)
    device_metadata = Column('metadata', Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    data_source = relationship("DataSource", back_populates="devices")
    data_table = relationship("CMDBTable")
    data_records = relationship("DeviceData", back_populates="device", cascade="all, delete-orphan")


# 分组表（支持树形结构）
class DataGroup(Base):
    __tablename__ = "data_groups"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    parent_id = Column(Integer, ForeignKey("data_groups.id", ondelete="CASCADE"), nullable=True)
    type = Column(String(20), default='folder')
    icon = Column(String(50))
    order = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    parent = relationship("DataGroup", remote_side=[id], backref="children")


# 设备数据记录表
class DeviceData(Base):
    __tablename__ = "device_data"

    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(Integer, ForeignKey("iot_devices.id", ondelete="CASCADE"), nullable=False)
    data = Column(JSON, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)

    device = relationship("IoTDevice", back_populates="data_records")


# 协议管理表
class Protocol(Base):
    __tablename__ = "protocols"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)
    code = Column(String(50), nullable=False, unique=True)
    version = Column(String(20), default="1.0")
    description = Column(Text)
    protocol_type = Column(String(20), nullable=False)
    transport_layer = Column(String(20), default="tcp")
    port = Column(Integer)
    host = Column(String(255))
    auth_type = Column(String(20), default="none")
    config = Column(Text)
    spec_document = Column(Text)
    test_script = Column(Text)
    is_active = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    sensors = relationship("Sensor", back_populates="protocol")


# 物联传感器表
class Sensor(Base):
    __tablename__ = "sensors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    code = Column(String(100), nullable=False, unique=True)
    sensor_type = Column(String(50), nullable=False)
    manufacturer = Column(String(100))
    model = Column(String(100))
    serial_number = Column(String(100))
    protocol_id = Column(Integer, ForeignKey("protocols.id", ondelete="SET NULL"))
    data_source_id = Column(Integer, ForeignKey("data_sources.id", ondelete="SET NULL"))
    latitude = Column(String(50))
    longitude = Column(String(50))
    location = Column(String(200))
    install_date = Column(DateTime)
    parameters = Column(Text)
    sensor_metadata = Column('metadata', Text)
    status = Column(String(20), default='offline')
    is_active = Column(Integer, default=1)
    last_data_at = Column(DateTime)
    last_comm_at = Column(DateTime)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    protocol = relationship("Protocol", back_populates="sensors")
    data_source = relationship("DataSource")
    data_records = relationship("SensorData", back_populates="sensor", cascade="all, delete-orphan")


# 传感器数据记录表
class SensorData(Base):
    __tablename__ = "sensor_data"

    id = Column(Integer, primary_key=True, index=True)
    sensor_id = Column(Integer, ForeignKey("sensors.id", ondelete="CASCADE"), nullable=False)
    data = Column(JSON, nullable=False)
    quality = Column(String(20), default="good")
    timestamp = Column(DateTime, default=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)

    sensor = relationship("Sensor", back_populates="data_records")


# 传感器告警表
class SensorAlert(Base):
    __tablename__ = "sensor_alerts"

    id = Column(Integer, primary_key=True, index=True)
    sensor_id = Column(Integer, ForeignKey("sensors.id", ondelete="CASCADE"), nullable=False)
    alert_type = Column(String(50), nullable=False)
    severity = Column(String(20), default="warning")
    threshold_value = Column(String(100))
    actual_value = Column(String(100))
    message = Column(Text)
    is_resolved = Column(Integer, default=0)
    resolved_at = Column(DateTime)
    resolved_by = Column(String(100))
    created_at = Column(DateTime, default=datetime.utcnow)

    sensor = relationship("Sensor")
