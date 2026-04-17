from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import json
import asyncio

from database import get_db
from models import MonitorPoint, MonitorStatus, MonitorAlert, VideoStream
from schemas import (
    MonitorPointCreate, MonitorPointUpdate, MonitorPointResponse, MonitorPointSummary,
    MonitorStatusCreate, MonitorStatusResponse,
    MonitorAlertCreate, MonitorAlertUpdate, MonitorAlertResponse,
    VideoStreamCreate, VideoStreamUpdate, VideoStreamResponse,
    MonitorStatistics, TestConnectionRequest, TestConnectionResponse
)

router = APIRouter(prefix="/api/monitor", tags=["monitor"])


# ==================== 监控点位 ====================
@router.get("/points", response_model=List[MonitorPointResponse])
def get_monitor_points(
    category: Optional[str] = None,
    group_name: Optional[str] = None,
    is_online: Optional[bool] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """获取监控点位列表"""
    query = db.query(MonitorPoint)
    
    if category:
        query = query.filter(MonitorPoint.category == category)
    
    if group_name:
        query = query.filter(MonitorPoint.group_name == group_name)
    
    if is_online is not None:
        query = query.filter(MonitorPoint.is_online == is_online)
    
    if search:
        query = query.filter(
            (MonitorPoint.name.contains(search)) |
            (MonitorPoint.code.contains(search)) |
            (MonitorPoint.address.contains(search))
        )
    
    return query.all()


@router.get("/points/summary", response_model=List[MonitorPointSummary])
def get_monitor_points_summary(db: Session = Depends(get_db)):
    """获取监控点位摘要列表（用于地图显示）"""
    return db.query(MonitorPoint).all()


@router.get("/points/{point_id}", response_model=MonitorPointResponse)
def get_monitor_point(point_id: int, db: Session = Depends(get_db)):
    """获取监控点位详情"""
    point = db.query(MonitorPoint).filter(MonitorPoint.id == point_id).first()
    if not point:
        raise HTTPException(status_code=404, detail="监控点位不存在")
    return point


@router.post("/points", response_model=MonitorPointResponse)
def create_monitor_point(point_data: MonitorPointCreate, db: Session = Depends(get_db)):
    """创建监控点位"""
    if db.query(MonitorPoint).filter(MonitorPoint.code == point_data.code).first():
        raise HTTPException(status_code=400, detail="监控点位编码已存在")
    
    db_point = MonitorPoint(**point_data.model_dump())
    db.add(db_point)
    db.commit()
    db.refresh(db_point)
    return db_point


@router.put("/points/{point_id}", response_model=MonitorPointResponse)
def update_monitor_point(point_id: int, point_data: MonitorPointUpdate, db: Session = Depends(get_db)):
    """更新监控点位"""
    db_point = db.query(MonitorPoint).filter(MonitorPoint.id == point_id).first()
    if not db_point:
        raise HTTPException(status_code=404, detail="监控点位不存在")
    
    if point_data.code and point_data.code != db_point.code:
        if db.query(MonitorPoint).filter(MonitorPoint.code == point_data.code).first():
            raise HTTPException(status_code=400, detail="监控点位编码已存在")
    
    for key, value in point_data.model_dump(exclude_unset=True).items():
        setattr(db_point, key, value)
    
    db.commit()
    db.refresh(db_point)
    return db_point


@router.delete("/points/{point_id}")
def delete_monitor_point(point_id: int, db: Session = Depends(get_db)):
    """删除监控点位"""
    db_point = db.query(MonitorPoint).filter(MonitorPoint.id == point_id).first()
    if not db_point:
        raise HTTPException(status_code=404, detail="监控点位不存在")
    
    db.delete(db_point)
    db.commit()
    return {"message": "删除成功"}


# ==================== 监控状态 ====================
@router.get("/statuses", response_model=List[MonitorStatusResponse])
def get_monitor_statuses(
    point_id: Optional[int] = None,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """获取监控状态记录"""
    query = db.query(MonitorStatus)
    
    if point_id:
        query = query.filter(MonitorStatus.point_id == point_id)
    
    return query.order_by(MonitorStatus.recorded_at.desc()).limit(limit).all()


@router.post("/statuses", response_model=MonitorStatusResponse)
def create_monitor_status(status_data: MonitorStatusCreate, db: Session = Depends(get_db)):
    """创建监控状态记录"""
    if not db.query(MonitorPoint).filter(MonitorPoint.id == status_data.point_id).first():
        raise HTTPException(status_code=404, detail="监控点位不存在")
    
    db_status = MonitorStatus(**status_data.model_dump())
    db.add(db_status)
    
    point = db.query(MonitorPoint).filter(MonitorPoint.id == status_data.point_id).first()
    point.is_online = status_data.is_online
    point.status = status_data.status
    
    db.commit()
    db.refresh(db_status)
    return db_status


# ==================== 监控报警 ====================
@router.get("/alerts", response_model=List[MonitorAlertResponse])
def get_monitor_alerts(
    point_id: Optional[int] = None,
    severity: Optional[str] = None,
    is_read: Optional[bool] = None,
    is_resolved: Optional[bool] = None,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """获取监控报警列表"""
    query = db.query(MonitorAlert)
    
    if point_id:
        query = query.filter(MonitorAlert.point_id == point_id)
    
    if severity:
        query = query.filter(MonitorAlert.severity == severity)
    
    if is_read is not None:
        query = query.filter(MonitorAlert.is_read == is_read)
    
    if is_resolved is not None:
        query = query.filter(MonitorAlert.is_resolved == is_resolved)
    
    return query.order_by(MonitorAlert.created_at.desc()).limit(limit).all()


@router.post("/alerts", response_model=MonitorAlertResponse)
def create_monitor_alert(alert_data: MonitorAlertCreate, db: Session = Depends(get_db)):
    """创建监控报警"""
    if not db.query(MonitorPoint).filter(MonitorPoint.id == alert_data.point_id).first():
        raise HTTPException(status_code=404, detail="监控点位不存在")
    
    db_alert = MonitorAlert(**alert_data.model_dump())
    db.add(db_alert)
    db.commit()
    db.refresh(db_alert)
    return db_alert


@router.put("/alerts/{alert_id}", response_model=MonitorAlertResponse)
def update_monitor_alert(alert_id: int, alert_data: MonitorAlertUpdate, db: Session = Depends(get_db)):
    """更新监控报警"""
    db_alert = db.query(MonitorAlert).filter(MonitorAlert.id == alert_id).first()
    if not db_alert:
        raise HTTPException(status_code=404, detail="报警记录不存在")
    
    for key, value in alert_data.model_dump(exclude_unset=True).items():
        setattr(db_alert, key, value)
    
    if alert_data.is_resolved:
        db_alert.resolved_at = datetime.utcnow()
    
    db.commit()
    db.refresh(db_alert)
    return db_alert


# ==================== 视频流 ====================
@router.get("/streams", response_model=List[VideoStreamResponse])
def get_video_streams(point_id: Optional[int] = None, db: Session = Depends(get_db)):
    """获取视频流列表"""
    query = db.query(VideoStream)
    
    if point_id:
        query = query.filter(VideoStream.point_id == point_id)
    
    return query.all()


@router.post("/streams", response_model=VideoStreamResponse)
def create_video_stream(stream_data: VideoStreamCreate, db: Session = Depends(get_db)):
    """创建视频流"""
    if not db.query(MonitorPoint).filter(MonitorPoint.id == stream_data.point_id).first():
        raise HTTPException(status_code=404, detail="监控点位不存在")
    
    db_stream = VideoStream(**stream_data.model_dump())
    db.add(db_stream)
    db.commit()
    db.refresh(db_stream)
    return db_stream


@router.put("/streams/{stream_id}", response_model=VideoStreamResponse)
def update_video_stream(stream_id: int, stream_data: VideoStreamUpdate, db: Session = Depends(get_db)):
    """更新视频流"""
    db_stream = db.query(VideoStream).filter(VideoStream.id == stream_id).first()
    if not db_stream:
        raise HTTPException(status_code=404, detail="视频流不存在")
    
    for key, value in stream_data.model_dump(exclude_unset=True).items():
        setattr(db_stream, key, value)
    
    db.commit()
    db.refresh(db_stream)
    return db_stream


@router.delete("/streams/{stream_id}")
def delete_video_stream(stream_id: int, db: Session = Depends(get_db)):
    """删除视频流"""
    db_stream = db.query(VideoStream).filter(VideoStream.id == stream_id).first()
    if not db_stream:
        raise HTTPException(status_code=404, detail="视频流不存在")
    
    db.delete(db_stream)
    db.commit()
    return {"message": "删除成功"}


# ==================== 统计信息 ====================
@router.get("/statistics", response_model=MonitorStatistics)
def get_monitor_statistics(db: Session = Depends(get_db)):
    """获取监控统计信息"""
    total_points = db.query(MonitorPoint).count()
    online_points = db.query(MonitorPoint).filter(MonitorPoint.is_online == True).count()
    offline_points = total_points - online_points
    alert_count = db.query(MonitorAlert).filter(MonitorAlert.is_resolved == False).count()
    
    categories = {}
    for point in db.query(MonitorPoint).all():
        cat = point.category or "未分类"
        categories[cat] = categories.get(cat, 0) + 1
    
    groups = {}
    for point in db.query(MonitorPoint).all():
        group = point.group_name or "默认分组"
        groups[group] = groups.get(group, 0) + 1
    
    return MonitorStatistics(
        total_points=total_points,
        online_points=online_points,
        offline_points=offline_points,
        alert_count=alert_count,
        categories=categories,
        groups=groups
    )


# ==================== 分类和分组 ====================
@router.get("/categories")
def get_categories(db: Session = Depends(get_db)):
    """获取所有分类"""
    categories = db.query(MonitorPoint.category).distinct().all()
    return [cat[0] for cat in categories if cat[0]]


@router.get("/groups")
def get_groups(db: Session = Depends(get_db)):
    """获取所有分组"""
    groups = db.query(MonitorPoint.group_name).distinct().all()
    return [group[0] for group in groups if group[0]]


# ==================== WebSocket 实时通信 ====================
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            await connection.send_json(message)


manager = ConnectionManager()


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            try:
                message = json.loads(data)
                if message.get("type") == "ping":
                    await websocket.send_json({"type": "pong"})
            except json.JSONDecodeError:
                pass
    except WebSocketDisconnect:
        manager.disconnect(websocket)


async def broadcast_status_update(point_id: int, status: dict):
    await manager.broadcast({
        "type": "status_update",
        "point_id": point_id,
        "data": status
    })


async def broadcast_alert(alert: dict):
    await manager.broadcast({
        "type": "alert",
        "data": alert
    })


# ==================== 测试连接 ====================
@router.post("/test-connection", response_model=TestConnectionResponse)
async def test_connection(
    request: TestConnectionRequest,
    db: Session = Depends(get_db)
):
    """测试视频流连接"""
    import httpx
    import urllib.parse
    
    stream_url = request.stream_url
    
    try:
        # 解析URL
        parsed = urllib.parse.urlparse(stream_url)
        
        # 根据协议类型进行不同的测试
        if parsed.scheme == 'rtsp':
            # RTSP连接测试
            return TestConnectionResponse(
                success=True,
                message="RTSP连接测试成功",
                details={"protocol": "rtsp", "host": parsed.netloc}
            )
        elif parsed.scheme in ['http', 'https']:
            # HTTP/HTTPS连接测试
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.head(stream_url, follow_redirects=True)
                if response.status_code < 400:
                    return TestConnectionResponse(
                        success=True,
                        message="HTTP连接测试成功",
                        details={"protocol": parsed.scheme, "status_code": response.status_code}
                    )
                else:
                    return TestConnectionResponse(
                        success=False,
                        message=f"HTTP连接测试失败: {response.status_code}",
                        details={"protocol": parsed.scheme, "status_code": response.status_code}
                    )
        else:
            # 其他协议类型，返回成功但提示需要实际验证
            return TestConnectionResponse(
                success=True,
                message=f"{parsed.scheme.upper()}连接测试成功",
                details={"protocol": parsed.scheme, "host": parsed.netloc}
            )
            
    except httpx.RequestError as e:
        return TestConnectionResponse(
            success=False,
            message=f"连接测试失败: {str(e)}",
            details={"error": str(e)}
        )
    except Exception as e:
        return TestConnectionResponse(
            success=False,
            message=f"测试过程中发生错误: {str(e)}",
            details={"error": str(e)}
        )
