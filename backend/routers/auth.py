from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import Optional
import hashlib
import secrets
import json

from database import get_db
from models import User, OperationLog
from schemas import UserCreate, UserUpdate, UserResponse, UserLogin, TokenResponse

router = APIRouter(prefix="/api/auth", tags=["auth"])

def hash_password(password: str) -> str:
    """密码哈希"""
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(password: str, hash: str) -> bool:
    """验证密码"""
    return hash_password(password) == hash

def create_token() -> str:
    """创建访问令牌"""
    return secrets.token_hex(32)

# 简单的内存token存储（生产环境应使用Redis等）
tokens_db = {}

def get_current_user(request: Request, db: Session = Depends(get_db)) -> Optional[User]:
    """获取当前登录用户"""
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None
    
    token = auth_header[7:]
    user_id = tokens_db.get(token)
    if not user_id:
        return None
    
    user = db.query(User).filter(User.id == user_id, User.is_active == 1).first()
    return user

def get_current_admin_user(request: Request, db: Session = Depends(get_db)) -> User:
    """获取当前管理员用户，非管理员抛出403"""
    user = get_current_user(request, db)
    if not user:
        raise HTTPException(status_code=401, detail="未登录")
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    return user

def log_operation(db: Session, user: User, action: str, module: str, 
                  resource_type: str = None, resource_id: int = None, 
                  detail: dict = None, request: Request = None):
    """记录操作日志"""
    log = OperationLog(
        user_id=user.id if user else None,
        username=user.username if user else None,
        action=action,
        module=module,
        resource_type=resource_type,
        resource_id=resource_id,
        detail=json.dumps(detail, ensure_ascii=False) if detail else None,
        ip_address=request.client.host if request else None,
        user_agent=request.headers.get("user-agent") if request else None
    )
    db.add(log)
    db.commit()

@router.post("/register", response_model=UserResponse)
def register(user_data: UserCreate, request: Request, db: Session = Depends(get_db)):
    """用户注册"""
    # 检查用户名是否存在
    if db.query(User).filter(User.username == user_data.username).first():
        raise HTTPException(status_code=400, detail="用户名已存在")
    
    # 检查邮箱是否存在
    if db.query(User).filter(User.email == user_data.email).first():
        raise HTTPException(status_code=400, detail="邮箱已被注册")
    
    # 创建用户
    user = User(
        username=user_data.username,
        email=user_data.email,
        password_hash=hash_password(user_data.password),
        nickname=user_data.nickname or user_data.username
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    
    return user

@router.post("/login", response_model=TokenResponse)
def login(login_data: UserLogin, request: Request, db: Session = Depends(get_db)):
    """用户登录"""
    user = db.query(User).filter(User.username == login_data.username).first()
    
    if not user or not verify_password(login_data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="用户名或密码错误")
    
    if user.is_active != 1:
        raise HTTPException(status_code=403, detail="账户已被禁用")
    
    # 创建token
    token = create_token()
    tokens_db[token] = user.id
    
    # 更新最后登录时间
    user.last_login = datetime.utcnow()
    db.commit()
    
    # 记录登录日志
    log_operation(db, user, "login", "auth", request=request)
    
    return TokenResponse(
        access_token=token,
        user=UserResponse.model_validate(user)
    )

@router.post("/logout")
def logout(request: Request):
    """用户登出"""
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header[7:]
        if token in tokens_db:
            del tokens_db[token]
    return {"message": "已退出登录"}

@router.get("/me", response_model=UserResponse)
def get_me(request: Request, db: Session = Depends(get_db)):
    """获取当前用户信息"""
    user = get_current_user(request, db)
    if not user:
        raise HTTPException(status_code=401, detail="未登录")
    return user

@router.put("/me", response_model=UserResponse)
def update_me(update_data: UserUpdate, request: Request, db: Session = Depends(get_db)):
    """更新当前用户信息"""
    user = get_current_user(request, db)
    if not user:
        raise HTTPException(status_code=401, detail="未登录")
    
    if update_data.nickname:
        user.nickname = update_data.nickname
    if update_data.avatar:
        user.avatar = update_data.avatar
    if update_data.password:
        user.password_hash = hash_password(update_data.password)
    
    db.commit()
    db.refresh(user)
    return user

@router.get("/check")
def check_auth(request: Request, db: Session = Depends(get_db)):
    """检查登录状态"""
    user = get_current_user(request, db)
    if user:
        return {
            "authenticated": True,
            "user": {
                "id": user.id,
                "username": user.username,
                "nickname": user.nickname,
                "role": user.role
            }
        }
    return {"authenticated": False}
