from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional, Dict, Any
import json
import httpx

from database import get_db
from models import SystemConfig, User, CMDBTable, CMDBField, CMDBRecord
from schemas import AIConfig
from routers.auth import get_current_user

router = APIRouter(prefix="/api/ai", tags=["ai"])

async def call_ai(config: AIConfig, messages: list) -> str:
    """调用AI API"""
    # 根据提供商设置默认API地址
    provider_configs = {
        "openai": {
            "base_url": "https://api.openai.com/v1",
            "auth_header": "Authorization",
            "auth_prefix": "Bearer"
        },
        "deepseek": {
            "base_url": "https://api.deepseek.com",
            "auth_header": "Authorization",
            "auth_prefix": "Bearer"
        },
        "glm": {
            "base_url": "https://open.bigmodel.cn/api/paas/v4",
            "auth_header": "Authorization",
            "auth_prefix": "Bearer"
        },
        "kimi": {
            "base_url": "https://api.moonshot.cn/v1",
            "auth_header": "Authorization",
            "auth_prefix": "Bearer"
        },
        "qwen": {
            "base_url": "https://dashscope.aliyuncs.com/api/v1",
            "auth_header": "Authorization",
            "auth_prefix": "Bearer"
        },
        "custom": {
            "base_url": config.api_base.rstrip("/") if config.api_base else "https://api.openai.com/v1",
            "auth_header": "Authorization",
            "auth_prefix": "Bearer"
        },
        "azure": {
            "base_url": config.api_base.rstrip("/") if config.api_base else "https://your-resource.openai.azure.com",
            "auth_header": "api-key",
            "auth_prefix": ""
        }
    }
    
    # 获取提供商配置
    provider_info = provider_configs.get(config.provider, provider_configs["openai"])
    
    async with httpx.AsyncClient() as client:
        headers = {
            "Content-Type": "application/json"
        }
        
        # 设置认证头
        if provider_info["auth_prefix"]:
            headers[provider_info["auth_header"]] = f"{provider_info['auth_prefix']} {config.api_key}"
        else:
            headers[provider_info["auth_header"]] = config.api_key
        
        base_url = provider_info["base_url"]
        
        # Azure使用不同的API路径
        if config.provider == "azure":
            url = f"{base_url}/openai/deployments/{config.model}/chat/completions?api-version=2024-02-15-preview"
        else:
            url = f"{base_url}/chat/completions"
        
        response = await client.post(
            url,
            headers=headers,
            json={
                "model": config.model,
                "messages": messages,
                "max_tokens": 500
            },
            timeout=30.0
        )
        
        if response.status_code == 200:
            data = response.json()
            return data["choices"][0]["message"]["content"]
        else:
            error_detail = response.text
            try:
                error_json = response.json()
                if "error" in error_json:
                    error_detail = error_json["error"].get("message", error_detail)
            except:
                pass
            raise Exception(f"API错误 ({response.status_code}): {error_detail}")


