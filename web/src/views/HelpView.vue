<script setup>
import { ref, computed, onMounted } from 'vue';
import adminApi from '@/api/admin.js';
import { useDeveloperStore } from '@/stores/developer';
import { errorMessage, formatTime } from '@/utils/index.js';

const developerStore = useDeveloperStore();
const docs = ref([]);
const loading = ref(true);
const error = ref('');

const groupedDocs = computed(() => {
  const groups = {};
  for (const d of docs.value) {
    const cat = d.category || '默认';
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(d);
  }
  // 每组按 sort_order 排序
  for (const cat of Object.keys(groups)) {
    groups[cat].sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
  }
  return groups;
});

onMounted(async () => {
  loading.value = true;
  error.value = '';
  // 帮助文档列表：通过 admin documents 接口获取（需开发者 Token）
  // 若未登录开发者账号，则展示内置默认帮助文档
  if (!developerStore.isLoggedIn) {
    docs.value = builtinDocs();
    loading.value = false;
    return;
  }
  try {
    const data = await adminApi.listDocs();
    const list = (data.list || []).filter((d) => Number(d.status) === 1);
    docs.value = list.length ? list : builtinDocs();
  } catch (err) {
    // 拉取失败则回退到内置文档
    docs.value = builtinDocs();
    error.value = '';
  } finally {
    loading.value = false;
  }
});

/** 内置默认帮助文档（无开发者登录或无数据库文档时展示） */
function builtinDocs() {
  return [
    { id: 'b1', title: '快速开始', slug: 'quickstart', category: '入门指南', sort_order: 1, content: '# 快速开始\n\n欢迎使用 **Hei Login** 统一账号通行证平台。\n\n## 1. 注册账号\n\n访问注册页面，填写用户名、邮箱、密码并完成邮箱验证码校验即可注册。\n\n## 2. 登录\n\n使用用户名或邮箱登录，登录后将获得 `access_token` 与 `refresh_token`。\n\n## 3. 创建 OAuth 应用\n\n进入「应用管理」创建应用，获得 `app_key` 与一次性 `app_secret`。\n\n## 4. 接入 OAuth 2.0\n\n引导用户访问授权端点，使用授权码换取 Access Token。详见开发者文档。' },
    { id: 'b2', title: '密码安全要求', slug: 'password-policy', category: '入门指南', sort_order: 2, content: '# 密码安全要求\n\n为保证账号安全，密码需满足：\n\n- 长度至少 **8** 位\n- 必须包含 **大写字母**\n- 必须包含 **小写字母**\n- 必须包含 **数字**\n\n## 账号锁定策略\n\n连续登录失败 **5 次** 将锁定账号 **15 分钟**，期间无法登录。' },
    { id: 'b3', title: 'OAuth 2.0 授权流程', slug: 'oauth-flow', category: '开发者', sort_order: 1, content: '# OAuth 2.0 授权流程\n\nHei Login 支持标准 OAuth 2.0 授权码模式。\n\n## 流程步骤\n\n1. 用户在第三方应用点击「使用 Hei Login 登录」\n2. 跳转到授权端点 `GET /api/v1/oauth/authorize`\n3. 用户确认授权，获得授权码 `code`\n4. 后端用 `code` 换取 `access_token`：`POST /api/v1/oauth/token`\n5. 使用 `access_token` 调用 `GET /api/v1/oauth/userinfo` 获取用户信息\n\n## 安全建议\n\n- 使用 **PKCE** 防止授权码拦截\n- 使用 `state` 参数防止 CSRF\n- `app_secret` 仅在服务端使用，不要暴露到前端' },
    { id: 'b4', title: '常见问题', slug: 'faq', category: '入门指南', sort_order: 3, content: '# 常见问题\n\n## 忘记密码怎么办？\n\n点击登录页的「忘记密码？」，通过邮箱验证码重置密码。\n\n## App Secret 丢失怎么办？\n\n进入「应用管理」，点击「重置密钥」生成新的 App Secret。旧密钥将立即失效。\n\n## 账号被锁定了？\n\n登录失败 5 次会锁定 15 分钟，请稍后再试，或通过找回密码重置。\n\n## 如何成为开发者？\n\n访问「开发者注册」页面，填写邮箱、QQ、密码并验证邮箱后提交申请，等待管理员审核。' },
  ];
}
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">帮助文档</h1>
    <p class="page-subtitle">了解如何使用 Hei Login 平台</p>

    <div v-if="loading" class="loading"><span class="loading-spinner"></span><div class="mt-8">加载中...</div></div>

    <template v-else>
      <div v-for="(items, category) in groupedDocs" :key="category" class="card">
        <h3 class="card-title">{{ category }}</h3>
        <div class="help-list">
          <router-link
            v-for="d in items"
            :key="d.id"
            :to="`/help/${d.slug}`"
            class="help-item"
          >
            <div class="help-item-title">{{ d.title }}</div>
            <div class="help-item-meta">
              <span class="text-sm text-muted">{{ formatTime(d.created_at) }}</span>
              <span class="help-arrow">→</span>
            </div>
          </router-link>
        </div>
      </div>

      <div v-if="!Object.keys(groupedDocs).length && !loading" class="card table-empty">
        <div style="font-size:36px;margin-bottom:10px">📄</div>
        <p>暂无帮助文档</p>
      </div>

      <div v-if="!developerStore.isLoggedIn" class="alert alert-info mt-24">
        提示：如需查看更多由管理员维护的文档，请先
        <router-link to="/developer/login">登录开发者账号</router-link>。
      </div>
    </template>
  </div>
</template>

<style scoped>
.help-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.help-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  color: var(--text);
  transition: all 0.2s;
}
.help-item:hover {
  background: var(--primary-light);
  border-color: var(--primary);
  color: var(--primary-dark);
}
.help-item-title {
  font-weight: 500;
}
.help-item-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}
.help-arrow {
  color: var(--text-lighter);
}
</style>
