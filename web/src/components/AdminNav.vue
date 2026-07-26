<script setup>
import { useRoute } from 'vue-router';

const route = useRoute();

const menus = [
  { to: '/admin/developers', label: '开发者审核', icon: '👥' },
  { to: '/admin/blacklist', label: '黑名单管理', icon: '🛡️' },
  { to: '/admin/settings', label: '网站设置', icon: '⚙️' },
  { to: '/admin/documents', label: '文档管理', icon: '📄' },
];
</script>

<template>
  <div class="admin-layout">
    <aside class="admin-sidebar">
      <div class="admin-sidebar-title">管理后台</div>
      <nav>
        <router-link
          v-for="m in menus"
          :key="m.to"
          :to="m.to"
          class="admin-nav-link"
          :class="{ active: route.path.startsWith(m.to) }"
        >
          <span class="admin-nav-icon">{{ m.icon }}</span>
          <span>{{ m.label }}</span>
        </router-link>
      </nav>
      <div class="admin-back">
        <router-link to="/docs" class="admin-nav-link">
          <span class="admin-nav-icon">←</span>
          <span>返回文档</span>
        </router-link>
      </div>
    </aside>
    <div class="admin-content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.admin-layout {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}
.admin-sidebar {
  width: 200px;
  flex-shrink: 0;
  background: var(--bg-white);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 14px;
  position: sticky;
  top: 80px;
}
.admin-sidebar-title {
  font-weight: 600;
  font-size: 15px;
  padding: 4px 12px 12px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 8px;
}
.admin-nav-link {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  color: var(--text);
  font-size: 14px;
  font-weight: 500;
  transition: all 0.15s;
  margin-bottom: 2px;
}
.admin-nav-link:hover {
  background: var(--bg);
  color: var(--primary);
}
.admin-nav-link.active {
  background: var(--primary-light);
  color: var(--primary-dark);
}
.admin-nav-icon {
  width: 18px;
  text-align: center;
}
.admin-back {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}
.admin-content {
  flex: 1;
  min-width: 0;
}
@media (max-width: 768px) {
  .admin-layout {
    flex-direction: column;
  }
  .admin-sidebar {
    position: static;
    width: 100%;
  }
}
</style>
