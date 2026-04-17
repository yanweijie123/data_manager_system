from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from datetime import datetime
from urllib.parse import quote_plus
import json
import base64

from database import get_db
from models import DataSource
from schemas import (DataSourceCreate, DataSourceUpdate, DataSourceResponse,
                    DataSourceTestRequest, DataSourceTestResponse)

router = APIRouter(prefix="/api/datasources", tags=["数据源管理"])

def encrypt_password(password: str) -> str:
    """简单的密码加密(实际生产应使用更安全的方法)"""
    return base64.b64encode(password.encode()).decode()

def decrypt_password(encrypted: str) -> str:
    """密码解密"""
    return base64.b64decode(encrypted.encode()).decode()


def test_mysql_connection(host: str, port: int, username: str, password: str,
                          database: Optional[str], timeout: int) -> Dict[str, Any]:
    """测试MySQL连接"""
    try:
        import pymysql
        conn = pymysql.connect(
            host=host,
            port=port,
            user=username,
            password=password,
            database=database,
            connect_timeout=timeout
        )
        cursor = conn.cursor()
        cursor.execute("SELECT VERSION()")
        version = cursor.fetchone()[0]
        cursor.close()
        conn.close()
        return {"success": True, "message": "MySQL连接成功", "server_version": version}
    except ImportError:
        try:
            from sqlalchemy import create_engine
            database_str = f"mysql+pymysql://{username}:{quote_plus(password)}@{host}:{port}/{database or ''}"
            engine = create_engine(database_str, connect_args={"connect_timeout": timeout})
            with engine.connect() as conn:
                result = conn.execute("SELECT VERSION()")
                version = result.fetchone()[0]
            engine.dispose()
            return {"success": True, "message": "MySQL连接成功", "server_version": version}
        except Exception as e:
            return {"success": False, "message": f"MySQL连接失败: {str(e)}"}
    except Exception as e:
        return {"success": False, "message": f"MySQL连接失败: {str(e)}"}


def test_postgresql_connection(host: str, port: int, username: str, password: str,
                               database: Optional[str], timeout: int) -> Dict[str, Any]:
    """测试PostgreSQL连接"""
    try:
        import psycopg2
        conn = psycopg2.connect(
            host=host,
            port=port,
            user=username,
            password=password,
            dbname=database,
            connect_timeout=timeout
        )
        cursor = conn.cursor()
        cursor.execute("SELECT version()")
        version = cursor.fetchone()[0]
        cursor.close()
        conn.close()
        return {"success": True, "message": "PostgreSQL连接成功", "server_version": version}
    except ImportError:
        try:
            from sqlalchemy import create_engine
            database_str = f"postgresql://{username}:{quote_plus(password)}@{host}:{port}/{database or ''}"
            engine = create_engine(database_str, connect_args={"connect_timeout": timeout})
            with engine.connect() as conn:
                result = conn.execute("SELECT version()")
                version = result.fetchone()[0]
            engine.dispose()
            return {"success": True, "message": "PostgreSQL连接成功", "server_version": version}
        except Exception as e:
            return {"success": False, "message": f"PostgreSQL连接失败: {str(e)}"}
    except Exception as e:
        return {"success": False, "message": f"PostgreSQL连接失败: {str(e)}"}


def test_sqlserver_connection(host: str, port: int, username: str, password: str,
                              database: Optional[str], timeout: int) -> Dict[str, Any]:
    """测试SQL Server连接"""
    try:
        import pyodbc
        conn_str = f"DRIVER={{ODBC Driver 17 for SQL Server}};SERVER={host},{port};DATABASE={database or 'master'};UID={username};PWD={password}"
        conn = pyodbc.connect(conn_str, timeout=timeout)
        cursor = conn.cursor()
        cursor.execute("SELECT @@VERSION")
        version = cursor.fetchone()[0]
        cursor.close()
        conn.close()
        return {"success": True, "message": "SQL Server连接成功", "server_version": version[:50]}
    except ImportError:
        try:
            from sqlalchemy import create_engine
            database_str = f"mssql+pyodbc://{username}:{quote_plus(password)}@{host}:{port}/{database or 'master'}?driver=ODBC+Driver+17+for+SQL+Server"
            engine = create_engine(database_str, connect_args={"timeout": timeout})
            with engine.connect() as conn:
                result = conn.execute("SELECT @@VERSION")
                version = result.fetchone()[0]
            engine.dispose()
            return {"success": True, "message": "SQL Server连接成功", "server_version": version[:50]}
        except Exception as e:
            return {"success": False, "message": f"SQL Server连接失败: {str(e)}"}
    except Exception as e:
        return {"success": False, "message": f"SQL Server连接失败: {str(e)}"}


