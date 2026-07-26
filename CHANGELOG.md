# 更新日志（CHANGELOG）

本项目版本号遵循 `主版本.次版本.修订号[A|B|RC]` 格式，字母后缀表示预发布版本（A=Alpha、B=Beta、RC=Release Candidate）。

---

## [1.1A2] - 2026-07-25

### 修复（Fixed）

修复 v1.1A 安全补丁中遗留的 2 项已知问题（详见 [安全补丁] 章节"已知设计问题"）。

#### 1. 开发者注册流程损坏（功能 Bug，已修复）

- **位置**：`server/src/services/developerService.js` 的 `register`
- **问题**：原实现接收 `email_code` 参数却未使用，转而调用 `isEmailVerified(email, 'developer_register')` 检查"是否存在已使用的验证码记录"。但全项目无任何接口将 `purpose=developer_register` 的验证码置为 `used=1`，导致开发者注册永远返回 `40030 验证码已过期或不存在`。
- **修复**：
  - 改为调用 `verifyCode(email, email_code, 'developer_register')`，真正校验用户提交的验证码并标记 `used=1`，防止重放。
  - 将 `email_code` 非空校验前移至所有数据库查询之前（输入校验 fail-fast）。
  - 已被拒绝（status=2）的开发者重新申请时，同样需要校验新的验证码。
- **验证**：缺码 → 42200；错码 → 40032；正确码 → 注册成功且验证码标记 used=1；同码重放 → 拒绝。

#### 2. 开发者权限扁平化（设计缺陷，已修复）

- **位置**：`server/src/controllers/adminController.js`、`server/src/services/developerService.js`、`server/sql/schema.sql`、`server/src/controllers/installController.js`
- **问题**：`requireApproved()` 仅校验 `status=1`，所有已审核开发者拥有全部后台权限（审核开发者、黑名单、网站设置、文档管理），无角色区分。
- **修复**：引入三级角色 RBAC：
  - `developer`（0）：普通开发者，仅可访问自身应用/资料，不可进入后台
  - `admin`（1）：黑名单管理、设置查看、文档管理
  - `super_admin`（2）：开发者审核、角色分配、网站设置修改
- **实现要点**：
  - `p_developers` 表新增 `role VARCHAR(20) NOT NULL DEFAULT 'developer'` 字段及 `idx_role` 索引
  - `requireApproved(req, requiredRole)` 按角色层级比较，低于所需角色返回 `40300 FORBIDDEN`
  - 各后台接口按敏感度指定所需角色（开发者审核/角色分配/设置修改 = super_admin；黑名单/文档/设置查看 = admin）
  - 新增 `POST /api/v1/admin/developers/:id/role` 接口供 super_admin 分配角色，禁止修改自身角色（防自降后无人可管理）
  - `developerService.login` / `getById` / `listAll` 返回 `role` 字段
  - 安装向导创建的首位开发者设为 `super_admin`（bootstrap），避免新装系统无人可进后台
- **数据迁移**：现有安装执行 `node server/migrate-role.mjs`，将已审核开发者批量升级为 `super_admin`
- **验证**：18/18 通过（developer/admin/super_admin 各角色对各接口的访问控制、角色分配、自身保护、非法角色拒绝、login 返回 role）

### 变更（Changed）

- 版本号 `1.1A` → `1.1A2`（`server/package.json`、`web/package.json`、安装锁记录）

### 升级指南（从 v1.1A 升级到 v1.1A2）

1. 拉取新版代码
2. 执行数据库迁移（为现有 `p_developers` 表添加 `role` 字段）：
   ```bash
   cd server
   node migrate-role.mjs
   ```
3. 重启后端服务
4. （可选）使用 super_admin 账号登录后台，按需将其他开发者降级为 `admin` 或 `developer`

---

## [安全补丁] - 2026-07-25（基于 v1.1A）

### 安全（Security）

对 v1.1A 进行了全面安全审计，修复以下 9 项漏洞：

#### 1. 黑名单中间件完全失效（高危，已修复）

