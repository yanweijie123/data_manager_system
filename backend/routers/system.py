from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from typing import List
import json

from database import get_db
from models import SystemConfig, User
from schemas import SystemConfigCreate, SystemConfigUpdate, SystemConfigResponse, AIConfig
from routers.auth import get_current_user, log_operation

router = APIRouter(prefix="/api/system", tags=["system"])

# ==================== 系统配置管理 ====================
@router.get("/configs", response_model=List[SystemConfigResponse])
def get_configs(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """获取所有系统配置"""
    if not current_user or current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    return db.query(SystemConfig).all()

@router.get("/configs/{key}")
def get_config(key: str, db: Session = Depends(get_db)):
    """获取单个配置"""
    config = db.query(SystemConfig).filter(SystemConfig.key == key).first()
    if not config:
        return {"key": key, "value": None}
    return {"key": config.key, "value": config.value}

@router.put("/configs/{key}")
def set_config(key: str, value: str, request: Request, db: Session = Depends(get_db), 
               current_user: User = Depends(get_current_user)):
    """设置配置"""
    if not current_user or current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    config = db.query(SystemConfig).filter(SystemConfig.key == key).first()
    if config:
        config.value = value
    else:
        config = SystemConfig(key=key, value=value)
        db.add(config)
    
    log_operation(db, current_user, "update", "system", "config", detail={"key": key}, request=request)
    db.commit()
    return {"message": "配置已更新"}

# ==================== AI配置 ====================
@router.get("/ai-config")
def get_ai_config(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """获取AI配置"""
    if not current_user or current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    config = db.query(SystemConfig).filter(SystemConfig.key == "ai_config").first()
    if config and config.value:
        return json.loads(config.value)
    return AIConfig().model_dump()

@router.put("/ai-config")
def set_ai_config(config: AIConfig, request: Request, db: Session = Depends(get_db),
                  current_user: User = Depends(get_current_user)):
    """设置AI配置"""
    if not current_user or current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    ai_config = db.query(SystemConfig).filter(SystemConfig.key == "ai_config").first()
    config_value = config.model_dump_json()
    
    if ai_config:
        ai_config.value = config_value
    else:
        ai_config = SystemConfig(key="ai_config", value=config_value, description="AI接口配置")
        db.add(ai_config)
    
    log_operation(db, current_user, "update", "system", "ai_config", request=request)
    db.commit()
    return {"message": "AI配置已更新"}

# ==================== 用户管理 ====================
@router.get("/users")
def get_users(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """获取用户列表"""
    if not current_user or current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    users = db.query(User).all()
    return [{"id": u.id, "username": u.username, "email": u.email, "nickname": u.nickname,
             "role": u.role, "is_active": u.is_active, "last_login": u.last_login,
             "created_at": u.created_at} for u in users]

@router.put("/users/{user_id}/status")
def toggle_user_status(user_id: int, request: Request, db: Session = Depends(get_db),
                       current_user: User = Depends(get_current_user)):
    """启用/禁用用户"""
    if not current_user or current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    
    user.is_active = 0 if user.is_active == 1 else 1
    log_operation(db, current_user, "toggle_status", "system", "user", user_id, request=request)
    db.commit()
    return {"message": "状态已更新"}

# ==================== 操作日志 ====================
@router.get("/logs")
def get_logs(skip: int = 0, limit: int = 50, module: str = None, action: str = None,
             db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """获取操作日志"""
    if not current_user or current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    query = db.query(SystemConfig)
    # 重新导入OperationLog
    from models import OperationLog
    query = db.query(OperationLog)
    
    if module:
        query = query.filter(OperationLog.module == module)
    if action:
        query = query.filter(OperationLog.action == action)
    
    logs = query.order_by(OperationLog.created_at.desc()).offset(skip).limit(limit).all()
    total = query.count()
    
    return {
        "items": logs,
        "total": total,
        "skip": skip,
        "limit": limit
    }
