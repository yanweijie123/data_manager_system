# CMDB 后端服务
FROM python:3.11-slim

LABEL maintainer="CMDB Team"
LABEL description="CMDB Backend API Service"

# 设置工作目录
WORKDIR /app

# 设置环境变量
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHON_PORT=8000

# 🔥 关键修复：替换成阿里云 Debian 源，解决 apt 下载极慢/卡住
RUN sed -i "s@deb.debian.org@mirrors.aliyun.com@g" /etc/apt/sources.list.d/debian.sources && \
    sed -i "s@security.debian.org@mirrors.aliyun.com@g" /etc/apt/sources.list.d/debian.sources

# 安装系统依赖（逻辑完全不变，只是源变快了）
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    sqlite3 \
    && rm -rf /var/lib/apt/lists/*

# 复制依赖文件
COPY requirements.txt .

# 🔥 关键修复：阿里云 PyPI 镜像，安装依赖速度提升 10~20 倍
RUN pip install --no-cache-dir -r requirements.txt -i https://mirrors.aliyun.com/pypi/simple/

# 复制应用代码
COPY . .

# 创建数据目录
RUN mkdir -p /app/data

# 创建非 root 用户
RUN useradd -m -u 1000 cmdb && chown -R cmdb:cmdb /app
USER cmdb

# 暴露端口
EXPOSE 8000

# 健康检查
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/')" || exit 1

# 启动命令
CMD ["python", "main.py"]