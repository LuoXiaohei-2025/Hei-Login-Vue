<script setup>
import { useRouter } from 'vue-router';
import { useUserStore } from '@/stores/user';

const router = useRouter();
const userStore = useUserStore();

const features = [
  {
    icon: '🔐',
    title: '统一账号登录',
    desc: '一次注册，多平台通行。基于标准 OAuth 2.0 协议，提供安全可靠的单点登录体验。',
  },
  {
    icon: '⚡',
    title: 'OAuth 2.0 授权',
    desc: '完整支持授权码模式、客户端凭证模式、刷新令牌与 PKCE，符合 RFC 标准。',
  },
  {
    icon: '🛡️',
    title: '安全防护',
    desc: '内置黑名单管理、登录锁定、JWT 鉴权、密码强度策略，全方位守护账号安全。',
  },
  {
    icon: '🧩',
    title: '应用管理',
    desc: '便捷创建与管理 OAuth 应用，独立的 App Key / App Secret，一键重置密钥。',
  },
  {
    icon: '👤',
    title: '开发者中心',
    desc: '专属开发者工作台，提交申请并经审核后可访问后台管理与 API 文档。',
  },
  {
    icon: '📚',
    title: '完整文档',
    desc: '详尽的 API 接口文档与帮助中心，助你快速接入统一身份认证服务。',
  },
];

const stats = [
  { label: 'OAuth 2.0', value: '标准协议' },
  { label: 'API', value: 'RESTful' },
  { label: '安全', value: 'JWT + 黑名单' },
  { label: '部署', value: '私有化' },
];

function go(path) {
  router.push(path);
}
</script>