- **位置**：`server/src/middleware/blacklist.js`
- **问题**：`fail.forbidden()` 同步抛出的 `ApiError` 被中间件自身的 `try/catch` 静默吞掉，导致 IP 黑名单与账户黑名单**形同虚设**，被封禁的 IP/账号仍可正常访问所有接口。
- **修复**：catch 块区分错误类型，`ApiError` 重新抛出由 Express 错误处理器统一处理；其他异常（如 DB 表未创建）才放行并记录告警。同时补全 `getBanReason` 缺失的 `await`。
- **验证**：封禁 127.0.0.1 后访问 `/auth/me` 正确返回 HTTP 403（修复前返回 200）。

#### 2. 存储型 XSS（中危，已修复）

- **位置**：`web/src/utils/index.js` 的 `renderMarkdown`
- **问题**：Markdown 链接 `[text](url)` 的 `href` 未做协议白名单，`[x](javascript:alert(1))` 可在帮助文档页触发 XSS；未转义引号导致属性 breakout。
- **修复**：转义 HTML 时增加 `"`；链接 URL 增加协议白名单（仅允许 `http(s):`/`mailto:`/`tel:`/相对路径），不安全链接移除 `href` 仅保留文本。
- **验证**：`javascript:` 链接被移除 href，`https:` 链接正常保留。

#### 3. OAuth2 introspect 未鉴权（中危，已修复）

- **位置**：`server/src/controllers/oauthController.js`、`server/src/services/oauth2Service.js`
- **问题**：introspect 端点未要求客户端认证，任何人持任意 token 即可查询，泄露 `user_id`、`app_id`、`app_key`、`app_name`。违反 RFC 7662 §2.1。
- **修复**：新增 `verifyClient()` 函数，introspect 强制要求 `client_id` + `client_secret`；响应只返回 `active/scope/client_id/username`，不再泄露敏感字段。
- **验证**：无凭证或错误凭证返回 401；正确凭证返回精简信息。

#### 4. OAuth2 revoke 不校验 client_secret（低危，已修复）

- **位置**：`server/src/services/oauth2Service.js` 的 `revokeToken`
- **问题**：仅凭公开的 `app_key` 即可撤销他人 token，造成 DoS。
- **修复**：`revokeToken` 增加 `appSecret` 参数，使用 bcrypt 校验客户端凭证；应用不存在时按 RFC 7009 返回 200 不泄露存在性。

#### 5. 应用创建批量赋值 is_trusted（中危，已修复）

- **位置**：`server/src/services/appService.js` 的 `create`
- **问题**：用户创建应用时可在请求体传入 `is_trusted:1` 自设为受信任应用（schema 注释明确"受信任应用跳过授权确认"）。
- **修复**：INSERT 语句中 `is_trusted` 硬编码为 `0`，请求体字段被忽略。

#### 6. 登录无 IP 速率限制（中危，已修复）

- **位置**：新增 `server/src/middleware/rateLimit.js`，应用于 `server/src/routes/auth.js`
- **问题**：仅账号维度有 5 次失败锁定保护，无 IP 维度限制，可进行密码喷洒攻击。
- **修复**：新增内存级 IP 速率限制中间件（滑动窗口，含定期清理与 `Retry-After` 头）；登录 15 次/60s、注册/send-code/找回密码 10 次/60s。
- **验证**：第 16 次请求返回 HTTP 429（code 42901）。

#### 7. send-code 无 IP 速率限制（低危，已修复）

- 同上，send-code 接口添加 10 次/60s 的 IP 限制，防止邮件轰炸。

#### 8. OAuth2 userinfo 返回未转义用户输入（低危，已修复）

- **位置**：`server/src/controllers/oauthController.js` 的 `userinfo`
- **问题**：`nickname`/`avatar` 原样返回用户输入，第三方接入方若直接渲染会造成存储型 XSS。
- **修复**：输出前对 `nickname`/`avatar` 做 HTML 转义（`& < > " '`）。

#### 9. 授权码一次性使用存在 TOCTOU 竞态（低危，已修复）

