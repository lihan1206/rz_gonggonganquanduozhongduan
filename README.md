# 公共安全多终端报警云协同系统

## 🛠 技术栈
- Frontend: React 19 + TypeScript + Vite + Ant Design + React Query
- Backend: FastAPI + SQLAlchemy
- Database: PostgreSQL 15

## 🚀 启动指南 (How to Run)
1. 确保 Docker Desktop 已启动。
2. 在根目录执行：`docker compose up --build`
3. 等待容器启动完成后访问前端页面与接口文档。

## 🔗 服务地址 (Services)
- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend Swagger: [http://localhost:8000/docs](http://localhost:8000/docs)
- Database: `localhost:5432`（user: `public_safety` / pass: `public_safety`）

## 🧪 测试账号
- 管理员：`13800000000 / 123456`
- 普通用户：`13900000000 / 123456`

---

## 🐳 Docker 镜像源配置 (Docker Registry Configuration)

### 推荐配置（基于实际项目验证）

#### 1. Docker 镜像源
使用官方 Docker Hub 镜像：

```yaml
services:
  db:
    image: postgres:15-alpine

  backend:
    build: ./backend

  frontend:
    build: ./frontend
```

#### 2. npm 依赖源
前端 Dockerfile 已配置淘宝镜像：

```dockerfile
RUN npm config set registry https://registry.npmmirror.com && npm ci
```

#### 3. Python 依赖源
后端使用官方 `python:3.11-slim` 基础镜像，并在镜像内安装依赖：

```dockerfile
RUN pip install --no-cache-dir -r requirements.txt
```

#### 4. 前端构建加速规范 (Fast Build with npm ci)

项目已采用 `package-lock.json` + `npm ci` 方案，保证容器构建速度与依赖一致性。若更新前端依赖，请同步更新锁文件后再提交。
