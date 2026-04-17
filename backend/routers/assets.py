from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import json

from database import get_db
from models import Asset, AssetType, ChangeLog
from schemas import (
    AssetCreate, AssetUpdate, AssetResponse, AssetWithRelations,
    AssetTypeCreate, AssetTypeUpdate, AssetTypeResponse
)

router = APIRouter(prefix="/api/assets", tags=["assets"])

# ==================== 资产类型 ====================
@router.get("/types", response_model=List[AssetTypeResponse])
def get_asset_types(db: Session = Depends(get_db)):
    """获取所有资产类型"""
    return db.query(AssetType).all()

@router.post("/types", response_model=AssetTypeResponse)
def create_asset_type(type_data: AssetTypeCreate, db: Session = Depends(get_db)):
    """创建资产类型"""
    # 检查名称是否已存在
    if db.query(AssetType).filter(AssetType.name == type_data.name).first():
        raise HTTPException(status_code=400, detail="资产类型名称已存在")
    
    db_type = AssetType(**type_data.model_dump())
    db.add(db_type)
    db.commit()
    db.refresh(db_type)
    return db_type

@router.put("/types/{type_id}", response_model=AssetTypeResponse)
def update_asset_type(type_id: int, type_data: AssetTypeUpdate, db: Session = Depends(get_db)):
    """更新资产类型"""
    db_type = db.query(AssetType).filter(AssetType.id == type_id).first()
    if not db_type:
        raise HTTPException(status_code=404, detail="资产类型不存在")
    
    for key, value in type_data.model_dump(exclude_unset=True).items():
        setattr(db_type, key, value)
    
    db.commit()
    db.refresh(db_type)
    return db_type

@router.delete("/types/{type_id}")
def delete_asset_type(type_id: int, db: Session = Depends(get_db)):
    """删除资产类型"""
    db_type = db.query(AssetType).filter(AssetType.id == type_id).first()
    if not db_type:
        raise HTTPException(status_code=404, detail="资产类型不存在")
    
    # 检查是否有资产使用此类型
    if db.query(Asset).filter(Asset.type_id == type_id).first():
        raise HTTPException(status_code=400, detail="此类型下还有资产，无法删除")
    
    db.delete(db_type)
    db.commit()
    return {"message": "删除成功"}

# ==================== 资产 ====================
@router.get("", response_model=List[AssetResponse])
def get_assets(type_id: int = None, search: str = None, db: Session = Depends(get_db)):
    """获取资产列表"""
    query = db.query(Asset)
    
    if type_id:
        query = query.filter(Asset.type_id == type_id)
    
    if search:
        query = query.filter(Asset.name.contains(search))
    
    return query.all()

@router.get("/{asset_id}", response_model=AssetWithRelations)
def get_asset(asset_id: int, db: Session = Depends(get_db)):
    """获取资产详情"""
    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="资产不存在")
    return asset

@router.post("", response_model=AssetResponse)
def create_asset(asset_data: AssetCreate, db: Session = Depends(get_db)):
    """创建资产"""
    # 检查资产类型是否存在
    if not db.query(AssetType).filter(AssetType.id == asset_data.type_id).first():
        raise HTTPException(status_code=400, detail="资产类型不存在")
    
    db_asset = Asset(**asset_data.model_dump())
    db.add(db_asset)
    db.commit()
    db.refresh(db_asset)
    
    # 记录创建日志
    log = ChangeLog(
        asset_id=db_asset.id,
        field_name="__created__",
        old_value=None,
        new_value=db_asset.name,
        change_reason="创建资产"
    )
    db.add(log)
    db.commit()
    
    return db_asset

@router.put("/{asset_id}", response_model=AssetResponse)
def update_asset(asset_id: int, asset_data: AssetUpdate, db: Session = Depends(get_db)):
    """更新资产"""
    db_asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not db_asset:
        raise HTTPException(status_code=404, detail="资产不存在")
    
    # 记录变更日志
    for key, new_value in asset_data.model_dump(exclude_unset=True).items():
        old_value = getattr(db_asset, key)
        if old_value != new_value:
            # 如果是字典或列表，转换为JSON字符串比较
            if isinstance(old_value, (dict, list)):
                old_value = json.dumps(old_value, ensure_ascii=False)
            if isinstance(new_value, (dict, list)):
                new_value = json.dumps(new_value, ensure_ascii=False)
            
            log = ChangeLog(
                asset_id=asset_id,
                field_name=key,
                old_value=str(old_value) if old_value else None,
                new_value=str(new_value) if new_value else None,
                change_reason="更新资产"
            )
            db.add(log)
        
        setattr(db_asset, key, new_value)
    
    db.commit()
    db.refresh(db_asset)
    return db_asset

@router.delete("/{asset_id}")
def delete_asset(asset_id: int, db: Session = Depends(get_db)):
    """删除资产"""
    db_asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not db_asset:
        raise HTTPException(status_code=404, detail="资产不存在")
    
    db.delete(db_asset)
    db.commit()
    return {"message": "删除成功"}

@router.get("/{asset_id}/history")
def get_asset_history(asset_id: int, db: Session = Depends(get_db)):
    """获取资产变更历史"""
    logs = db.query(ChangeLog).filter(ChangeLog.asset_id == asset_id).order_by(ChangeLog.changed_at.desc()).all()
    return logs
