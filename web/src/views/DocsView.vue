<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue';

const sections = [
  { id: 'intro', title: '简介' },
  { id: 'quickstart', title: '快速开始' },
  { id: 'auth', title: '用户认证' },
  { id: 'auth-register', title: '· 用户注册' },
  { id: 'auth-login', title: '· 用户登录' },
  { id: 'auth-me', title: '· 获取用户信息' },
  { id: 'auth-profile', title: '· 更新资料 / 密码' },
  { id: 'auth-reset', title: '· 找回密码' },
  { id: 'oauth', title: 'OAuth 2.0' },
  { id: 'oauth-authorize', title: '· 授权端点' },
  { id: 'oauth-token', title: '· 获取 Token' },
  { id: 'oauth-userinfo', title: '· 用户信息端点' },
  { id: 'oauth-introspect', title: '· Token 内省' },
  { id: 'oauth-revoke', title: '· 撤销 Token' },
  { id: 'apps', title: '应用管理' },
  { id: 'blacklist', title: '黑名单查询' },
  { id: 'developer', title: '开发者接口' },
  { id: 'documents', title: '文档管理' },
  { id: 'errors', title: '错误码' },
];

const activeId = ref('intro');
const scrollContainer = ref(null);

function handleScroll() {
  // 找到当前可视区域内最靠上的 section
  const offset = 100;
  let current = sections[0].id;
  for (const s of sections) {
    const el = document.getElementById(s.id);
    if (el && el.getBoundingClientRect().top - offset <= 0) {
      current = s.id;
    }
  }
  activeId.value = current;
}

function scrollTo(id) {
  const el = document.getElementById(id);
  if (el) {
    const top = el.getBoundingClientRect().top + window.scrollY - 80;
    window.scrollTo({ top, behavior: 'smooth' });
    activeId.value = id;
  }
}

onMounted(() => {
  window.addEventListener('scroll', handleScroll, { passive: true });
});
onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll);
});

// 动态计算 API 基址：开发环境走 Vite 代理（同源 /api），生产环境用部署域名
const base = (import.meta.env.PROD ? `${window.location.origin}/api/v1` : '/api/v1');
</script>

<template>
  <div class="container page-wrap docs-wrap">
    <aside class="docs-sidebar">
      <div class="docs-sidebar-inner">
        <div class="docs-sidebar-title">API 文档</div>
        <nav>
          <a
            v-for="s in sections"
            :key="s.id"
            :class="['docs-nav-link', { active: activeId === s.id, sub: s.title.startsWith('·') }]"
            @click="scrollTo(s.id)"
          >{{ s.title.replace(/^·\s*/, '') }}</a>
        </nav>
      </div>
    </aside>

    <div class="docs-content">
      <h1 class="docs-h1">Hei Login API 文档</h1>
      <p class="text-muted mb-24">Hei Login 统一账号通行证平台 · v1.0A</p>

      <section id="intro" class="docs-section">
        <h2>简介</h2>
        <p>Hei Login 提供基于标准 OAuth 2.0 协议的统一身份认证与授权服务。所有接口均采用 RESTful 风格，统一返回 <code>{ code, message, data }</code> 结构，其中 <code>code = 0</code> 表示成功，非 0 为业务错误码。</p>
        <div class="code-block"><pre>HTTP 方法：GET / POST / PUT / DELETE
