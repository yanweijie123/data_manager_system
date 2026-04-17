from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
import markdown
import re

from database import get_db
from models import Page
from schemas import PageCreate, PageUpdate, PageResponse, PageWithChildren

router = APIRouter(prefix="/api/pages", tags=["pages"])

@router.get("", response_model=List[PageResponse])
def get_pages(parent_id: Optional[int] = None, db: Session = Depends(get_db)):
    """获取页面列表"""
    query = db.query(Page)
    
    if parent_id is None:
        # 获取根页面
        query = query.filter(Page.parent_id == None)
    else:
        query = query.filter(Page.parent_id == parent_id)
    
    return query.order_by(Page.order).all()

@router.get("/tree", response_model=List[PageWithChildren])
def get_page_tree(db: Session = Depends(get_db)):
    """获取页面树结构"""
    # 获取所有页面
    all_pages = db.query(Page).order_by(Page.order).all()
    
    # 构建树结构
    def build_tree(parent_id=None):
        children = [p for p in all_pages if p.parent_id == parent_id]
        result = []
        for page in children:
            page_dict = PageWithChildren(
                id=page.id,
                title=page.title,
                content=page.content,
                parent_id=page.parent_id,
                icon=page.icon,
                order=page.order,
                created_at=page.created_at,
                updated_at=page.updated_at,
                children=build_tree(page.id)
            )
            result.append(page_dict)
        return result
    
    return build_tree()

@router.get("/{page_id}", response_model=PageResponse)
def get_page(page_id: int, db: Session = Depends(get_db)):
    """获取页面详情"""
    page = db.query(Page).filter(Page.id == page_id).first()
    if not page:
        raise HTTPException(status_code=404, detail="页面不存在")
    return page

@router.post("", response_model=PageResponse)
def create_page(page_data: PageCreate, db: Session = Depends(get_db)):
    """创建页面"""
    # 检查父页面是否存在
    if page_data.parent_id:
        if not db.query(Page).filter(Page.id == page_data.parent_id).first():
            raise HTTPException(status_code=400, detail="父页面不存在")
    
    db_page = Page(**page_data.model_dump())
    db.add(db_page)
    db.commit()
    db.refresh(db_page)
    return db_page

@router.put("/{page_id}", response_model=PageResponse)
def update_page(page_id: int, page_data: PageUpdate, db: Session = Depends(get_db)):
    """更新页面"""
    db_page = db.query(Page).filter(Page.id == page_id).first()
    if not db_page:
        raise HTTPException(status_code=404, detail="页面不存在")
    
    for key, value in page_data.model_dump(exclude_unset=True).items():
        setattr(db_page, key, value)
    
    db.commit()
    db.refresh(db_page)
    return db_page

@router.delete("/{page_id}")
def delete_page(page_id: int, db: Session = Depends(get_db)):
    """删除页面"""
    db_page = db.query(Page).filter(Page.id == page_id).first()
    if not db_page:
        raise HTTPException(status_code=404, detail="页面不存在")
    
    # 检查是否有子页面
    if db.query(Page).filter(Page.parent_id == page_id).first():
        raise HTTPException(status_code=400, detail="请先删除子页面")
    
    db.delete(db_page)
    db.commit()
    return {"message": "删除成功"}

@router.post("/{page_id}/move")
def move_page(page_id: int, new_parent_id: Optional[int] = None, db: Session = Depends(get_db)):
    """移动页面到新的父级"""
    db_page = db.query(Page).filter(Page.id == page_id).first()
    if not db_page:
        raise HTTPException(status_code=404, detail="页面不存在")
    
    # 检查是否会造成循环
    if new_parent_id:
        if new_parent_id == page_id:
            raise HTTPException(status_code=400, detail="不能将页面移动到自己下面")
        
        # 检查新父级是否是当前页面的子页面
        def is_descendant(page_id, target_id):
            children = db.query(Page).filter(Page.parent_id == page_id).all()
            for child in children:
                if child.id == target_id:
                    return True
                if is_descendant(child.id, target_id):
                    return True
            return False
        
        if is_descendant(page_id, new_parent_id):
            raise HTTPException(status_code=400, detail="不能将页面移动到自己的子页面下面")
        
        if not db.query(Page).filter(Page.id == new_parent_id).first():
            raise HTTPException(status_code=400, detail="目标页面不存在")
    
    db_page.parent_id = new_parent_id
    db.commit()
    return {"message": "移动成功"}

def parse_markdown_to_content(md_content: str) -> List[Dict[str, Any]]:
    """将Markdown内容转换为页面内容格式"""
    content = []
    
    # 按行分割
    lines = md_content.split('\n')
    
    for line in lines:
        line = line.strip()
        
        # 处理标题
        if line.startswith('#'):
            level = line.count('#')
            title_text = line[level:].strip()
            content.append({
                "type": "heading",
                "level": level,
                "text": title_text
            })
        
        # 处理列表
        elif line.startswith('- ') or line.startswith('* '):
            content.append({
                "type": "list-item",
                "content": line[2:].strip()
            })
        
        # 处理有序列表
        elif re.match(r'^\d+\.', line):
            content.append({
                "type": "ordered-list-item",
                "content": re.sub(r'^\d+\.\s*', '', line)
            })
        
        # 处理粗体和斜体
        elif line:
            # 转换粗体
            line = re.sub(r'\*\*(.*?)\*\*', r'<strong>\1</strong>', line)
            # 转换斜体
            line = re.sub(r'\*(.*?)\*', r'<em>\1</em>', line)
            # 转换链接
            line = re.sub(r'\[(.*?)\]\((.*?)\)', r'<a href="\2">\1</a>', line)
            # 转换行内代码
            line = re.sub(r'`(.*?)`', r'<code>\1</code>', line)
            
            content.append({
                "type": "paragraph",
                "text": line
            })
        
        # 空行
        else:
            content.append({
                "type": "paragraph",
                "text": ""
            })
    
    return content

@router.post("/import")
async def import_page_from_file(
    file: UploadFile = File(...),
    parent_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    """从Markdown文件导入页面"""
    # 检查文件类型
    if not file.filename.endswith('.md'):
        raise HTTPException(status_code=400, detail="只支持Markdown文件(.md)")
    
    # 读取文件内容
    content = await file.read()
    md_content = content.decode('utf-8')
    
    # 从文件名提取标题
    title = file.filename.replace('.md', '')
    
    # 解析Markdown内容
    page_content = parse_markdown_to_content(md_content)
    
    # 创建页面
    page_data = PageCreate(
        title=title,
        content=page_content,
        parent_id=parent_id,
        icon="📄"
    )
    
    # 检查父页面是否存在
    if parent_id:
        if not db.query(Page).filter(Page.id == parent_id).first():
            raise HTTPException(status_code=400, detail="父页面不存在")
    
    db_page = Page(**page_data.model_dump())
    db.add(db_page)
    db.commit()
    db.refresh(db_page)
    
    return {
        "message": "文件导入成功",
        "page_id": db_page.id,
        "title": db_page.title
    }