def test_http_api_connection(api_url: str, api_key: Optional[str],
                             headers: Optional[Dict[str, str]], timeout: int) -> Dict[str, Any]:
    """测试HTTP API连接"""
    try:
        import requests
        request_headers = {}
        if headers:
            request_headers.update(headers)
        if api_key:
            request_headers["Authorization"] = f"Bearer {api_key}"
        
        response = requests.get(api_url, headers=request_headers, timeout=timeout)
        if response.status_code < 400:
            return {
                "success": True,
                "message": f"HTTP API连接成功 (状态码: {response.status_code})",
                "server_version": f"HTTP {response.status_code}"
            }
        else:
            return {
                "success": False,
                "message": f"HTTP API返回错误 (状态码: {response.status_code})"
            }
    except ImportError:
        return {"success": False, "message": "requests库未安装，无法测试HTTP API连接"}
    except Exception as e:
        return {"success": False, "message": f"HTTP API连接失败: {str(e)}"}


@router.post("", response_model=DataSourceResponse)
def create_datasource(source: DataSourceCreate, db: Session = Depends(get_db)):
    """创建数据源"""
    existing = db.query(DataSource).filter(DataSource.name == source.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="数据源名称已存在")
    
    db_source = DataSource(
        name=source.name,
        type=source.type,
        host=source.host,
        port=source.port,
        database_name=source.database_name,
        username=source.username,
        encrypted_password=encrypt_password(source.password) if source.password else None,
        api_url=source.api_url,
        api_key=source.api_key,
        headers=json.dumps(source.headers) if source.headers else None,
        connection_timeout=source.connection_timeout,
        query_timeout=source.query_timeout,
        pool_size=source.pool_size,
        max_overflow=source.max_overflow,
    )
    db.add(db_source)
    db.commit()
    db.refresh(db_source)
    return db_source


@router.get("", response_model=List[DataSourceResponse])
def list_datasources(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """获取数据源列表"""
    sources = db.query(DataSource).offset(skip).limit(limit).all()
    return sources


@router.get("/{source_id}", response_model=DataSourceResponse)
def get_datasource(source_id: int, db: Session = Depends(get_db)):
    """获取数据源详情"""
    source = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="数据源不存在")
    return source


@router.put("/{source_id}", response_model=DataSourceResponse)
def update_datasource(source_id: int, source: DataSourceUpdate, db: Session = Depends(get_db)):
    """更新数据源"""
    db_source = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not db_source:
        raise HTTPException(status_code=404, detail="数据源不存在")
    
    update_data = source.model_dump(exclude_unset=True)
    if "password" in update_data and update_data["password"]:
        update_data["encrypted_password"] = encrypt_password(update_data.pop("password"))
    if "headers" in update_data and update_data["headers"] is not None:
        update_data["headers"] = json.dumps(update_data["headers"])
    
    for key, value in update_data.items():
        setattr(db_source, key, value)
    
    db.commit()
    db.refresh(db_source)
    return db_source


@router.delete("/{source_id}")
def delete_datasource(source_id: int, db: Session = Depends(get_db)):
    """删除数据源"""
    db_source = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not db_source:
        raise HTTPException(status_code=404, detail="数据源不存在")
    
    db.delete(db_source)
    db.commit()
    return {"message": "数据源已删除"}