Content-Type：application/json
认证方式：Bearer Token（Authorization: Bearer &lt;access_token&gt;）
基础地址：{{ base }}</pre></div>
        <div class="alert alert-info mt-16">
          所有接口响应统一为：<code>{ "code": 0, "message": "ok", "data": ... }</code>。
          参数校验失败时 <code>data</code> 为 null，<code>errors</code> 字段携带字段级错误信息。
        </div>
      </section>

      <section id="quickstart" class="docs-section">
        <h2>快速开始</h2>
        <ol class="docs-list">
          <li>注册 Hei Login 用户账号（<code>POST /auth/register</code>）。</li>
          <li>登录获取 <code>access_token</code>（<code>POST /auth/login</code>）。</li>
          <li>创建 OAuth 应用，获得 <code>app_key</code> 与 <code>app_secret</code>（<code>POST /apps</code>）。</li>
          <li>引导用户访问授权端点（<code>GET /oauth/authorize</code>）获取授权码。</li>
          <li>用授权码换取 Access Token（<code>POST /oauth/token</code>）。</li>
          <li>使用 Access Token 调用用户信息端点（<code>GET /oauth/userinfo</code>）。</li>
        </ol>
      </section>

      <section id="auth" class="docs-section">
        <h2>用户认证</h2>
        <p>用户认证接口前缀为 <code>/auth</code>，包含注册、登录、Token 刷新、资料与密码管理、找回密码等。</p>
      </section>

      <section id="auth-register" class="docs-section">
        <h3>用户注册</h3>
        <div class="api-head"><span class="method post">POST</span><code>/auth/register</code></div>
        <p>通过邮箱验证码注册新用户。</p>
        <h4>请求参数</h4>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>参数</th><th>类型</th><th>必填</th><th>说明</th></tr></thead>
            <tbody>
              <tr><td>username</td><td>string</td><td>是</td><td>3-50位字母、数字、下划线</td></tr>
              <tr><td>email</td><td>string</td><td>是</td><td>有效邮箱</td></tr>
              <tr><td>password</td><td>string</td><td>是</td><td>至少8位，含大小写字母和数字</td></tr>
              <tr><td>email_code</td><td>string</td><td>是</td><td>邮箱验证码（先调用 send-code）</td></tr>
              <tr><td>nickname</td><td>string</td><td>否</td><td>昵称，默认使用 username</td></tr>
            </tbody>
          </table>
        </div>
        <h4>请求示例</h4>
        <div class="code-block"><pre>curl -X POST {{ base }}/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "alice",
    "email": "alice@example.com",
    "password": "Alice1234",
    "email_code": "123456"
  }'</pre></div>
        <h4>响应示例</h4>
        <div class="code-block"><pre>{
  "code": 0,
  "message": "注册成功",
  "data": {
    "user": {
      "id": 1,
      "username": "alice",
      "email": "alice@example.com",
      "nickname": "alice",
      "avatar": null,
      "status": 1,
      "created_at": "2026-07-25 12:00:00"
    },
    "token": {
      "access_token": "eyJhbGciOi...",
      "refresh_token": "eyJhbGciOi...",
      "token_type": "Bearer",
      "expires_in": 7200
    }
  }
}</pre></div>
      </section>

      <section id="auth-login" class="docs-section">
        <h3>用户登录</h3>
        <div class="api-head"><span class="method post">POST</span><code>/auth/login</code></div>
        <p>支持用户名或邮箱登录。连续 5 次失败将锁定账号 15 分钟。</p>
        <h4>请求参数</h4>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>参数</th><th>类型</th><th>必填</th><th>说明</th></tr></thead>
            <tbody>
              <tr><td>account</td><td>string</td><td>是</td><td>用户名或邮箱</td></tr>
              <tr><td>password</td><td>string</td><td>是</td><td>密码</td></tr>
            </tbody>
          </table>
        </div>
        <div class="code-block"><pre>curl -X POST {{ base }}/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "account": "alice", "password": "Alice1234" }'</pre></div>
      </section>

      <section id="auth-me" class="docs-section">
        <h3>获取当前用户信息</h3>
        <div class="api-head"><span class="method get">GET</span><code>/auth/me</code></div>
        <p>需要用户 Access Token。</p>
        <div class="code-block"><pre>curl {{ base }}/auth/me \
  -H "Authorization: Bearer &lt;access_token&gt;"</pre></div>
      </section>

      <section id="auth-profile" class="docs-section">
        <h3>更新资料 / 修改密码</h3>
        <div class="api-head"><span class="method put">PUT</span><code>/auth/profile</code></div>
        <p>更新昵称或头像。请求体：<code>{ "nickname": "...", "avatar": "..." }</code></p>
        <div class="api-head mt-16"><span class="method put">PUT</span><code>/auth/password</code></div>
        <p>修改密码。请求体：<code>{ "old_password": "...", "new_password": "..." }</code></p>
      </section>

      <section id="auth-reset" class="docs-section">
        <h3>找回密码</h3>
        <p>分两步：先调用 <code>POST /auth/send-code</code>（purpose=reset_password）发送验证码，再调用重置接口。</p>
        <div class="api-head"><span class="method post">POST</span><code>/auth/reset-password</code></div>
        <div class="code-block"><pre>curl -X POST {{ base }}/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "email_code": "AB3C5D",
    "new_password": "NewPass1234"
  }'</pre></div>
      </section>

      <section id="oauth" class="docs-section">
        <h2>OAuth 2.0</h2>
        <p>Hei Login 实现标准 OAuth 2.0，支持授权码模式（Authorization Code）、客户端凭证模式（Client Credentials）、刷新令牌（Refresh Token）与 PKCE（RFC 7636）。接口前缀为 <code>/oauth</code>。</p>
      </section>

      <section id="oauth-authorize" class="docs-section">
        <h3>授权端点</h3>
        <div class="api-head"><span class="method get">GET</span><code>/oauth/authorize</code></div>
        <p>需要用户 Access Token。验证通过后返回授权码（authorization code）。</p>
        <h4>请求参数</h4>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>参数</th><th>类型</th><th>必填</th><th>说明</th></tr></thead>
            <tbody>
              <tr><td>client_id</td><td>string</td><td>是</td><td>应用的 app_key</td></tr>
              <tr><td>redirect_uri</td><td>string</td><td>是</td><td>回调地址，需与注册一致</td></tr>
              <tr><td>response_type</td><td>string</td><td>是</td><td>固定为 code</td></tr>
              <tr><td>scope</td><td>string</td><td>否</td><td>权限范围，逗号分隔</td></tr>
              <tr><td>state</td><td>string</td><td>建议</td><td>用于防 CSRF</td></tr>
              <tr><td>code_challenge</td><td>string</td><td>否</td><td>PKCE challenge</td></tr>
              <tr><td>code_challenge_method</td><td>string</td><td>否</td><td>S256 或 plain</td></tr>
            </tbody>
          </table>
        </div>
        <div class="code-block"><pre>curl "{{ base }}/oauth/authorize?client_id=ak_xxx&amp;redirect_uri=https://app.com/cb&amp;response_type=code&amp;state=xyz" \
  -H "Authorization: Bearer &lt;user_access_token&gt;"</pre></div>
        <div class="code-block"><pre>// 响应
{
  "code": 0,
  "data": { "code": "&lt;auth_code&gt;", "expires_in": 600 }
}</pre></div>
      </section>

      <section id="oauth-token" class="docs-section">
        <h3>获取 Token</h3>
        <div class="api-head"><span class="method post">POST</span><code>/oauth/token</code></div>
        <p>使用授权码、客户端凭证或刷新令牌换取 Access Token。</p>
        <h4>授权码模式</h4>
        <div class="code-block"><pre>curl -X POST {{ base }}/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "authorization_code",
    "code": "&lt;auth_code&gt;",
    "client_id": "ak_xxx",
    "client_secret": "sk_xxx",
    "redirect_uri": "https://app.com/cb",
    "code_verifier": "&lt;pkce_verifier&gt;"
  }'</pre></div>
        <h4>客户端凭证模式</h4>
        <div class="code-block"><pre>curl -X POST {{ base }}/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "client_credentials",
    "client_id": "ak_xxx",
    "client_secret": "sk_xxx",
    "scope": "basic"
  }'</pre></div>
        <h4>刷新令牌</h4>
        <div class="code-block"><pre>curl -X POST {{ base }}/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "refresh_token",
    "refresh_token": "&lt;refresh_token&gt;",
    "client_id": "ak_xxx",
    "client_secret": "sk_xxx"
  }'</pre></div>
        <div class="code-block"><pre>// 响应
{
  "code": 0,
  "data": {
    "access_token": "&lt;opaque_token&gt;",
    "token_type": "Bearer",
    "expires_in": 7200,
    "scope": "basic",
    "refresh_token": "&lt;refresh_token&gt;"
  }
}</pre></div>
      </section>

      <section id="oauth-userinfo" class="docs-section">
        <h3>用户信息端点</h3>
        <div class="api-head"><span class="method get">GET</span><code>/oauth/userinfo</code></div>
        <p>OpenID Connect 风格，使用 OAuth2 Access Token 鉴权。</p>
        <div class="code-block"><pre>curl {{ base }}/oauth/userinfo \
  -H "Authorization: Bearer &lt;oauth_access_token&gt;"</pre></div>
      </section>

      <section id="oauth-introspect" class="docs-section">
        <h3>Token 内省 (RFC 7662)</h3>
        <div class="api-head"><span class="method post">POST</span><code>/oauth/introspect</code></div>
        <p>查询 Token 是否有效及其元信息。</p>
        <div class="code-block"><pre>curl -X POST {{ base }}/oauth/introspect \
  -H "Content-Type: application/json" \
  -d '{ "token": "&lt;access_token&gt;" }'</pre></div>
      </section>

      <section id="oauth-revoke" class="docs-section">
        <h3>撤销 Token (RFC 7009)</h3>
        <div class="api-head"><span class="method post">POST</span><code>/oauth/revoke</code></div>
        <div class="code-block"><pre>curl -X POST {{ base }}/oauth/revoke \
  -H "Content-Type: application/json" \
  -d '{ "token": "&lt;token&gt;", "client_id": "ak_xxx" }'</pre></div>
      </section>

      <section id="apps" class="docs-section">
        <h2>应用管理</h2>
        <p>接口前缀 <code>/apps</code>，所有接口需用户 Access Token。</p>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>方法</th><th>路径</th><th>说明</th></tr></thead>
            <tbody>
              <tr><td>POST</td><td>/apps</td><td>创建应用（返回一次性 app_secret）</td></tr>
              <tr><td>GET</td><td>/apps</td><td>应用列表</td></tr>
              <tr><td>GET</td><td>/apps/:id</td><td>应用详情</td></tr>
              <tr><td>PUT</td><td>/apps/:id</td><td>更新应用</td></tr>
              <tr><td>DELETE</td><td>/apps/:id</td><td>删除应用</td></tr>
              <tr><td>POST</td><td>/apps/:id/reset-secret</td><td>重置密钥</td></tr>
            </tbody>
          </table>
        </div>
        <h4>创建应用示例</h4>
        <div class="code-block"><pre>curl -X POST {{ base }}/apps \
  -H "Authorization: Bearer &lt;access_token&gt;" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "我的应用",
    "redirect_uri": "https://app.com/callback",
    "scopes": "basic"
  }'</pre></div>
      </section>

      <section id="blacklist" class="docs-section">
        <h2>黑名单查询</h2>
        <div class="api-head"><span class="method get">GET</span><code>/blacklist/status</code></div>
        <p>公开接口，查询当前 IP（及携带 Token 时的账号）是否被封禁。</p>
        <div class="code-block"><pre>curl {{ base }}/blacklist/status
