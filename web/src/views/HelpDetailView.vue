<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import adminApi from '@/api/admin.js';
import { useDeveloperStore } from '@/stores/developer';
import { renderMarkdown, formatTime } from '@/utils/index.js';

const route = useRoute();
const router = useRouter();
const developerStore = useDeveloperStore();

const doc = ref(null);
const allDocs = ref([]);
const loading = ref(true);
const error = ref('');
const notFound = ref(false);

const html = computed(() => renderMarkdown(doc.value?.content || ''));

// 左侧目录分组
const groupedDocs = computed(() => {
  const groups = {};
  for (const d of allDocs.value) {
    const cat = d.category || '默认';
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(d);
  }
  return groups;
});

async function loadDoc(slug) {
  loading.value = true;
  error.value = '';
  notFound.value = false;
  doc.value = null;

  if (!developerStore.isLoggedIn) {
    // 无开发者登录：使用内置文档
    doc.value = builtinDoc(slug);
    if (!doc.value) notFound.value = true;
    loading.value = false;
    return;
  }

  try {
    const data = await adminApi.listDocs();
    allDocs.value = (data.list || []).filter((d) => Number(d.status) === 1);
    const found = allDocs.value.find((d) => d.slug === slug);
    if (!found) {
      // 回退到内置
      doc.value = builtinDoc(slug);
      if (!doc.value) notFound.value = true;
    } else {
      doc.value = found;
    }
  } catch (err) {
    doc.value = builtinDoc(slug);
    if (!doc.value) notFound.value = true;
  } finally {
    loading.value = false;
  }
}

function builtinDoc(slug) {
  const map = {
    'quickstart': { id: 'b1', title: '快速开始', slug: 'quickstart', category: '入门指南', content: '# 快速开始\n\n欢迎使用 **Hei Login** 统一账号通行证平台。\n\n## 1. 注册账号\n\n访问注册页面，填写用户名、邮箱、密码并完成邮箱验证码校验即可注册。\n\n## 2. 登录\n\n使用用户名或邮箱登录，登录后将获得 `access_token` 与 `refresh_token`。\n\n## 3. 创建 OAuth 应用\n\n进入「应用管理」创建应用，获得 `app_key` 与一次性 `app_secret`。\n\n## 4. 接入 OAuth 2.0\n\n引导用户访问授权端点，使用授权码换取 Access Token。详见开发者文档。' },
    'password-policy': { id: 'b2', title: '密码安全要求', slug: 'password-policy', category: '入门指南', content: '# 密码安全要求\n\n为保证账号安全，密码需满足：\n\n- 长度至少 **8** 位\n- 必须包含 **大写字母**\n- 必须包含 **小写字母**\n- 必须包含 **数字**\n\n## 账号锁定策略\n\n连续登录失败 **5 次** 将锁定账号 **15 分钟**，期间无法登录。' },
    'oauth-flow': { id: 'b3', title: 'OAuth 2.0 授权流程', slug: 'oauth-flow', category: '开发者', content: '# OAuth 2.0 授权流程\n\nHei Login 支持标准 OAuth 2.0 授权码模式。\n\n## 流程步骤\n\n1. 用户在第三方应用点击「使用 Hei Login 登录」\n2. 跳转到授权端点 `GET /api/v1/oauth/authorize`\n3. 用户确认授权，获得授权码 `code`\n4. 后端用 `code` 换取 `access_token`：`POST /api/v1/oauth/token`\n5. 使用 `access_token` 调用 `GET /api/v1/oauth/userinfo` 获取用户信息\n\n## 安全建议\n\n- 使用 **PKCE** 防止授权码拦截\n- 使用 `state` 参数防止 CSRF\n- `app_secret` 仅在服务端使用，不要暴露到前端' },
    'faq': { id: 'b4', title: '常见问题', slug: 'faq', category: '入门指南', content: '# 常见问题\n\n## 忘记密码怎么办？\n\n点击登录页的「忘记密码？」，通过邮箱验证码重置密码。\n\n## App Secret 丢失怎么办？\n\n进入「应用管理」，点击「重置密钥」生成新的 App Secret。旧密钥将立即失效。\n\n## 账号被锁定了？\n\n登录失败 5 次会锁定 15 分钟，请稍后再试，或通过找回密码重置。\n\n## 如何成为开发者？\n\n访问「开发者注册」页面，填写邮箱、QQ、密码并验证邮箱后提交申请，等待管理员审核。' },
  };
  return map[slug] || null;
}

onMounted(() => loadDoc(route.params.slug));
watch(() => route.params.slug, (slug) => loadDoc(slug));
</script>