@router.post("/test")
async def test_ai_config(
    config: AIConfig,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """测试AI配置是否有效"""
    import traceback
    
    if not current_user or current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    if not config.api_key:
        return {"success": False, "message": "API Key 不能为空"}
    
    if not config.model:
        return {"success": False, "message": "模型名称不能为空"}
    
    try:
        messages = [
            {"role": "user", "content": "你好，请回复'测试成功'"}
        ]
        response = await call_ai(config, messages)
        return {
            "success": True, 
            "message": "连接成功",
            "response": response
        }
    except httpx.TimeoutException:
        return {
            "success": False, 
            "message": "请求超时，请检查网络连接或API地址是否正确"
        }
    except httpx.ConnectError as e:
        return {
            "success": False, 
            "message": f"连接失败: {str(e)}"
        }
    except Exception as e:
        error_msg = str(e) if str(e) else f"未知错误: {type(e).__name__}"
        print(f"AI测试错误: {error_msg}\n{traceback.format_exc()}")
        return {
            "success": False, 
            "message": error_msg
        }

def get_table_context(db: Session) -> str:
    """获取数据表上下文"""
    tables = db.query(CMDBTable).all()
    context = "当前CMDB系统中的数据表结构：\n"
    for table in tables:
        context += f"\n表名: {table.name} (ID: {table.id})\n"
        fields = db.query(CMDBField).filter(CMDBField.table_id == table.id).all()
        for field in fields:
            context += f"  - {field.name} ({field.field_type})"
            if field.field_type == "select" and field.options:
                context += f" 选项: {', '.join(field.options)}"
            context += "\n"
    return context

class ChatRequest(BaseModel):
    message: str
    context: Optional[Dict[str, Any]] = None

@router.post("/chat")
async def chat(
    chat_request: ChatRequest,
    request: Request = None,
    db: Session = Depends(get_db)
):
    message = chat_request.message
    context = chat_request.context
    """AI对话接口"""
    # 获取AI配置
    config_row = db.query(SystemConfig).filter(SystemConfig.key == "ai_config").first()
    if not config_row:
        raise HTTPException(status_code=400, detail="AI未配置")
    
    config = AIConfig(**json.loads(config_row.value))
    if not config.enabled or not config.api_key:
        raise HTTPException(status_code=400, detail="AI功能未启用")
    
    # 获取数据上下文
    table_context = get_table_context(db)
    
    # 构建系统提示
    system_prompt = f"""你是一个CMDB系统的AI助手。用户会问你关于数据管理的问题。

{table_context}

你可以帮助用户：
1. 查询和分析数据
2. 创建、更新、删除记录
3. 统计数据信息
4. 解释数据结构

当用户要求执行操作时，请用JSON格式返回操作指令，格式如下：
{{"action": "create/update/delete/query", "table": "表名", "data": {{...}}}}

对于普通问题，请直接回答。"""

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": message}
    ]
    
    try:
        response = await call_ai(config, messages)
        
        # 检查是否包含操作指令
        if "{" in response and "action" in response:
            try:
                # 尝试解析JSON操作
                start = response.index("{")
                end = response.rindex("}") + 1
                action_json = json.loads(response[start:end])
                
                # 执行操作
                result = execute_action(action_json, db)
                
                return {"response": f"{response}\n\n执行结果: {result}"}
            except:
                pass
        
        return {"response": response}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def execute_action(action: dict, db: Session) -> str:
    """执行AI返回的操作"""
    action_type = action.get("action")
    table_name = action.get("table")
    data = action.get("data", {})
    
    if not action_type or not table_name:
        return "操作指令格式错误"
    
    # 查找表
    table = db.query(CMDBTable).filter(CMDBTable.name == table_name).first()
    if not table:
        return f"表 '{table_name}' 不存在"
    
    if action_type == "create":
        # 获取字段映射
        fields = db.query(CMDBField).filter(CMDBField.table_id == table.id).all()
        field_map = {f.name: f.id for f in fields}
        
        # 转换数据
        record_data = {}
        for key, value in data.items():
            if key in field_map:
                record_data[str(field_map[key])] = value
        
        record = CMDBRecord(table_id=table.id, data=record_data)
        db.add(record)
        db.commit()
        return f"已在 '{table_name}' 表创建新记录"
    
    elif action_type == "query":
        records = db.query(CMDBRecord).filter(CMDBRecord.table_id == table.id).limit(10).all()
        return f"'{table_name}' 表共有 {len(records)} 条记录"
    
    return "操作完成"

@router.post("/analyze")
async def analyze(
    data: Dict[str, Any],
    request: Request = None,
    db: Session = Depends(get_db)
):
    """分析数据"""
    config_row = db.query(SystemConfig).filter(SystemConfig.key == "ai_config").first()
    if not config_row:
        raise HTTPException(status_code=400, detail="AI未配置")
    
    config = AIConfig(**json.loads(config_row.value))
    if not config.enabled or not config.api_key:
        raise HTTPException(status_code=400, detail="AI功能未启用")
    
    messages = [
        {"role": "system", "content": "你是一个数据分析专家，请分析提供的数据并给出见解。"},
        {"role": "user", "content": f"请分析以下数据：\n{json.dumps(data, ensure_ascii=False, indent=2)}"}
    ]
    
    try:
        response = await call_ai(config, messages)
        return {"analysis": response}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