// 若携带 Token 则同时返回账户封禁状态
curl {{ base }}/blacklist/status \
  -H "Authorization: Bearer &lt;access_token&gt;"</pre></div>
        <div class="code-block"><pre>{
  "code": 0,
  "data": {
    "ip": "127.0.0.1",
    "ip_banned": false,
    "user_banned": false,
    "banned": false
  }
}</pre></div>
      </section>

      <section id="developer" class="docs-section">
        <h2>开发者接口</h2>
        <p>接口前缀 <code>/developer</code>。注册与登录为公开接口；<code>/me</code>、<code>/apps</code> 需开发者 Token。</p>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>方法</th><th>路径</th><th>说明</th></tr></thead>
            <tbody>
              <tr><td>POST</td><td>/developer/register</td><td>开发者注册（待审核）</td></tr>
              <tr><td>POST</td><td>/developer/login</td><td>开发者登录（需已审核）</td></tr>
              <tr><td>GET</td><td>/developer/me</td><td>当前开发者信息</td></tr>
              <tr><td>GET</td><td>/developer/apps</td><td>开发者应用列表</td></tr>
              <tr><td>POST</td><td>/developer/apps</td><td>创建应用</td></tr>
            </tbody>
          </table>
        </div>
        <div class="alert alert-info mt-16">管理后台接口前缀为 <code>/admin</code>，需开发者 Token 且账号已审核（status=1），包括开发者审核、黑名单管理、网站设置、文档管理等。</div>
      </section>

      <section id="documents" class="docs-section">
        <h2>文档管理</h2>
        <p>接口前缀 <code>/admin/documents</code>，需开发者 Token 且账号已审核（status=1）。文档用于帮助中心与 API 说明，支持 Markdown。</p>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>方法</th><th>路径</th><th>说明</th></tr></thead>
            <tbody>
              <tr><td>GET</td><td>/admin/documents</td><td>文档列表（含草稿）</td></tr>
              <tr><td>POST</td><td>/admin/documents</td><td>创建文档</td></tr>
              <tr><td>PUT</td><td>/admin/documents/:id</td><td>更新文档（全字段）</td></tr>
              <tr><td>DELETE</td><td>/admin/documents/:id</td><td>删除文档</td></tr>
            </tbody>
          </table>
        </div>
        <h3>字段说明</h3>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>字段</th><th>类型</th><th>必填</th><th>说明</th></tr></thead>
            <tbody>
              <tr><td>title</td><td>string</td><td>是</td><td>标题，最长 255 字符</td></tr>
              <tr><td>slug</td><td>string</td><td>是</td><td>URL 标识，仅允许字母/数字/横线/下划线，最长 255 字符，<b>唯一</b></td></tr>
              <tr><td>content</td><td>string</td><td>是</td><td>Markdown 正文</td></tr>
              <tr><td>category</td><td>string</td><td>否</td><td>分类，最长 100 字符，默认"默认"</td></tr>
              <tr><td>sort_order</td><td>int</td><td>否</td><td>排序权重，非负整数，默认 0（升序）</td></tr>
              <tr><td>status</td><td>int</td><td>否</td><td>0=草稿，1=已发布；<b>创建时默认 0（草稿）</b>，更新时默认 1</td></tr>
            </tbody>
          </table>
        </div>
        <h3>创建文档示例</h3>