- **位置**：`server/src/services/oauth2Service.js` 的 `tokenByAuthCode`
- **问题**：SELECT 检查 `used=0` 与 UPDATE 置 `used=1` 非原子，并发请求可重复兑换。
- **修复**：改为原子更新 `UPDATE ... WHERE id=? AND used=0`，检查 affectedRows；为 0 时抛错（RFC 6749 §4.1.2 要求拒绝重放）。

### 变更（Changed）

#### API 文档与文档管理改进

- **DocsView.vue 新增"文档管理"章节**：完整文档化 `/admin/documents` 的 CRUD 接口、字段说明表（含类型/必填/约束/默认值）、创建示例、slug 冲突行为说明。
- **DocsView.vue 修复 base 硬编码**：`http://localhost:3000/api/v1` 改为动态计算（生产环境用 `window.location.origin`，开发环境走 Vite 同源代理），避免生产环境文档示例指向 localhost。
- **文档字段校验加严**（`documentService.js`）：
  - `title`/`slug` 长度上限 255，`category` 上限 100
  - `status` 枚举校验（仅 0/1），`sort_order` 非负整数校验
  - **创建文档默认 `status=0`（草稿）**，避免误发布半成品
- **slug 冲突改为抛 422**：不再静默追加 `-2`/`-3` 改名，返回明确的 `errors.slug = "URL标识已存在，请更换"`，符合 REST 习惯。

### 审计结论（未发现漏洞的类型）

| 漏洞类型 | 结论 |
| --- | --- |
| SQL 注入 | 未发现（全部参数化查询，`multipleStatements: false`） |
| 路径穿越 | 未发现（无文件接口，slug 正则拒绝 `/` `.`） |
| CSRF | 未发现（Bearer Token 鉴权，不依赖 Cookie） |
| JWT 认证绕过（alg:none） | 未发现（不读取 token header 的 alg） |
| 应用管理 IDOR | 未发现（属主校验 `WHERE id=? AND user_id=?`） |
| OAuth2 未授权授权 | 未发现（authorize 强制用户登录，redirect_uri 严格匹配） |
| 信息泄露（堆栈/SQL） | 未发现（生产模式隐藏错误细节） |

### 已知设计问题（未在本次修复，记录待后续版本）

- **开发者权限扁平化**：任何已审核开发者即拥有全部后台权限（审核开发者、黑名单、设置、文档）。建议后续引入 `role` 字段区分 `super_admin`/`admin`/`developer`。因涉及 schema 变更与数据迁移，未在本安全补丁中处理。
- **开发者注册流程损坏**：`developerService.register` 调用 `isEmailVerified(email, 'developer_register')` 检查验证码记录，但全项目无 API 将该 purpose 的验证码置为 used=1，导致开发者注册永远返回 40030。属功能 Bug（间接阻止了越权路径），需后续修复。

### 测试（Tested）

- 漏洞修复回归测试：**7/7 通过**
- 功能回归测试（认证/应用/OAuth2/开发者/文档/Token/前端）：**全部通过**，安全修复未破坏正常业务流程

---

## [1.1A] - 2026-07-25

### 重构（Refactored）

本次版本将整个项目从 PHP 单体架构重构为前后端分离的现代技术栈。

#### 1. 后端：PHP → Node.js (Express)

**变更内容**：废弃原生 PHP 实现，全面迁移至 Node.js + Express 框架。

| 维度 | 旧方案（PHP） | 新方案（Node.js） |
| --- | --- | --- |
| 运行时 | PHP ≥ 8.1 | Node.js ≥ 18 |
| Web 框架 | 自实现路由（零依赖） | Express 4.x |
| 数据库驱动 | PDO MySQL | mysql2（连接池 + Promise） |
| 密码哈希 | `password_hash` | bcrypt |
| Token | 自实现 JWT | jsonwebtoken |
| 邮件发送 | 原生 SMTP（fsockopen） | nodemailer |
| HTTP 安全 | 自实现 CORS/CSRF | helmet + cors 中间件 |
| 配置加载 | `.env` 手动解析 | dotenv |
| 包管理 | composer | npm |