@router.post("/{source_id}/test", response_model=DataSourceTestResponse)
def test_datasource_connection(source_id: int, db: Session = Depends(get_db)):
    """测试数据源连接"""
    db_source = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not db_source:
        raise HTTPException(status_code=404, detail="数据源不存在")
    
    source_type = db_source.type.lower()
    timeout = db_source.connection_timeout or 30
    
    if source_type == "mysql":
        result = test_mysql_connection(
            host=db_source.host or "",
            port=db_source.port or 3306,
            username=db_source.username or "",
            password=decrypt_password(db_source.encrypted_password) if db_source.encrypted_password else "",
            database=db_source.database_name,
            timeout=timeout
        )
    elif source_type == "postgresql":
        result = test_postgresql_connection(
            host=db_source.host or "",
            port=db_source.port or 5432,
            username=db_source.username or "",
            password=decrypt_password(db_source.encrypted_password) if db_source.encrypted_password else "",
            database=db_source.database_name,
            timeout=timeout
        )
    elif source_type == "sqlserver":
        result = test_sqlserver_connection(
            host=db_source.host or "",
            port=db_source.port or 1433,
            username=db_source.username or "",
            password=decrypt_password(db_source.encrypted_password) if db_source.encrypted_password else "",
            database=db_source.database_name,
            timeout=timeout
        )
    elif source_type == "http_api":
        headers = json.loads(db_source.headers) if db_source.headers else None
        result = test_http_api_connection(
            api_url=db_source.api_url or "",
            api_key=db_source.api_key,
            headers=headers,
            timeout=timeout
        )
    else:
        result = {"success": False, "message": f"不支持的数据源类型: {source_type}"}
    
    db_source.last_test_at = datetime.utcnow()
    if not result["success"]:
        db_source.last_error = result["message"]
        db_source.status = "error"
    else:
        db_source.last_error = None
        db_source.status = "active"
    db.commit()
    
    return DataSourceTestResponse(
        success=result["success"],
        message=result["message"],
        server_version=result.get("server_version")
    )


@router.get("/{source_id}/status")
def get_datasource_status(source_id: int, db: Session = Depends(get_db)):
    """获取连接状态"""
    db_source = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not db_source:
        raise HTTPException(status_code=404, detail="数据源不存在")
    
    return {
        "id": db_source.id,
        "name": db_source.name,
        "type": db_source.type,
        "status": db_source.status,
        "last_test_at": db_source.last_test_at,
        "last_error": db_source.last_error,
        "is_configured": bool(
            (db_source.type == "http_api" and db_source.api_url) or
            (db_source.host and db_source.port)
        )
    }


@router.post("/{source_id}/reconnect", response_model=DataSourceTestResponse)
def reconnect_datasource(source_id: int, db: Session = Depends(get_db)):
    """重新连接"""
    db_source = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not db_source:
        raise HTTPException(status_code=404, detail="数据源不存在")
    
    db_source.status = "connecting"
    db.commit()
    
    timeout = db_source.connection_timeout or 30
    source_type = db_source.type.lower()
    
    if source_type == "mysql":
        result = test_mysql_connection(
            host=db_source.host or "",
            port=db_source.port or 3306,
            username=db_source.username or "",
            password=decrypt_password(db_source.encrypted_password) if db_source.encrypted_password else "",
            database=db_source.database_name,
            timeout=timeout
        )
    elif source_type == "postgresql":
        result = test_postgresql_connection(
            host=db_source.host or "",
            port=db_source.port or 5432,
            username=db_source.username or "",
            password=decrypt_password(db_source.encrypted_password) if db_source.encrypted_password else "",
            database=db_source.database_name,
            timeout=timeout
        )
    elif source_type == "sqlserver":
        result = test_sqlserver_connection(
            host=db_source.host or "",
            port=db_source.port or 1433,
            username=db_source.username or "",
            password=decrypt_password(db_source.encrypted_password) if db_source.encrypted_password else "",
            database=db_source.database_name,
            timeout=timeout
        )
    elif source_type == "http_api":
        headers = json.loads(db_source.headers) if db_source.headers else None
        result = test_http_api_connection(
            api_url=db_source.api_url or "",
            api_key=db_source.api_key,
            headers=headers,
            timeout=timeout
        )
    else:
        result = {"success": False, "message": f"不支持的数据源类型: {source_type}"}
    
    db_source.last_test_at = datetime.utcnow()
    if result["success"]:
        db_source.last_error = None
        db_source.status = "active"
    else:
        db_source.last_error = result["message"]
        db_source.status = "error"
    db.commit()
    
    return DataSourceTestResponse(
        success=result["success"],
        message=result["message"],
        server_version=result.get("server_version")
    )