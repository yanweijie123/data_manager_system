from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from database import get_db
from models import Asset, Relation, RelationType
from schemas import (
    RelationCreate, RelationResponse, RelationWithDetails,
    RelationTypeCreate, RelationTypeResponse,
    GraphNode, GraphEdge, RelationGraph
)

router = APIRouter(prefix="/api/relations", tags=["relations"])

# ==================== 关系类型 ====================
@router.get("/types", response_model=List[RelationTypeResponse])
def get_relation_types(db: Session = Depends(get_db)):
    """获取所有关系类型"""
    return db.query(RelationType).all()

@router.post("/types", response_model=RelationTypeResponse)
def create_relation_type(type_data: RelationTypeCreate, db: Session = Depends(get_db)):
    """创建关系类型"""
    if db.query(RelationType).filter(RelationType.name == type_data.name).first():
        raise HTTPException(status_code=400, detail="关系类型名称已存在")
    
    db_type = RelationType(**type_data.model_dump())
    db.add(db_type)
    db.commit()
    db.refresh(db_type)
    return db_type

@router.delete("/types/{type_id}")
def delete_relation_type(type_id: int, db: Session = Depends(get_db)):
    """删除关系类型"""
    db_type = db.query(RelationType).filter(RelationType.id == type_id).first()
    if not db_type:
        raise HTTPException(status_code=404, detail="关系类型不存在")
    
    # 检查是否有关系使用此类型
    if db.query(Relation).filter(Relation.relation_type_id == type_id).first():
        raise HTTPException(status_code=400, detail="此类型下还有关系，无法删除")
    
    db.delete(db_type)
    db.commit()
    return {"message": "删除成功"}

# ==================== 关系 ====================
@router.get("", response_model=List[RelationWithDetails])
def get_relations(db: Session = Depends(get_db)):
    """获取所有关系"""
    return db.query(Relation).all()

@router.post("", response_model=RelationResponse)
def create_relation(relation_data: RelationCreate, db: Session = Depends(get_db)):
    """创建关系"""
    # 检查资产是否存在
    if not db.query(Asset).filter(Asset.id == relation_data.source_id).first():
        raise HTTPException(status_code=400, detail="源资产不存在")
    if not db.query(Asset).filter(Asset.id == relation_data.target_id).first():
        raise HTTPException(status_code=400, detail="目标资产不存在")
    if not db.query(RelationType).filter(RelationType.id == relation_data.relation_type_id).first():
        raise HTTPException(status_code=400, detail="关系类型不存在")
    
    # 检查关系是否已存在
    existing = db.query(Relation).filter(
        Relation.source_id == relation_data.source_id,
        Relation.target_id == relation_data.target_id,
        Relation.relation_type_id == relation_data.relation_type_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="关系已存在")
    
    db_relation = Relation(**relation_data.model_dump())
    db.add(db_relation)
    db.commit()
    db.refresh(db_relation)
    return db_relation

@router.delete("/{relation_id}")
def delete_relation(relation_id: int, db: Session = Depends(get_db)):
    """删除关系"""
    db_relation = db.query(Relation).filter(Relation.id == relation_id).first()
    if not db_relation:
        raise HTTPException(status_code=404, detail="关系不存在")
    
    db.delete(db_relation)
    db.commit()
    return {"message": "删除成功"}

# ==================== 关系图 ====================
@router.get("/graph", response_model=RelationGraph)
def get_relation_graph(asset_id: int = None, db: Session = Depends(get_db)):
    """获取关系图数据"""
    nodes = []
    edges = []
    
    # 如果指定了资产ID，只获取该资产及其相关资产
    if asset_id:
        asset = db.query(Asset).filter(Asset.id == asset_id).first()
        if not asset:
            raise HTTPException(status_code=404, detail="资产不存在")
        
        # 获取所有相关资产ID
        asset_ids = {asset_id}
        relations = db.query(Relation).filter(
            (Relation.source_id == asset_id) | (Relation.target_id == asset_id)
        ).all()
        
        for rel in relations:
            asset_ids.add(rel.source_id)
            asset_ids.add(rel.target_id)
        
        # 获取所有相关资产
        assets = db.query(Asset).filter(Asset.id.in_(asset_ids)).all()
        relations = db.query(Relation).filter(
            Relation.source_id.in_(asset_ids), Relation.target_id.in_(asset_ids)
        ).all()
    else:
        # 获取所有资产和关系
        assets = db.query(Asset).all()
        relations = db.query(Relation).all()
    
    # 构建节点
    for asset in assets:
        nodes.append(GraphNode(
            id=str(asset.id),
            type="asset",
            data={
                "label": asset.name,
                "typeId": asset.type_id,
                "typeName": asset.asset_type.name if asset.asset_type else "Unknown",
                "color": asset.asset_type.color if asset.asset_type else "#3b82f6",
                "icon": asset.asset_type.icon if asset.asset_type else "box"
            },
            position={"x": 0, "y": 0}
        ))
    
    # 构建边
    for rel in relations:
        edges.append(GraphEdge(
            id=f"e{rel.source_id}-{rel.target_id}",
            source=str(rel.source_id),
            target=str(rel.target_id),
            type="relation",
            data={
                "label": rel.relation_type.name if rel.relation_type else "相关",
                "color": rel.relation_type.color if rel.relation_type else "#94a3b8"
            }
        ))
    
    return RelationGraph(nodes=nodes, edges=edges)
