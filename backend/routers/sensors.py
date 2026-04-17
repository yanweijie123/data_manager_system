from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime
import json

from database import get_db
from models import Sensor, SensorData, SensorAlert, Protocol, DataSource
from schemas import (SensorCreate, SensorUpdate, SensorResponse,
                    SensorDataCreate, SensorDataResponse,
                    SensorAlertCreate, SensorAlertResponse, SensorAlertResolve,
                    SensorStatistics)

router = APIRouter(prefix="/api/sensors", tags=["物联传感器管理"])

@router.post("", response_model=SensorResponse)
def create_sensor(sensor: SensorCreate, db: Session = Depends(get_db)):
    existing = db.query(Sensor).filter(Sensor.code == sensor.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="传感器编码已存在")

    if sensor.protocol_id:
        protocol = db.query(Protocol).filter(Protocol.id == sensor.protocol_id).first()
        if not protocol:
            raise HTTPException(status_code=400, detail="指定的协议不存在")

    if sensor.data_source_id:
        data_source = db.query(DataSource).filter(DataSource.id == sensor.data_source_id).first()
        if not data_source:
            raise HTTPException(status_code=400, detail="指定的数据源不存在")

    db_sensor = Sensor(
        name=sensor.name,
        code=sensor.code,
        sensor_type=sensor.sensor_type,
        manufacturer=sensor.manufacturer,
        model=sensor.model,
        serial_number=sensor.serial_number,
        protocol_id=sensor.protocol_id,
        data_source_id=sensor.data_source_id,
        latitude=sensor.latitude,
        longitude=sensor.longitude,
        location=sensor.location,
        install_date=sensor.install_date,
        parameters=json.dumps(sensor.parameters) if sensor.parameters else None,
        sensor_metadata=json.dumps(sensor.metadata) if sensor.metadata else None,
        is_active=sensor.is_active,
    )
    db.add(db_sensor)
    db.commit()
    db.refresh(db_sensor)
    return db_sensor

@router.get("", response_model=List[SensorResponse])
def list_sensors(
    skip: int = 0,
    limit: int = 100,
    protocol_id: Optional[int] = None,
    data_source_id: Optional[int] = None,
    sensor_type: Optional[str] = None,
    status: Optional[str] = None,
    is_active: Optional[int] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Sensor)
    if protocol_id:
        query = query.filter(Sensor.protocol_id == protocol_id)
    if data_source_id:
        query = query.filter(Sensor.data_source_id == data_source_id)
    if sensor_type:
        query = query.filter(Sensor.sensor_type == sensor_type)
    if status:
        query = query.filter(Sensor.status == status)
    if is_active is not None:
        query = query.filter(Sensor.is_active == is_active)
    if search:
        query = query.filter(
            (Sensor.name.contains(search)) |
            (Sensor.code.contains(search)) |
            (Sensor.location.contains(search))
        )

    sensors = query.offset(skip).limit(limit).all()
    return sensors

@router.get("/statistics", response_model=SensorStatistics)
def get_sensor_statistics(db: Session = Depends(get_db)):
    total = db.query(Sensor).count()
    online = db.query(Sensor).filter(Sensor.status == 'online').count()
    offline = db.query(Sensor).filter(Sensor.status == 'offline').count()
    warning = db.query(Sensor).filter(Sensor.status == 'warning').count()
    error = db.query(Sensor).filter(Sensor.status == 'error').count()

    sensor_types = db.query(Sensor.sensor_type, func.count(Sensor.id).label('count')).group_by(Sensor.sensor_type).all()
    by_type = {st.sensor_type: st.count for st in sensor_types}

    return {
        "total": total,
        "online": online,
        "offline": offline,
        "warning": warning,
        "error": error,
        "by_type": by_type
    }

@router.get("/{sensor_id}", response_model=SensorResponse)
def get_sensor(sensor_id: int, db: Session = Depends(get_db)):
    sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if not sensor:
        raise HTTPException(status_code=404, detail="传感器不存在")
    return sensor

@router.put("/{sensor_id}", response_model=SensorResponse)
def update_sensor(sensor_id: int, sensor: SensorUpdate, db: Session = Depends(get_db)):
    db_sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if not db_sensor:
        raise HTTPException(status_code=404, detail="传感器不存在")

    update_data = sensor.model_dump(exclude_unset=True)
    if "parameters" in update_data and update_data["parameters"] is not None:
        update_data["parameters"] = json.dumps(update_data["parameters"])
    if "metadata" in update_data and update_data["metadata"] is not None:
        update_data["sensor_metadata"] = json.dumps(update_data.pop("metadata"))

    for key, value in update_data.items():
        setattr(db_sensor, key, value)

    db.commit()
    db.refresh(db_sensor)
    return db_sensor

