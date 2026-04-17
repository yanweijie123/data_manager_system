# CMDB 前端服务 - 多阶段构建
# 阶段1: 依赖安装（包含开发依赖）
FROM node:20-alpine AS deps
WORKDIR /app

# 🔥 修复：不用 corepack，直接 npm 安装 pnpm，解决网络访问失败
RUN npm install -g pnpm --registry=https://registry.npmmirror.com

RUN echo "shamefully-hoist=true" > .npmrc
COPY package.json pnpm-lock.yaml ./
COPY .pnpmfile.cjs* ./
RUN pnpm install
# 强制安装 typescript 保证根目录存在
RUN pnpm add -D typescript

# 阶段2: 构建
FROM node:20-alpine AS builder
WORKDIR /app
RUN apk add --no-cache bash
# 同样用 npm 安装 pnpm
RUN npm install -g pnpm --registry=https://registry.npmmirror.com
RUN echo "shamefully-hoist=true" > .npmrc

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production

# 直接用 next build 不踩 build.sh 的坑
RUN pnpm next build

# 阶段3: 生产运行
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=5000
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh && chown -R nextjs:nodejs /app
USER nextjs
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:5000/ || exit 1
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "server.js"]