<pre class="code-block"><code>curl -X POST {{ base }}/admin/documents \
  -H "Authorization: Bearer &lt;developer_access_token&gt;" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "账号安全指南",
    "slug": "account-security",
    "content": "# 账号安全\n建议开启二次验证...",
    "category": "安全",
    "sort_order": 10,
    "status": 1
  }'</code></pre>
        <div class="alert alert-info mt-16">slug 冲突时返回 422 错误（不会自动改名），需调用方自行更换。文档状态为草稿时不会在公开帮助中心展示。</div>
      </section>

      <section id="errors" class="docs-section">
        <h2>错误码</h2>
        <p>业务错误码与 HTTP 状态码对应关系如下：</p>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>错误码</th><th>HTTP</th><th>说明</th></tr></thead>
            <tbody>
              <tr><td>0</td><td>200</td><td>成功</td></tr>
              <tr><td>1</td><td>400</td><td>通用业务错误</td></tr>
              <tr><td>40001</td><td>400</td><td>原密码错误</td></tr>
              <tr><td>40010</td><td>400</td><td>应用不存在</td></tr>
              <tr><td>40011</td><td>400</td><td>授权码无效</td></tr>
              <tr><td>40012</td><td>400</td><td>授权码已过期</td></tr>
              <tr><td>40013</td><td>400</td><td>回调地址不匹配</td></tr>
              <tr><td>40014</td><td>400</td><td>PKCE 验证失败</td></tr>
              <tr><td>40016</td><td>400</td><td>Refresh Token 无效</td></tr>
              <tr><td>40017</td><td>400</td><td>Refresh Token 已过期</td></tr>
              <tr><td>40030</td><td>400</td><td>验证码已过期</td></tr>
              <tr><td>40031</td><td>400</td><td>验证码尝试次数过多</td></tr>
              <tr><td>40032</td><td>400</td><td>验证码错误</td></tr>
              <tr><td>42901</td><td>429</td><td>请求过于频繁</td></tr>
              <tr><td>40100</td><td>401</td><td>未授权</td></tr>
              <tr><td>40101</td><td>401</td><td>缺少 App Key</td></tr>
              <tr><td>40102</td><td>401</td><td>应用已禁用</td></tr>
              <tr><td>40104</td><td>401</td><td>应用密钥错误</td></tr>
              <tr><td>40110</td><td>401</td><td>账号或密码错误</td></tr>
              <tr><td>40300</td><td>403</td><td>禁止访问</td></tr>
              <tr><td>40301</td><td>403</td><td>账号已被锁定</td></tr>
              <tr><td>40302</td><td>403</td><td>开发者申请被拒绝</td></tr>
              <tr><td>40303</td><td>403</td><td>开发者账号被禁用</td></tr>
              <tr><td>40304</td><td>403</td><td>开发者状态异常</td></tr>
              <tr><td>40400</td><td>404</td><td>资源不存在</td></tr>
              <tr><td>42200</td><td>422</td><td>参数验证失败</td></tr>
              <tr><td>50000</td><td>500</td><td>服务器内部错误</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.docs-wrap {
  display: flex;
  gap: 32px;
  align-items: flex-start;
}
.docs-sidebar {
  width: 220px;
  flex-shrink: 0;
  position: sticky;
  top: 80px;
}
.docs-sidebar-inner {
  background: var(--bg-white);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 16px;
}
.docs-sidebar-title {
  font-weight: 600;
  font-size: 15px;
  padding: 4px 10px 10px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 8px;
}
.docs-nav-link {
  display: block;
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  margin-bottom: 2px;
}
.docs-nav-link:hover {
  background: var(--bg);
  color: var(--primary);
}
.docs-nav-link.active {
  background: var(--primary-light);
  color: var(--primary-dark);
  font-weight: 600;
}
.docs-nav-link.sub {
  padding-left: 22px;
  font-size: 12.5px;
  color: var(--text-light);
}
.docs-content {
  flex: 1;
  min-width: 0;
}
.docs-h1 {
  font-size: 28px;
  margin-bottom: 4px;
}
.docs-section {
  margin-bottom: 40px;
  scroll-margin-top: 80px;
}
.docs-section h2 {
  font-size: 22px;
  margin-bottom: 14px;
  padding-bottom: 8px;
  border-bottom: 2px solid var(--primary-light);
}
.docs-section h3 {
  font-size: 17px;
  margin: 18px 0 10px;
}
.docs-section h4 {
  font-size: 14px;
  margin: 14px 0 8px;
  color: var(--text-light);
}
.docs-section p {
  margin-bottom: 10px;
  line-height: 1.8;
}
.docs-section code {
  font-family: 'SF Mono', Monaco, Consolas, monospace;
  background: var(--bg);
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 13px;
  color: var(--primary-dark);
}
.docs-list {
  padding-left: 22px;
  line-height: 2;
}
.api-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 10px 0;
}
.api-head code {
  background: var(--bg);
  padding: 4px 10px;
  border-radius: var(--radius-sm);
  font-size: 13px;
}
.method {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  letter-spacing: 0.5px;
}
.method.get { background: var(--success); }
.method.post { background: var(--primary); }
.method.put { background: var(--warning); }
.method.delete { background: var(--danger); }
.docs-content .code-block {
  margin: 10px 0 16px;
}

@media (max-width: 900px) {
  .docs-wrap {
    flex-direction: column;
  }
  .docs-sidebar {
    position: static;
    width: 100%;
  }
}
</style>
