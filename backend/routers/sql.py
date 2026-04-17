from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import Optional, List, Dict, Any, Tuple
from datetime import datetime
from urllib.parse import quote_plus
import re

from database import get_db
from models import DataSource, User
from schemas import SQLExecuteRequest, SQLExecuteResponse, SQLDataSource
from routers.auth import get_current_admin_user
from routers.datasources import decrypt_password

router = APIRouter(prefix="/api/sql", tags=["SQL终端"])

DANGEROUS_KEYWORDS = [
    'DROP', 'TRUNCATE', 'DELETE', 'ALTER', 'CREATE',
    'INSERT', 'UPDATE', 'GRANT', 'REVOKE', 'EXEC', 'EXECUTE'
]

def validate_sql(sql: str) -> Tuple[bool, str]:
    sql_upper = sql.upper().strip()

    for keyword in DANGEROUS_KEYWORDS:
        pattern = r'\b' + keyword + r'\b'
        if re.search(pattern, sql_upper):
            return False, f"不允许执行危险SQL语句: {keyword}"

    if not sql_upper.startswith('SELECT') and not sql_upper.startswith('SHOW') and not sql_upper.startswith('DESCRIBE') and not sql_upper.startswith('EXPLAIN'):
        return False, "只允许执行SELECT、SHOW、DESCRIBE、EXPLAIN语句"

    return True, ""

def sanitize_sql(sql: str, limit: int) -> str:
    sql = sql.strip().rstrip(';')

    if 'LIMIT' not in sql.upper():
        sql = f"{sql} LIMIT {limit}"

    return sql

@router.post("/execute", response_model=SQLExecuteResponse)
def execute_sql(
    request: SQLExecuteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    valid, message = validate_sql(request.sql)
    if not valid:
        raise HTTPException(status_code=400, detail=message)

    data_source_id = request.data_source_id
    if not data_source_id:
        default_source = db.query(DataSource).filter(DataSource.status == 'active').first()
        if not default_source:
            raise HTTPException(status_code=400, detail="未找到可用的数据源")
        data_source_id = default_source.id

    data_source = db.query(DataSource).filter(DataSource.id == data_source_id).first()
    if not data_source:
        raise HTTPException(status_code=404, detail="数据源不存在")

    if data_source.status != 'active':
        raise HTTPException(status_code=400, detail=f"数据源状态异常: {data_source.status}")

    sanitized_sql = sanitize_sql(request.sql, request.limit or 1000)

    try:
        start_time = datetime.utcnow()

        if data_source.type == 'http_api':
            raise HTTPException(status_code=400, detail="HTTP API数据源不支持SQL查询")

        connection_params = {
            'host': data_source.host,
            'port': data_source.port,
            'database': data_source.database_name,
            'user': data_source.username,
        }
        if data_source.encrypted_password:
            connection_params['password'] = decrypt_password(data_source.encrypted_password)

        from sqlalchemy import create_engine

        if data_source.type == 'mysql':
            connection_url = f"mysql+pymysql://{connection_params['user']}:{quote_plus(connection_params.get('password', ''))}@{connection_params['host']}:{connection_params['port']}/{connection_params['database']}"
        elif data_source.type == 'postgresql':
            connection_url = f"postgresql://{connection_params['user']}:{quote_plus(connection_params.get('password', ''))}@{connection_params['host']}:{connection_params['port']}/{connection_params['database']}"
        elif data_source.type == 'sqlserver':
            connection_url = f"mssql+pymssql://{connection_params['user']}:{quote_plus(connection_params.get('password', ''))}@{connection_params['host']}:{connection_params['port']}/{connection_params['database']}"
        else:
            raise HTTPException(status_code=400, detail=f"不支持的数据源类型: {data_source.type}")

        engine = create_engine(
            connection_url,
            pool_size=5,
            max_overflow=10,
            pool_pre_ping=True,
            connect_args={'connect_timeout': data_source.connection_timeout or 30}
        )

        with engine.connect() as conn:
            result = conn.execute(text(sanitized_sql))
            columns = list(result.keys())
            rows = [dict(row._mapping) for row in result]

        engine.dispose()

        execution_time = (datetime.utcnow() - start_time).total_seconds() * 1000

        return SQLExecuteResponse(
            columns=columns,
            rows=rows,
            row_count=len(rows),
            execution_time=execution_time
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"SQL执行失败: {str(e)}")

@router.get("/data-sources", response_model=List[SQLDataSource])
def get_sql_data_sources(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    sources = db.query(DataSource).filter(
        DataSource.status.in_(['active', 'inactive'])
    ).all()

    return sources

@router.get("/tables")
def get_data_source_tables(
    data_source_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    data_source = db.query(DataSource).filter(DataSource.id == data_source_id).first()
    if not data_source:
        raise HTTPException(status_code=404, detail="数据源不存在")

    try:
        connection_params = {
            'host': data_source.host,
            'port': data_source.port,
            'database': data_source.database_name,
            'user': data_source.username,
        }
        if data_source.encrypted_password:
            connection_params['password'] = decrypt_password(data_source.encrypted_password)

        from sqlalchemy import create_engine

        if data_source.type == 'mysql':
            connection_url = f"mysql+pymysql://{connection_params['user']}:{quote_plus(connection_params.get('password', ''))}@{connection_params['host']}:{connection_params['port']}/{connection_params['database']}"
        elif data_source.type == 'postgresql':
            connection_url = f"postgresql://{connection_params['user']}:{quote_plus(connection_params.get('password', ''))}@{connection_params['host']}:{connection_params['port']}/{connection_params['database']}"
        elif data_source.type == 'sqlserver':
            connection_url = f"mssql+pymssql://{connection_params['user']}:{quote_plus(connection_params.get('password', ''))}@{connection_params['host']}:{connection_params['port']}/{connection_params['database']}"
        else:
            raise HTTPException(status_code=400, detail=f"不支持的数据源类型: {data_source.type}")

        engine = create_engine(connection_url, pool_pre_ping=True)

        with engine.connect() as conn:
            if data_source.type == 'mysql':
                result = conn.execute(text("SHOW TABLES"))
                tables = [row[0] for row in result]
            elif data_source.type == 'postgresql':
                result = conn.execute(text("SELECT tablename FROM pg_tables WHERE schemaname = 'public'"))
                tables = [row[0] for row in result]
            elif data_source.type == 'sqlserver':
                result = conn.execute(text("SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE'"))
                tables = [row[0] for row in result]
            else:
                tables = []

        engine.dispose()
        return tables

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"获取表列表失败: {str(e)}")
