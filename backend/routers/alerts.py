from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from database import get_db
from models import Alert
from schemas import AlertCreate, AlertResponse

router = APIRouter(prefix="/api/alerts", tags=["alerts"])

@router.get("", response_model=List[AlertResponse])
def get_alerts(is_read: int = None, db: Session = Depends(get_db)):
    """获取提醒列表"""
    query = db.query(Alert)
    
    if is_read is not None:
        query = query.filter(Alert.is_read == is_read)
    
    return query.order_by(Alert.created_at.desc()).all()

@router.get("/unread-count")
def get_unread_count(db: Session = Depends(get_db)):
    """获取未读提醒数量"""
    return {"count": db.query(Alert).filter(Alert.is_read == 0).count()}

@router.post("", response_model=AlertResponse)
def create_alert(alert_data: AlertCreate, db: Session = Depends(get_db)):
    """创建提醒"""
    db_alert = Alert(**alert_data.model_dump())
    db.add(db_alert)
    db.commit()
    db.refresh(db_alert)
    return db_alert

@router.put("/{alert_id}/read")
def mark_as_read(alert_id: int, db: Session = Depends(get_db)):
    """标记为已读"""
    db_alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not db_alert:
        raise HTTPException(status_code=404, detail="提醒不存在")
    
    db_alert.is_read = 1
    db.commit()
    return {"message": "已标记为已读"}

@router.put("/read-all")
def mark_all_as_read(db: Session = Depends(get_db)):
    """标记所有为已读"""
    db.query(Alert).filter(Alert.is_read == 0).update({"is_read": 1})
    db.commit()
    return {"message": "已全部标记为已读"}

@router.delete("/{alert_id}")
def delete_alert(alert_id: int, db: Session = Depends(get_db)):
    """删除提醒"""
    db_alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not db_alert:
        raise HTTPException(status_code=404, detail="提醒不存在")
    
    db.delete(db_alert)
    db.commit()
    return {"message": "删除成功"}
