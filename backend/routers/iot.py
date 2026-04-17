from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import json

from database import get_db
from models import IoTDevice, DeviceData
from schemas import (IoTDeviceCreate, IoTDeviceUpdate, IoTDeviceResponse,
                    IoTDeviceDataCreate, IoTDeviceDataResponse)

router = APIRouter(prefix="/api/iot/devices", tags=["IoT设备管理"])

@router.post("", response_model=IoTDeviceResponse)
def create_device(device: IoTDeviceCreate, db: Session = Depends(get_db)):
    """创建设备"""
    existing = db.query(IoTDevice).filter(IoTDevice.code == device.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="设备编码已存在")

    db_device = IoTDevice(
        name=device.name,
        code=device.code,
        device_type=device.device_type,
        data_source_id=device.data_source_id,
        data_table_id=device.data_table_id,
        parameters=json.dumps(device.parameters) if device.parameters else None,
        device_metadata=json.dumps(device.metadata) if device.metadata else None,
    )
    db.add(db_device)
    db.commit()
    db.refresh(db_device)
    return db_device

@router.get("", response_model=List[IoTDeviceResponse])
def list_devices(
    skip: int = 0,
    limit: int = 100,
    data_source_id: Optional[int] = None,
    device_type: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """获取设备列表(支持过滤)"""
    query = db.query(IoTDevice)
    if data_source_id:
        query = query.filter(IoTDevice.data_source_id == data_source_id)
    if device_type:
        query = query.filter(IoTDevice.device_type == device_type)
    if status:
        query = query.filter(IoTDevice.status == status)

    devices = query.offset(skip).limit(limit).all()
    return devices

@router.get("/{device_id}", response_model=IoTDeviceResponse)
def get_device(device_id: int, db: Session = Depends(get_db)):
    """获取设备详情"""
    device = db.query(IoTDevice).filter(IoTDevice.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="设备不存在")
    return device

@router.put("/{device_id}", response_model=IoTDeviceResponse)
def update_device(device_id: int, device: IoTDeviceUpdate, db: Session = Depends(get_db)):
    """更新设备"""
    db_device = db.query(IoTDevice).filter(IoTDevice.id == device_id).first()
    if not db_device:
        raise HTTPException(status_code=404, detail="设备不存在")

    update_data = device.model_dump(exclude_unset=True)
    if "parameters" in update_data and update_data["parameters"] is not None:
        update_data["parameters"] = json.dumps(update_data["parameters"])
    if "metadata" in update_data and update_data["metadata"] is not None:
        update_data["device_metadata"] = json.dumps(update_data.pop("metadata"))

    for key, value in update_data.items():
        setattr(db_device, key, value)

    db.commit()
    db.refresh(db_device)
    return db_device

@router.delete("/{device_id}")
def delete_device(device_id: int, db: Session = Depends(get_db)):
    """删除设备(会级联删除设备数据)"""
    db_device = db.query(IoTDevice).filter(IoTDevice.id == device_id).first()
    if not db_device:
        raise HTTPException(status_code=404, detail="设备不存在")

    db.delete(db_device)
    db.commit()
    return {"message": "设备已删除"}

@router.post("/{device_id}/data", response_model=IoTDeviceDataResponse)
def upload_device_data(device_id: int, data: IoTDeviceDataCreate, db: Session = Depends(get_db)):
    """上报设备数据"""
    db_device = db.query(IoTDevice).filter(IoTDevice.id == device_id).first()
    if not db_device:
        raise HTTPException(status_code=404, detail="设备不存在")

    db_data = DeviceData(
        device_id=device_id,
        data=data.data,
        timestamp=data.timestamp or datetime.utcnow(),
    )
    db.add(db_data)

    db_device.last_data_at = datetime.utcnow()
    db_device.status = "online"

    db.commit()
    db.refresh(db_data)
    return db_data

@router.get("/{device_id}/data", response_model=List[IoTDeviceDataResponse])
def get_device_data(
    device_id: int,
    skip: int = 0,
    limit: int = 100,
    start_time: Optional[datetime] = None,
    end_time: Optional[datetime] = None,
    db: Session = Depends(get_db)
):
    """获取设备历史数据"""
    db_device = db.query(IoTDevice).filter(IoTDevice.id == device_id).first()
    if not db_device:
        raise HTTPException(status_code=404, detail="设备不存在")

    query = db.query(DeviceData).filter(DeviceData.device_id == device_id)

    if start_time:
        query = query.filter(DeviceData.timestamp >= start_time)
    if end_time:
        query = query.filter(DeviceData.timestamp <= end_time)

    data = query.order_by(DeviceData.timestamp.desc()).offset(skip).limit(limit).all()
    return data