**架构改进**：
- 采用 Controller → Service → DB 三层分层
- 统一响应格式 `{ code, message, data }`
- 统一错误处理中间件，业务错误码体系化（`42200` 参数验证、`40100` 未授权、`40110` 凭证错误、`40400` 路由不存在等）
- 数据库表名通过 `table()` 工具函数统一前缀处理

#### 2. 前端：PHP 模板 → Vue 3 SPA

**变更内容**：废弃 PHP 原生模板渲染，重构为 Vue 3 单页应用（SPA）。

| 维度 | 旧方案（PHP 模板） | 新方案（Vue 3） |
| --- | --- | --- |
| 渲染方式 | 服务端渲染（PHP 模板） | 客户端渲染（SPA） |
| 构建工具 | 无（直接部署） | Vite 5 |
| 路由 | 服务端路由 | Vue Router 4（history 模式） |
| 状态管理 | Session | Pinia |
| HTTP 请求 | 表单提交 / fetch | Axios（拦截器统一处理 Token 与错误） |
| 组件化 | PHP include 片段 | Vue 单文件组件（SFC） |
| 开发体验 | 无热更新 | Vite HMR 热更新 |

**前端路由**：
- 用户端：首页、登录、注册、找回密码、控制台、应用管理、个人资料
- 开发者端：开发者登录、注册、API 文档
- 管理后台：开发者审核、黑名单管理、网站设置、文档管理
- 帮助系统：文档列表、文档详情
- 路由守卫：`requiresAuth` / `requiresDeveloper` / `guest` 三级访问控制

#### 3. 安装向导重构

**变更内容**：从 PHP 5 步网页安装向导改为单接口 `POST /api/install` 一次性安装。

- 自动创建数据库并执行 schema.sql（14 张表）
- 自动创建管理员用户 + 已审核开发者账号
- 自动生成 JWT 密钥（32 字节随机 hex）
- 自动写入 `.env` 配置文件与 `.install.lock` 安装锁
- schema.sql 解析器修复：移除注释行与 `CREATE DATABASE`/`USE` 语句，支持表前缀替换

### 变更（Changed）

#### 1. 许可证调整

**变更内容**：删除"商用禁止附加条款"（`COMMERCIAL_USE.md`），仅保留 AGPLv3 主许可证。

- 删除 `COMMERCIAL_USE.md` 文件
- 项目现在完全遵循 AGPLv3 开源许可证，不再附带商用限制
- 主许可证 `LICENSE`（AGPLv3 全文）保留并迁移至新项目根目录

#### 2. 版本号更新

- 后端 `server/package.json`：`1.0.0` → `1.1A`
- 前端 `web/package.json`：`1.0A` → `1.1A`
- 健康检查接口 `/api/v1/health` 返回 `version: "1.1A"`
- 安装锁 `.install.lock` 记录 `version: "1.1A"`

### 测试（Tested）

重构后通过完整集成测试，覆盖 API 接口、OAuth2.0 协议、网页端三大部分：

#### API 接口测试（42/42 通过）

| 分类 | 测试项 | 结果 |
| --- | --- | --- |
| 健康检查 | `GET /api/v1/health` 返回版本与状态 | ✅ |
| 用户认证 | 登录（用户名/邮箱）、错误密码、不存在账号、缺字段 | ✅ |
| 用户认证 | 获取当前用户、无 Token、错误 Token | ✅ |
| 用户资料 | 更新昵称、修改密码（正确/错误旧密码） | ✅ |
| 应用管理 | 列表、创建、详情、更新、重置密钥、删除、未授权访问 | ✅ |
| 开发者 | 登录、错误密码、获取信息、应用列表 | ✅ |
| 管理后台 | 开发者列表、黑名单、设置、文档、未授权访问 | ✅ |
| 后台操作 | 创建文档、更新文档、更新网站设置 | ✅ |
| Token 机制 | 刷新 Token、登出 | ✅ |
| 黑名单 | 状态查询 | ✅ |
| 路由兜底 | 不存在路由返回 404 | ✅ |

#### OAuth2.0 协议测试（8/8 通过）

