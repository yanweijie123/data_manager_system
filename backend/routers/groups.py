from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from datetime import datetime

from database import get_db
from models import DataGroup
from schemas import (DataGroupCreate, DataGroupUpdate, DataGroupResponse,
                    DataGroupTreeResponse, DataGroupReorderRequest)

router = APIRouter(prefix="/api/groups", tags=["分组管理"])

def build_tree(groups: List[DataGroup], parent_id: Optional[int] = None) -> List[DataGroupTreeResponse]:
    tree = []
    for group in groups:
        if group.parent_id == parent_id:
            children = build_tree(groups, group.id)
            tree.append(DataGroupTreeResponse(
                id=group.id,
                name=group.name,
                parent_id=group.parent_id,
                type=group.type or 'folder',
                icon=group.icon,
                order=group.order or 0,
                children=children
            ))
    tree.sort(key=lambda x: x.order)
    return tree

@router.post("", response_model=DataGroupResponse)
def create_group(group: DataGroupCreate, db: Session = Depends(get_db)):
    if group.parent_id:
        parent = db.query(DataGroup).filter(DataGroup.id == group.parent_id).first()
        if not parent:
            raise HTTPException(status_code=400, detail="父分组不存在")

    db_group = DataGroup(
        name=group.name,
        parent_id=group.parent_id,
        type=group.type or 'folder',
        icon=group.icon,
        order=group.order or 0,
    )
    db.add(db_group)
    db.commit()
    db.refresh(db_group)
    return db_group

@router.get("", response_model=List[DataGroupTreeResponse])
def list_groups(db: Session = Depends(get_db)):
    groups = db.query(DataGroup).all()
    return build_tree(groups, parent_id=None)

@router.get("/{group_id}", response_model=DataGroupResponse)
def get_group(group_id: int, db: Session = Depends(get_db)):
    group = db.query(DataGroup).filter(DataGroup.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="分组不存在")
    return group

@router.put("/{group_id}", response_model=DataGroupResponse)
def update_group(group_id: int, group: DataGroupUpdate, db: Session = Depends(get_db)):
    db_group = db.query(DataGroup).filter(DataGroup.id == group_id).first()
    if not db_group:
        raise HTTPException(status_code=404, detail="分组不存在")

    update_data = group.model_dump(exclude_unset=True)

    if "parent_id" in update_data and update_data["parent_id"] is not None:
        new_parent_id = update_data["parent_id"]

        def is_descendant(parent_id: int, child_id: int) -> bool:
            children = db.query(DataGroup).filter(DataGroup.parent_id == parent_id).all()
            for child in children:
                if child.id == child_id:
                    return True
                if is_descendant(child.id, child_id):
                    return True
            return False

        if is_descendant(group_id, new_parent_id):
            raise HTTPException(status_code=400, detail="不能将分组移动到自己的子分组下")

    for key, value in update_data.items():
        setattr(db_group, key, value)

    db.commit()
    db.refresh(db_group)
    return db_group

@router.delete("/{group_id}")
def delete_group(group_id: int, db: Session = Depends(get_db)):
    db_group = db.query(DataGroup).filter(DataGroup.id == group_id).first()
    if not db_group:
        raise HTTPException(status_code=404, detail="分组不存在")

    db.delete(db_group)
    db.commit()
    return {"message": "分组已删除"}

@router.put("/reorder")
def reorder_groups(request: DataGroupReorderRequest, db: Session = Depends(get_db)):
    for group_data in request.groups:
        group_id = group_data.get("id")
        if group_id is None:
            continue

        db_group = db.query(DataGroup).filter(DataGroup.id == group_id).first()
        if db_group:
            if "parent_id" in group_data:
                db_group.parent_id = group_data["parent_id"]
            if "order" in group_data:
                db_group.order = group_data["order"]

    db.commit()
    return {"message": "分组顺序已更新"}