<template>
  <div class="home">
    <!-- Hero -->
    <section class="hero">
      <div class="container hero-inner">
        <div class="hero-text">
          <div class="hero-badge">统一账号通行证平台</div>
          <h1 class="hero-title">一次登录，多平台通行</h1>
          <p class="hero-desc">
            Hei Login 提供基于标准 OAuth 2.0 协议的统一身份认证与授权服务，
            让用户一个账号即可安全访问所有接入的应用。
          </p>
          <div class="hero-actions">
            <button v-if="!userStore.isLoggedIn" class="btn btn-primary" @click="go('/register')">免费注册</button>
            <button v-else class="btn btn-primary" @click="go('/dashboard')">进入控制台</button>
            <button class="btn btn-secondary" @click="go('/help')">查看文档</button>
          </div>
        </div>
        <div class="hero-visual hide-mobile">
          <div class="hero-card">
            <div class="hero-card-row">
              <span class="dot dot-success"></span>
              <span>OAuth 2.0 授权服务就绪</span>
            </div>
            <div class="hero-card-row">
              <span class="dot dot-info"></span>
              <span>JWT Token 鉴权已启用</span>
            </div>
            <div class="hero-card-row">
              <span class="dot dot-warning"></span>
              <span>黑名单防护运行中</span>
            </div>
            <pre class="hero-code"><code>POST /api/v1/auth/login
{
  "access_token": "eyJhbGciOi...",
  "token_type": "Bearer"
}</code></pre>
          </div>
        </div>
      </div>
    </section>

    <!-- Stats -->
    <section class="stats">
      <div class="container">
        <div class="grid grid-4">
          <div v-for="s in stats" :key="s.label" class="stat-item">
            <div class="stat-value">{{ s.value }}</div>
            <div class="stat-label">{{ s.label }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Features -->
    <section class="features container">
      <h2 class="section-title">核心特性</h2>
      <p class="section-subtitle">为现代 Web 应用提供完整的身份认证解决方案</p>
      <div class="grid grid-3">
        <div v-for="f in features" :key="f.title" class="feature-card">
          <div class="feature-icon">{{ f.icon }}</div>
          <h3 class="feature-title">{{ f.title }}</h3>
          <p class="feature-desc">{{ f.desc }}</p>
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="cta container">
      <div class="cta-card">
        <h2 class="cta-title">开始使用 Hei Login</h2>
        <p class="cta-desc">注册账号，创建 OAuth 应用，几分钟即可接入统一身份认证。</p>
        <div class="cta-actions">
          <button v-if="!userStore.isLoggedIn" class="btn btn-primary" @click="go('/register')">立即注册</button>
          <button class="btn btn-secondary" @click="go('/developer/register')">申请开发者</button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero {
  background: linear-gradient(135deg, #eff6ff 0%, #f5f7fa 100%);
  padding: 60px 0 70px;
}
.hero-inner {
  display: flex;
  align-items: center;
  gap: 50px;
}
.hero-text {
  flex: 1;
}
.hero-badge {
  display: inline-block;
  padding: 4px 14px;
  background: var(--primary-light);
  color: var(--primary-dark);
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 18px;
}
.hero-title {
  font-size: 42px;
  font-weight: 700;
  line-height: 1.2;
  margin-bottom: 18px;
  color: var(--text);
}
.hero-desc {
  font-size: 16px;
  color: var(--text-light);
  line-height: 1.7;
  margin-bottom: 28px;
  max-width: 540px;
}
.hero-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.hero-actions .btn {
  padding: 11px 24px;
  font-size: 15px;
}
.hero-visual {
  flex: 0 0 380px;
}
.hero-card {
  background: var(--bg-white);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  padding: 24px;
}
.hero-card-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  font-size: 14px;
  color: var(--text);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.dot-success { background: var(--success); }
.dot-info { background: var(--primary); }
.dot-warning { background: var(--warning); }
.hero-code {
  margin-top: 16px;
  background: #1e293b;
  color: #e2e8f0;
  padding: 14px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  line-height: 1.6;
  overflow-x: auto;
  font-family: 'SF Mono', Monaco, Consolas, monospace;
}

.stats {
  padding: 36px 0;
  border-bottom: 1px solid var(--border);
  background: var(--bg-white);
}
.stat-item {
  text-align: center;
}
.stat-value {
  font-size: 26px;
  font-weight: 700;
  color: var(--primary);
}
.stat-label {
  color: var(--text-light);
  font-size: 14px;
  margin-top: 4px;
}

.features {
  padding: 60px 0;
}
.section-title {
  text-align: center;
  font-size: 30px;
  margin-bottom: 10px;
}
.section-subtitle {
  text-align: center;
  color: var(--text-light);
  margin-bottom: 40px;
}
.feature-card {
  background: var(--bg-white);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 28px 24px;
  transition: transform 0.2s, box-shadow 0.2s;
}
.feature-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-md);
}
.feature-icon {
  font-size: 34px;
  margin-bottom: 14px;
}
.feature-title {
  font-size: 18px;
  margin-bottom: 8px;
}
.feature-desc {
  color: var(--text-light);
  font-size: 14px;
  line-height: 1.7;
}

.cta {
  padding: 0 0 60px;
}
.cta-card {
  background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%);
  border-radius: var(--radius-lg);
  padding: 48px 36px;
  text-align: center;
  color: #fff;
}
.cta-title {
  color: #fff;
  font-size: 28px;
  margin-bottom: 10px;
}
.cta-desc {
  color: rgba(255, 255, 255, 0.9);
  margin-bottom: 24px;
}
.cta-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
}
.cta-actions .btn-primary {
  background: #fff;
  color: var(--primary);
  border-color: #fff;
}
.cta-actions .btn-primary:hover {
  background: var(--bg);
}
.cta-actions .btn-secondary {
  background: transparent;
  color: #fff;
  border-color: rgba(255, 255, 255, 0.6);
}
.cta-actions .btn-secondary:hover {
  background: rgba(255, 255, 255, 0.15);
  border-color: #fff;
}

@media (max-width: 768px) {
  .hero {
    padding: 36px 0;
  }
  .hero-title {
    font-size: 30px;
  }
  .hero-desc {
    font-size: 15px;
  }
}
</style>
