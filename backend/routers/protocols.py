from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import json

from database import get_db
from models import Protocol, Sensor, SensorData, SensorAlert
from schemas import (ProtocolCreate, ProtocolUpdate, ProtocolResponse,
                    ProtocolTestRequest, ProtocolTestResponse,
                    SensorCreate, SensorUpdate, SensorResponse,
                    SensorDataCreate, SensorDataResponse,
                    SensorAlertCreate, SensorAlertResponse, SensorAlertResolve)

router = APIRouter(prefix="/api/protocols", tags=["协议管理"])

def encrypt_password(password: str) -> str:
    import base64
    return base64.b64encode(password.encode()).decode()

def decrypt_password(encrypted: str) -> str:
    import base64
    return base64.b64decode(encrypted.encode()).decode()

@router.post("", response_model=ProtocolResponse)
def create_protocol(protocol: ProtocolCreate, db: Session = Depends(get_db)):
    existing = db.query(Protocol).filter(Protocol.name == protocol.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="协议名称已存在")

    existing_code = db.query(Protocol).filter(Protocol.code == protocol.code).first()
    if existing_code:
        raise HTTPException(status_code=400, detail="协议代码已存在")

    db_protocol = Protocol(
        name=protocol.name,
        code=protocol.code,
        version=protocol.version,
        description=protocol.description,
        protocol_type=protocol.protocol_type,
        transport_layer=protocol.transport_layer,
        port=protocol.port,
        host=protocol.host,
        auth_type=protocol.auth_type,
        config=json.dumps(protocol.config) if protocol.config else None,
        spec_document=json.dumps(protocol.spec_document) if protocol.spec_document else None,
        test_script=protocol.test_script,
        is_active=protocol.is_active,
    )
    db.add(db_protocol)
    db.commit()
    db.refresh(db_protocol)
    return db_protocol

@router.get("", response_model=List[ProtocolResponse])
def list_protocols(
    skip: int = 0,
    limit: int = 100,
    protocol_type: Optional[str] = None,
    is_active: Optional[int] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Protocol)
    if protocol_type:
        query = query.filter(Protocol.protocol_type == protocol_type)
    if is_active is not None:
        query = query.filter(Protocol.is_active == is_active)
    protocols = query.offset(skip).limit(limit).all()
    return protocols

@router.get("/{protocol_id}", response_model=ProtocolResponse)
def get_protocol(protocol_id: int, db: Session = Depends(get_db)):
    protocol = db.query(Protocol).filter(Protocol.id == protocol_id).first()
    if not protocol:
        raise HTTPException(status_code=404, detail="协议不存在")
    return protocol

@router.put("/{protocol_id}", response_model=ProtocolResponse)
def update_protocol(protocol_id: int, protocol: ProtocolUpdate, db: Session = Depends(get_db)):
    db_protocol = db.query(Protocol).filter(Protocol.id == protocol_id).first()
    if not db_protocol:
        raise HTTPException(status_code=404, detail="协议不存在")

    update_data = protocol.model_dump(exclude_unset=True)
    if "config" in update_data and update_data["config"] is not None:
        update_data["config"] = json.dumps(update_data["config"])
    if "spec_document" in update_data and update_data["spec_document"] is not None:
        update_data["spec_document"] = json.dumps(update_data["spec_document"])

    for key, value in update_data.items():
        setattr(db_protocol, key, value)

    db.commit()
    db.refresh(db_protocol)
    return db_protocol

@router.delete("/{protocol_id}")
def delete_protocol(protocol_id: int, db: Session = Depends(get_db)):
    db_protocol = db.query(Protocol).filter(Protocol.id == protocol_id).first()
    if not db_protocol:
        raise HTTPException(status_code=404, detail="协议不存在")

    sensors = db.query(Sensor).filter(Sensor.protocol_id == protocol_id).count()
    if sensors > 0:
        raise HTTPException(status_code=400, detail=f"该协议已被 {sensors} 个传感器使用,无法删除")

    db.delete(db_protocol)
    db.commit()
    return {"message": "协议已删除"}

@router.post("/test", response_model=ProtocolTestResponse)
def test_protocol_connection(test_req: ProtocolTestRequest, db: Session = Depends(get_db)):
    try:
        start_time = datetime.utcnow()

        if test_req.protocol_type in ["mqtt", "http", "tcp"]:
            if not test_req.host or not test_req.port:
                return ProtocolTestResponse(
                    success=False,
                    message="缺少主机地址或端口",
                    response_time=None
                )

            import socket
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(5)
            result = sock.connect_ex((test_req.host, test_req.port))
            sock.close()

            if result == 0:
                response_time = (datetime.utcnow() - start_time).total_seconds() * 1000
                return ProtocolTestResponse(
                    success=True,
                    message=f"成功连接到 {test_req.host}:{test_req.port}",
                    response_time=response_time
                )
            else:
                return ProtocolTestResponse(
                    success=False,
                    message=f"无法连接到 {test_req.host}:{test_req.port}",
                    response_time=None
                )
        else:
            return ProtocolTestResponse(
                success=True,
                message="协议测试功能暂未实现",
                response_time=None
            )
    except Exception as e:
        return ProtocolTestResponse(
            success=False,
            message=f"测试失败: {str(e)}",
            response_time=None
        )

@router.get("/{protocol_id}/sensors", response_model=List[SensorResponse])
def get_protocol_sensors(protocol_id: int, db: Session = Depends(get_db)):
    protocol = db.query(Protocol).filter(Protocol.id == protocol_id).first()
    if not protocol:
        raise HTTPException(status_code=404, detail="协议不存在")

    sensors = db.query(Sensor).filter(Sensor.protocol_id == protocol_id).all()
    return sensors
