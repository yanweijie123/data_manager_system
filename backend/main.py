from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

from database import engine, Base
from routers import cmdb, functions, pages, alerts
from routers import auth, system, ai, monitor
from routers import iot, datasources, groups, protocols, sensors, sql

# 创建数据库表
Base.metadata.create_all(bind=engine)

# 创建FastAPI应用
app = FastAPI(
    title="CMDB API",
    description="配置管理数据库 API - 支持自定义数据表、字段和关系",
    version="2.0.0"
)

# CORS配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(auth.router)
app.include_router(system.router)
app.include_router(ai.router)
app.include_router(cmdb.router)
app.include_router(functions.router)
app.include_router(pages.router)
app.include_router(alerts.router)
app.include_router(monitor.router)
app.include_router(iot.router)
app.include_router(datasources.router)
app.include_router(groups.router)
app.include_router(protocols.router)
app.include_router(sensors.router)
app.include_router(sql.router)

# 初始化数据
@app.on_event("startup")
async def startup_event():
    """初始化默认数据"""
    from database import SessionLocal
    from models import CMDBTable, CMDBField, User, SystemConfig, MonitorPoint
    from routers.auth import hash_password
    import json
    
    db = SessionLocal()
    try:
        # 创建默认管理员账户
        if db.query(User).count() == 0:
            admin = User(
                username="admin",
                email="admin@cmdb.local",
                password_hash=hash_password("admin123"),
                nickname="系统管理员",
                role="admin"
            )
            db.add(admin)
            db.commit()
            print("[OK] 已创建默认管理员账户: admin / admin123")
        
        # 初始化AI配置
        if not db.query(SystemConfig).filter(SystemConfig.key == "ai_config").first():
            ai_config = SystemConfig(
                key="ai_config",
                value=json.dumps({
                    "provider": "openai",
                    "api_key": "",
                    "api_base": "",
                    "model": "gpt-4",
                    "enabled": False
                }),
                description="AI接口配置"
            )
            db.add(ai_config)
            db.commit()
        
        # 检查是否已有数据表
        if db.query(CMDBTable).count() == 0:
            # 创建示例数据表：服务器
            server_table = CMDBTable(
                name="服务器",
                icon="server",
                description="服务器资产管理",
                order=0
            )
            db.add(server_table)
            db.flush()
            
            # 添加字段
            fields = [
                CMDBField(table_id=server_table.id, name="名称", field_type="text", is_required=True, order=0),
                CMDBField(table_id=server_table.id, name="IP地址", field_type="text", is_unique=True, order=1),
                CMDBField(table_id=server_table.id, name="操作系统", field_type="select", options=["CentOS", "Ubuntu", "Windows Server", "Debian"], order=2),
                CMDBField(table_id=server_table.id, name="CPU核数", field_type="number", order=3),
                CMDBField(table_id=server_table.id, name="内存(GB)", field_type="number", order=4),
                CMDBField(table_id=server_table.id, name="状态", field_type="select", options=["运行中", "已停止", "维护中"], order=5),
                CMDBField(table_id=server_table.id, name="到期日期", field_type="date", order=6),
                CMDBField(table_id=server_table.id, name="备注", field_type="textarea", order=7),
            ]
            for field in fields:
                db.add(field)
            
            # 创建示例数据表：应用系统
            app_table = CMDBTable(
                name="应用系统",
                icon="app",
                description="应用系统管理",
                order=1
            )
            db.add(app_table)
            db.flush()
            
            fields = [
                CMDBField(table_id=app_table.id, name="应用名称", field_type="text", is_required=True, order=0),
                CMDBField(table_id=app_table.id, name="负责人", field_type="text", order=1),
                CMDBField(table_id=app_table.id, name="状态", field_type="select", options=["开发中", "测试中", "已上线", "已下线"], order=2),
                CMDBField(table_id=app_table.id, name="部署服务器", field_type="relation", relation_table_id=server_table.id, order=3),
                CMDBField(table_id=app_table.id, name="访问地址", field_type="url", order=4),
                CMDBField(table_id=app_table.id, name="备注", field_type="textarea", order=5),
            ]
            for field in fields:
                db.add(field)
            
            # 创建示例数据表：账号密码
            account_table = CMDBTable(
                name="账号密码",
                icon="key",
                description="账号密码管理",
                order=2
            )
            db.add(account_table)
            db.flush()
            
            fields = [
                CMDBField(table_id=account_table.id, name="账号名称", field_type="text", is_required=True, order=0),
                CMDBField(table_id=account_table.id, name="用户名", field_type="text", order=1),
                CMDBField(table_id=account_table.id, name="密码", field_type="text", order=2),
                CMDBField(table_id=account_table.id, name="所属系统", field_type="relation", relation_table_id=app_table.id, order=3),
                CMDBField(table_id=account_table.id, name="所属服务器", field_type="relation", relation_table_id=server_table.id, order=4),
                CMDBField(table_id=account_table.id, name="过期时间", field_type="date", order=5),
                CMDBField(table_id=account_table.id, name="备注", field_type="textarea", order=6),
            ]
            for field in fields:
                db.add(field)
            
            db.commit()
            print("[OK] 已创建示例数据表：服务器、应用系统、账号密码")
        
        # 初始化示例监控点位
        if db.query(MonitorPoint).count() == 0:
            sample_points = [
                MonitorPoint(
                    name="北京总部大楼入口",
                    code="BJ-001",
                    category="摄像头",
                    latitude="39.9042",
                    longitude="116.4074",
                    address="北京市东城区总部大楼1号门",
                    status="normal",
                    is_online=True,
                    stream_url="rtsp://example.com/stream/001",
                    icon="camera",
                    group_name="北京总部",
                    description="主要出入口监控"
                ),
                MonitorPoint(
                    name="北京总部停车场",
                    code="BJ-002",
                    category="摄像头",
                    latitude="39.9052",
                    longitude="116.4084",
                    address="北京市东城区总部大楼地下停车场",
                    status="normal",
                    is_online=True,
                    stream_url="rtsp://example.com/stream/002",
                    icon="camera",
                    group_name="北京总部",
                    description="停车场监控"
                ),
                MonitorPoint(
                    name="上海分公司前台",
                    code="SH-001",
                    category="摄像头",
                    latitude="31.2304",
                    longitude="121.4737",
                    address="上海市浦东新区分公司大楼1层",
                    status="warning",
                    is_online=True,
                    stream_url="rtsp://example.com/stream/003",
                    icon="camera",
                    group_name="上海分公司",
                    description="前台接待区监控"
                ),
                MonitorPoint(
                    name="上海分公司会议室",
                    code="SH-002",
                    category="摄像头",
                    latitude="31.2314",
                    longitude="121.4747",
                    address="上海市浦东新区分公司大楼3层",
                    status="offline",
                    is_online=False,
                    icon="camera",
                    group_name="上海分公司",
                    description="会议室监控（维护中）"
                ),
                MonitorPoint(
                    name="深圳研发中心服务器机房",
                    code="SZ-001",
                    category="传感器",
                    latitude="22.5431",
                    longitude="114.0579",
                    address="深圳市南山区研发中心B栋",
                    status="normal",
                    is_online=True,
                    icon="server",
                    group_name="深圳研发中心",
                    description="温湿度传感器"
                ),
                MonitorPoint(
                    name="广州办事处门口",
                    code="GZ-001",
                    category="摄像头",
                    latitude="23.1291",
                    longitude="113.2644",
                    address="广州市天河区办事处",
                    status="normal",
                    is_online=True,
                    stream_url="rtsp://example.com/stream/006",
                    icon="camera",
                    group_name="广州办事处",
                    description="办事处入口监控"
                ),
            ]
            
            for point in sample_points:
                db.add(point)
            
            db.commit()
            print("[OK] 已创建示例监控点位数据")
    finally:
        db.close()

@app.get("/")
def root():
    """API根路径"""
    return {
        "message": "CMDB API v2.0",
        "docs": "/docs",
        "version": "2.0.0"
    }

@app.get("/api/health")
def health_check():
    """健康检查"""
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PYTHON_API_PORT", "8000"))
    uvicorn.run(app, host="0.0.0.0", port=port)