@router.delete("/{sensor_id}")
def delete_sensor(sensor_id: int, db: Session = Depends(get_db)):
    db_sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if not db_sensor:
        raise HTTPException(status_code=404, detail="传感器不存在")

    db.delete(db_sensor)
    db.commit()
    return {"message": "传感器已删除"}

@router.post("/{sensor_id}/data", response_model=SensorDataResponse)
def upload_sensor_data(sensor_id: int, data: SensorDataCreate, db: Session = Depends(get_db)):
    db_sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if not db_sensor:
        raise HTTPException(status_code=404, detail="传感器不存在")

    db_data = SensorData(
        sensor_id=sensor_id,
        data=data.data,
        quality=data.quality or "good",
        timestamp=data.timestamp or datetime.utcnow(),
    )
    db.add(db_data)

    db_sensor.last_data_at = datetime.utcnow()
    db_sensor.last_comm_at = datetime.utcnow()
    db_sensor.status = "online"

    db.commit()
    db.refresh(db_data)
    return db_data

@router.get("/{sensor_id}/data", response_model=List[SensorDataResponse])
def get_sensor_data(
    sensor_id: int,
    skip: int = 0,
    limit: int = 100,
    start_time: Optional[datetime] = None,
    end_time: Optional[datetime] = None,
    quality: Optional[str] = None,
    db: Session = Depends(get_db)
):
    db_sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if not db_sensor:
        raise HTTPException(status_code=404, detail="传感器不存在")

    query = db.query(SensorData).filter(SensorData.sensor_id == sensor_id)
    if start_time:
        query = query.filter(SensorData.timestamp >= start_time)
    if end_time:
        query = query.filter(SensorData.timestamp <= end_time)
    if quality:
        query = query.filter(SensorData.quality == quality)

    data = query.order_by(SensorData.timestamp.desc()).offset(skip).limit(limit).all()
    return data

@router.get("/{sensor_id}/alerts", response_model=List[SensorAlertResponse])
def get_sensor_alerts(
    sensor_id: int,
    skip: int = 0,
    limit: int = 100,
    is_resolved: Optional[int] = None,
    severity: Optional[str] = None,
    db: Session = Depends(get_db)
):
    db_sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if not db_sensor:
        raise HTTPException(status_code=404, detail="传感器不存在")

    query = db.query(SensorAlert).filter(SensorAlert.sensor_id == sensor_id)
    if is_resolved is not None:
        query = query.filter(SensorAlert.is_resolved == is_resolved)
    if severity:
        query = query.filter(SensorAlert.severity == severity)

    alerts = query.order_by(SensorAlert.created_at.desc()).offset(skip).limit(limit).all()
    return alerts

@router.post("/{sensor_id}/alerts", response_model=SensorAlertResponse)
def create_sensor_alert(sensor_id: int, alert: SensorAlertCreate, db: Session = Depends(get_db)):
    db_sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if not db_sensor:
        raise HTTPException(status_code=404, detail="传感器不存在")

    db_alert = SensorAlert(
        sensor_id=sensor_id,
        alert_type=alert.alert_type,
        severity=alert.severity or "warning",
        threshold_value=alert.threshold_value,
        actual_value=alert.actual_value,
        message=alert.message,
    )
    db.add(db_alert)

    db_sensor.status = "warning"

    db.commit()
    db.refresh(db_alert)
    return db_alert

@router.put("/{sensor_id}/alerts/{alert_id}/resolve", response_model=SensorAlertResponse)
def resolve_sensor_alert(sensor_id: int, alert_id: int, resolve: SensorAlertResolve, db: Session = Depends(get_db)):
    db_alert = db.query(SensorAlert).filter(
        SensorAlert.id == alert_id,
        SensorAlert.sensor_id == sensor_id
    ).first()
    if not db_alert:
        raise HTTPException(status_code=404, detail="告警不存在")

    db_alert.is_resolved = 1
    db_alert.resolved_at = datetime.utcnow()
    db_alert.resolved_by = resolve.resolved_by

    unresolved_alerts = db.query(SensorAlert).filter(
        SensorAlert.sensor_id == sensor_id,
        SensorAlert.is_resolved == 0
    ).count()

    if unresolved_alerts == 0:
        db_sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
        if db_sensor:
            db_sensor.status = "online"

    db.commit()
    db.refresh(db_alert)
    return db_alert

@router.post("/{sensor_id}/status")
def update_sensor_status(sensor_id: int, status: str, db: Session = Depends(get_db)):
    db_sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if not db_sensor:
        raise HTTPException(status_code=404, detail="传感器不存在")

    if status not in ["online", "offline", "warning", "error"]:
        raise HTTPException(status_code=400, detail="无效的状态值")

    db_sensor.status = status
    db_sensor.last_comm_at = datetime.utcnow()
    db.commit()

    return {"message": "状态已更新", "status": status}