<template>
  <div class="container page-wrap help-detail-wrap">
    <!-- 左侧目录 -->
    <aside class="help-toc">
      <div class="help-toc-inner">
        <div class="help-toc-title">
          <router-link to="/help" class="back-link">← 文档列表</router-link>
        </div>
        <div v-for="(items, category) in groupedDocs" :key="category" class="toc-group">
          <div class="toc-cat">{{ category }}</div>
          <router-link
            v-for="d in items"
            :key="d.id"
            :to="`/help/${d.slug}`"
            class="toc-link"
            :class="{ active: doc && d.slug === doc.slug }"
          >{{ d.title }}</router-link>
        </div>
        <div v-if="!Object.keys(groupedDocs).length" class="text-muted text-sm" style="padding:12px">
          开发者登录后可查看完整目录
        </div>
      </div>
    </aside>

    <!-- 右侧内容 -->
    <div class="help-content">
      <div v-if="loading" class="loading"><span class="loading-spinner"></span><div class="mt-8">加载中...</div></div>

      <div v-else-if="notFound" class="card table-empty">
        <div style="font-size:36px;margin-bottom:10px">🔍</div>
        <h2>文档不存在</h2>
        <p class="text-muted mt-8">找不到该文档，可能已被移除或链接有误。</p>
        <router-link to="/help" class="btn btn-primary mt-16">返回文档列表</router-link>
      </div>

      <article v-else-if="doc" class="doc-article">
        <div class="doc-meta">
          <span class="badge badge-info">{{ doc.category }}</span>
          <span v-if="doc.created_at" class="text-sm text-muted ml-8">{{ formatTime(doc.created_at) }}</span>
        </div>
        <h1 class="doc-title">{{ doc.title }}</h1>
        <div class="markdown-body" v-html="html"></div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.help-detail-wrap {
  display: flex;
  gap: 32px;
  align-items: flex-start;
}
.help-toc {
  width: 240px;
  flex-shrink: 0;
  position: sticky;
  top: 80px;
}
.help-toc-inner {
  background: var(--bg-white);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 14px;
}
.help-toc-title {
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 8px;
}
.back-link {
  font-size: 13px;
  font-weight: 500;
}
.toc-group {
  margin-bottom: 14px;
}
.toc-cat {
  font-size: 12px;
  color: var(--text-light);
  font-weight: 600;
  padding: 4px 10px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.toc-link {
  display: block;
  padding: 7px 10px;
  border-radius: var(--radius-sm);
  color: var(--text);
  font-size: 13px;
  transition: all 0.15s;
}
.toc-link:hover {
  background: var(--bg);
  color: var(--primary);
}
.toc-link.active {
  background: var(--primary-light);
  color: var(--primary-dark);
  font-weight: 600;
}
.help-content {
  flex: 1;
  min-width: 0;
}
.doc-article {
  background: var(--bg-white);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 32px 36px;
}
.doc-meta {
  margin-bottom: 10px;
}
.doc-title {
  font-size: 26px;
  margin-bottom: 20px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}
.markdown-body {
  line-height: 1.8;
  color: var(--text);
}
.markdown-body :deep(h1) {
  font-size: 24px;
  margin: 24px 0 14px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}
.markdown-body :deep(h2) {
  font-size: 20px;
  margin: 22px 0 12px;
}
.markdown-body :deep(h3) {
  font-size: 17px;
  margin: 18px 0 10px;
}
.markdown-body :deep(p) {
  margin-bottom: 12px;
}
.markdown-body :deep(ul),
.markdown-body :deep(ol) {
  margin: 10px 0 14px;
  padding-left: 24px;
}
.markdown-body :deep(li) {
  margin-bottom: 6px;
}
.markdown-body :deep(code) {
  font-family: 'SF Mono', Monaco, Consolas, monospace;
  background: var(--bg);
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 13px;
  color: var(--primary-dark);
}
.markdown-body :deep(pre.code-block) {
  background: #1e293b;
  color: #e2e8f0;
  padding: 14px 16px;
  border-radius: var(--radius-sm);
  overflow-x: auto;
  margin: 12px 0;
  font-size: 13px;
  line-height: 1.6;
}
.markdown-body :deep(pre.code-block code) {
  background: transparent;
  color: inherit;
  padding: 0;
}
.markdown-body :deep(blockquote) {
  border-left: 4px solid var(--primary);
  background: var(--primary-light);
  padding: 10px 14px;
  margin: 12px 0;
  color: var(--text);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}
.markdown-body :deep(strong) {
  font-weight: 700;
}
.markdown-body :deep(a) {
  color: var(--primary);
}

@media (max-width: 900px) {
  .help-detail-wrap {
    flex-direction: column;
  }
  .help-toc {
    position: static;
    width: 100%;
  }
  .doc-article {
    padding: 24px 20px;
  }
}
</style>