| 测试项 | 结果 |
| --- | --- |
| 授权端点获取授权码（`GET /oauth/authorize`） | ✅ |
| 授权码换取 Token（`POST /oauth/token` grant_type=authorization_code） | ✅ |
| 获取用户信息（`GET /oauth/userinfo`） | ✅ |
| Token 内省（`POST /oauth/introspect`） | ✅ |
| 刷新 Token（`POST /oauth/token` grant_type=refresh_token） | ✅ |
| 撤销 Token（`POST /oauth/revoke`） | ✅ |
| 撤销后 Token 立即失效 | ✅ |
| 参数验证（缺 client_id 返回 42200） | ✅ |

#### 网页端测试（36/36 通过）

| 分类 | 测试项 | 结果 |
| --- | --- | --- |
| 页面加载 | 首页 HTML、Vite 客户端、main.js、favicon | ✅ |
| 静态资源 | main.js、favicon.svg 加载 200 | ✅ |
| 组件编译 | App.vue、router、user store、LoginView、DashboardView、request.js | ✅ |
| API 代理 | `/api/v1/health`、`/api/install/status` 代理到后端 | ✅ |
| 登录流程 | 代理登录、获取用户信息、应用列表 | ✅ |
| SPA 路由 | 14 条路由 history 模式 fallback 全部正常 | ✅ |
| 构建产物 | dist/index.html、assets 目录、构建 JS 引用 | ✅ |

### 升级指南

#### 从 v1.0A（PHP 版）升级到 v1.1A（Node.js 版）

由于本次为整体技术栈重构，无法原地升级，需重新部署：

1. **备份数据**：导出旧版 MySQL 数据库（`mysqldump`）
2. **部署新版后端**：
   ```bash
   cd server
   npm install
   node src/app.js
   ```
3. **执行安装向导**：
   ```bash
   curl -X POST http://localhost:3000/api/install \
     -H 'Content-Type: application/json' \
     -d '{"db_host":"127.0.0.1","db_port":"3306","db_name":"hei_login_db","db_user":"root","db_pass":"","db_prefix":"p_","smtp_host":"...","smtp_port":"587","smtp_user":"...","smtp_pass":"...","smtp_secure":"tls","admin_user":"admin","admin_email":"...","admin_pass":"..."}'
   ```
4. **重启后端服务**以加载业务路由
5. **部署新版前端**：
   ```bash
   cd web
   npm install
   npm run build
   ```
6. **配置 Nginx**：托管 `web/dist/`，`/api` 反向代理到 Node 服务
7. **数据迁移**（可选）：旧版数据库表结构与新版兼容（表前缀 `p_` 不变），可直接复用旧数据库

#### 兼容性

- ✅ 数据库表结构与旧版兼容（表名、字段名保持一致）
- ✅ API 路径与旧版兼容（`/api/v1/auth/*`、`/api/v1/oauth/*`、`/api/v1/apps/*`）
- ✅ OAuth2.0 协议完全兼容（授权码模式、客户端凭证、PKCE、刷新、撤销、内省）
- ⚠️ 前端从服务端渲染改为 SPA，旧版 PHP 模板 URL 路径保持一致但渲染方式不同
- ⚠️ SMTP 配置字段名保持一致（`SMTP_SECURE` 支持 `tls`/`ssl`/`none`）

---

## [1.0A] - 2026-07-25

### 初始版本（PHP 实现）

基于原生 PHP 的零依赖通行证平台，详见旧版 `passport_php_legacy/CHANGELOG.md`。

#### 核心功能

- 用户认证系统：邮箱注册/登录、JWT 双 Token、密码找回
- OAuth2.0 协议：授权码模式、客户端凭证、PKCE
- 应用管理、开发者生态、安全机制、系统设置、文档系统
- 一键安装向导

#### 技术栈

- PHP ≥ 8.1（零第三方依赖）
- MySQL / MariaDB
- 原生 SMTP、原生 JWT、原生路由

#### 开源许可证

- GNU Affero General Public License v3.0 (AGPL-3.0)
