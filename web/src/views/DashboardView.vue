<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useUserStore } from '@/stores/user';
import appsApi from '@/api/apps.js';
import { formatTime } from '@/utils/index.js';

const router = useRouter();
const userStore = useUserStore();

const appCount = ref(0);
const loading = ref(true);
const error = ref('');

const shortcuts = [
  { label: '管理 OAuth 应用', desc: '创建与维护你的接入应用', icon: '🧩', to: '/apps' },
  { label: '编辑个人资料', desc: '修改昵称、头像与密码', icon: '👤', to: '/profile' },
  { label: '查看 API 文档', desc: '接入指南与接口说明', icon: '📚', to: '/help' },
];

onMounted(async () => {
  // 确保有用户信息
  if (!userStore.user) {
    try {
      await userStore.fetchMe();
    } catch (err) {
      error.value = '获取用户信息失败';
    }
  }
  // 拉取应用数量
  try {
    const data = await appsApi.list(1, 1);
    appCount.value = data.total || 0;
  } catch (err) {
    // 忽略应用列表错误
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">控制台</h1>
    <p class="page-subtitle">欢迎回来，{{ userStore.nickname || userStore.username }}</p>

    <div v-if="error" class="alert alert-error">{{ error }}</div>

    <div class="grid grid-3 mb-24">
      <div class="card stat-card">
        <div class="stat-card-label">OAuth 应用</div>
        <div class="stat-card-value">{{ loading ? '-' : appCount }}</div>
        <router-link to="/apps" class="stat-card-link">管理应用 →</router-link>
      </div>
      <div class="card stat-card">
        <div class="stat-card-label">账号状态</div>
        <div class="stat-card-value"><span class="badge badge-success">正常</span></div>
        <div class="stat-card-link text-muted">账号已激活</div>
      </div>
      <div class="card stat-card">
        <div class="stat-card-label">邮箱验证</div>
        <div class="stat-card-value"><span class="badge badge-success">已验证</span></div>
        <div class="stat-card-link text-muted">{{ userStore.user?.email }}</div>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">个人信息</h3>
      <div class="grid grid-2 info-grid" v-if="userStore.user">
        <div class="info-item">
          <span class="info-label">用户名</span>
          <span class="info-value">{{ userStore.user.username }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">昵称</span>
          <span class="info-value">{{ userStore.user.nickname || '-' }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">邮箱</span>
          <span class="info-value">{{ userStore.user.email }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">注册时间</span>
          <span class="info-value">{{ formatTime(userStore.user.created_at) }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">最后登录</span>
          <span class="info-value">{{ formatTime(userStore.user.last_login_at) }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">用户 ID</span>
          <span class="info-value text-mono">#{{ userStore.user.id }}</span>
        </div>
      </div>
      <div v-else class="loading">加载中...</div>
    </div>

    <h3 class="section-sub mt-24 mb-16">快捷操作</h3>
    <div class="grid grid-3">
      <div v-for="s in shortcuts" :key="s.to" class="card shortcut-card" @click="router.push(s.to)">
        <div class="shortcut-icon">{{ s.icon }}</div>
        <div class="shortcut-title">{{ s.label }}</div>
        <div class="shortcut-desc">{{ s.desc }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stat-card {
  text-align: center;
  padding: 24px;
}
.stat-card-label {
  color: var(--text-light);
  font-size: 13px;
  margin-bottom: 8px;
}
.stat-card-value {
  font-size: 28px;
  font-weight: 700;
  color: var(--primary);
  margin-bottom: 8px;
}
.stat-card-link {
  font-size: 13px;
}
.info-grid {
  gap: 18px 24px;
}
.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.info-label {
  color: var(--text-light);
  font-size: 12px;
}
.info-value {
  color: var(--text);
  font-weight: 500;
}
.shortcut-card {
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  text-align: center;
}
.shortcut-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}
.shortcut-icon {
  font-size: 28px;
  margin-bottom: 10px;
}
.shortcut-title {
  font-weight: 600;
  margin-bottom: 4px;
}
.shortcut-desc {
  color: var(--text-light);
  font-size: 13px;
}
</style>
