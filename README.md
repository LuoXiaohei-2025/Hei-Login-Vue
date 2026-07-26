# Hei Login - 统一账号通行证平台

> 基于 Node.js (Express) + Vue 3 的统一账号通行证平台，支持标准 OAuth2.0 协议，提供安全的用户认证、授权与应用管理能力。一次接入，多平台通行。

**当前版本：v1.1A2**

> v1.1A2 修复了开发者注册流程损坏、开发者权限扁平化 2 项已知问题；v1.1A 发布后进行了全面安全审计，修复了黑名单中间件失效、存储型 XSS、OAuth2 introspect 未鉴权等 9 项漏洞。

## 技术栈

- **API 后端**：Node.js + Express + MySQL + JWT
- **网页前端**：Vue 3 + Vite + Vue Router + Pinia
- **协议**：OAuth 2.0 (RFC 6749/7636/7009/7662)

## 项目结构

```
hei-login/
├── server/              # Node.js API 后端
│   ├── src/
│   │   ├── config/      # 配置
│   │   ├── routes/      # 路由
│   │   ├── controllers/ # 控制器
│   │   ├── services/    # 业务逻辑
│   │   ├── middleware/  # 中间件
│   │   ├── utils/       # 工具
│   │   └── app.js       # 入口
│   ├── sql/schema.sql   # 数据库结构
│   ├── .env.example
│   └── package.json
├── web/                 # Vue 3 前端
│   ├── src/
│   │   ├── api/         # API 调用
│   │   ├── components/  # 组件
│   │   ├── views/       # 页面
│   │   ├── router/      # 路由
│   │   ├── stores/      # Pinia
│   │   └── App.vue
│   ├── index.html
│   └── package.json
├── CHANGELOG.md         # 更新日志
├── LICENSE              # AGPLv3 许可证
└── README.md
```

## 核心功能

- 邮箱注册/登录、JWT 双 Token
- OAuth 2.0 授权码模式、客户端凭证、PKCE
- 应用管理（CRUD）
- 开发者注册审核
- IP/账户黑名单
- 用户文档（Markdown）
- 管理后台

## 环境要求

- Node.js >= 18
- MySQL >= 5.7 / MariaDB >= 10.3
- npm >= 9

## 部署与安装

### 1. 后端 (server)

```bash
cd server
npm install                 # 安装依赖
cp .env.example .env        # （可选）手动配置；若不配置，使用安装向导自动生成
node src/app.js             # 启动服务，默认监听 0.0.0.0:3000
```

#### 安装向导（推荐）

首次启动时系统处于未安装状态。调用以下接口完成一次性安装（创建数据库、表、管理员与开发者账号，并自动生成 `.env` 与 `.install.lock`）：

```bash
curl -X POST http://localhost:3000/api/install \
  -H 'Content-Type: application/json' \
  -d '{
    "db_host":"127.0.0.1","db_port":"3306",
    "db_name":"hei_login_db","db_user":"root","db_pass":"","db_prefix":"p_",
    "smtp_host":"smtp.example.com","smtp_port":"587",
    "smtp_user":"noreply@example.com","smtp_pass":"secret","smtp_secure":"tls",
    "admin_user":"admin","admin_email":"admin@example.com","admin_pass":"Admin123456"
  }'
```

安装成功后**必须重启** Node 服务以加载业务路由。如需重新安装，删除 `server/.env` 与 `server/.install.lock` 即可。

### 2. 前端 (web)

```bash
cd web
npm install                 # 安装依赖

# 开发模式（自动代理 /api → http://localhost:3000）
npm run dev                  # http://localhost:5173

# 生产构建
npm run build                # 产物输出到 web/dist/
```

### 3. 生产部署建议

- 前端构建产物 `web/dist/` 可由 Nginx 托管，`/api` 反向代理到 Node 服务
- 后端建议用 PM2 守护：`pm2 start src/app.js --name hei-login`
- 数据库账号建议独立创建，避免使用 root

## 接口规范

- 统一响应格式：`{ "code": 0, "message": "ok", "data": {...} }`
- `code = 0` 表示成功；非 0 表示业务错误（如 `40110` 账号或密码错误、`42200` 参数验证失败、`40100` 未授权、`40400` 接口不存在）
- 鉴权：在请求头携带 `Authorization: Bearer <access_token>`

## 默认账号（安装向导创建）

| 角色 | 账号 | 密码 |
|------|------|------|
| 管理员 / 用户 | admin | 安装时设置（如 Admin123456） |
| 开发者 | 安装时填写的邮箱（如 admin@example.com） | 同管理员密码 |

## 测试验证

```bash
# 健康检查
curl http://localhost:3000/api/v1/health

# 登录
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"account":"admin","password":"Admin123456"}'
```

v1.1A 已通过完整集成测试：API 接口 42/42、OAuth2.0 协议 8/8、网页端 36/36 全部通过；v1.1A2 Bug 修复验证 18/18 通过。详见 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

本项目采用 **GNU Affero General Public License v3.0 (AGPL-3.0)** 开源许可证。

- **自由使用**：可任意使用、修改、分发
- **源码公开**：分发软件时必须公开源代码
- **网络服务开源**：通过网络提供服务（如 SaaS）时，也必须向用户提供完整源代码
- **衍生作品**：基于本项目的衍生作品必须同样以 AGPLv3 协议开源

> 完整协议文本见 [LICENSE](LICENSE)。
