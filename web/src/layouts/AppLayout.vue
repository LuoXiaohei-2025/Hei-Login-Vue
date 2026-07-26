<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useUserStore } from '@/stores/user';
import { useDeveloperStore } from '@/stores/developer';

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
const developerStore = useDeveloperStore();

const mobileMenuOpen = ref(false);
const siteName = ref('Hei Login');

const navMenus = computed(() => [
  { name: 'home', label: '首页', to: '/' },
  { name: 'dashboard', label: '控制台', to: '/dashboard', show: userStore.isLoggedIn },
  { name: 'apps', label: '应用管理', to: '/apps', show: userStore.isLoggedIn },
  { name: 'help', label: '帮助文档', to: '/help' },
  { name: 'docs', label: '开发者文档', to: '/docs', show: developerStore.isLoggedIn },
]);

const visibleMenus = computed(() => navMenus.value.filter((m) => m.show !== false));

const isActive = (name, to) => {
  if (to === '/') return route.path === '/';
  return route.path.startsWith(to);
};

async function handleUserLogout() {
  await userStore.logout();
  router.push('/');
}

function goLogin() {
  router.push('/login');
}
function goRegister() {
  router.push('/register');
}

function toggleMobileMenu() {
  mobileMenuOpen.value = !mobileMenuOpen.value;
}

function closeMobileMenu() {
  mobileMenuOpen.value = false;
}

// 头像占位（取昵称首字母）
const avatarText = computed(() => {
  const name = userStore.nickname || userStore.username || 'U';
  return name.charAt(0).toUpperCase();
});

const currentYear = new Date().getFullYear();

onMounted(() => {
  // 若 store 中尚无用户信息但已登录，则拉取
  if (userStore.isLoggedIn && !userStore.user) {
    userStore.fetchMe().catch(() => {});
  }
  if (developerStore.isLoggedIn && !developerStore.devInfo) {
    developerStore.fetchMe().catch(() => {});
  }
});
</script>

<template>
  <div class="app-layout">
    <header class="app-header">
      <div class="container header-inner">
        <router-link to="/" class="logo" @click="closeMobileMenu">
          <span class="logo-badge">H</span>
          <span class="logo-text">{{ siteName }}</span>
        </router-link>

        <nav class="nav-menu" :class="{ open: mobileMenuOpen }">
          <router-link
            v-for="m in visibleMenus"
            :key="m.name"
            :to="m.to"
            class="nav-link"
            :class="{ active: isActive(m.name, m.to) }"
            @click="closeMobileMenu"
          >{{ m.label }}</router-link>
        </nav>

        <div class="header-actions">
          <template v-if="userStore.isLoggedIn">
            <div class="user-block">
              <div class="user-avatar">{{ avatarText }}</div>
              <span class="user-name hide-mobile">{{ userStore.nickname || userStore.username }}</span>
              <button class="btn btn-secondary btn-sm" @click="handleUserLogout">退出</button>
            </div>
          </template>
          <template v-else>
            <button class="btn btn-secondary btn-sm" @click="goLogin">登录</button>
            <button class="btn btn-primary btn-sm hide-mobile" @click="goRegister">注册</button>
          </template>

          <button class="menu-toggle" @click="toggleMobileMenu" aria-label="菜单">
            <span></span><span></span><span></span>
          </button>
        </div>
      </div>
    </header>

    <main class="app-main">
      <router-view />
    </main>

    <footer class="app-footer">
      <div class="container footer-inner">
        <div class="footer-left">
          <span>&copy; {{ currentYear }} {{ siteName }} · 统一账号通行证平台</span>
        </div>
        <div class="footer-right">
          <router-link to="/help">帮助文档</router-link>
          <router-link to="/developer/login">开发者中心</router-link>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.app-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: var(--bg-white);
  border-bottom: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
}

.header-inner {
  display: flex;
  align-items: center;
  height: var(--header-height);
  gap: 24px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--text);
  font-weight: 700;
  font-size: 18px;
  flex-shrink: 0;
}
.logo:hover {
  color: var(--text);
}

.logo-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: var(--primary);
  color: #fff;
  border-radius: 8px;
  font-size: 18px;
  font-weight: 700;
}

.nav-menu {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
}

.nav-link {
  padding: 8px 14px;
  color: var(--text);
  border-radius: var(--radius-sm);
  font-weight: 500;
  font-size: 14px;
  transition: all 0.2s;
}
.nav-link:hover {
  background: var(--bg);
  color: var(--primary);
}
.nav-link.active {
  color: var(--primary);
  background: var(--primary-light);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.user-block {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--primary);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 14px;
}

.user-name {
  font-weight: 500;
  color: var(--text);
}

.menu-toggle {
  display: none;
  flex-direction: column;
  justify-content: space-between;
  width: 24px;
  height: 18px;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
}
.menu-toggle span {
  display: block;
  height: 2px;
  width: 100%;
  background: var(--text);
  border-radius: 1px;
}

.app-main {
  flex: 1;
}

.app-footer {
  background: var(--bg-white);
  border-top: 1px solid var(--border);
  padding: 20px 0;
  margin-top: 40px;
}

.footer-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  color: var(--text-light);
  font-size: 13px;
}

.footer-right {
  display: flex;
  gap: 18px;
}
.footer-right a {
  color: var(--text-light);
}
.footer-right a:hover {
  color: var(--primary);
}

@media (max-width: 768px) {
  .header-inner {
    gap: 12px;
  }
  .menu-toggle {
    display: flex;
  }
  .nav-menu {
    position: absolute;
    top: var(--header-height);
    left: 0;
    right: 0;
    flex-direction: column;
    background: var(--bg-white);
    border-bottom: 1px solid var(--border);
    padding: 10px 16px;
    gap: 4px;
    box-shadow: var(--shadow-md);
    transform: translateY(-100%);
    opacity: 0;
    pointer-events: none;
    transition: all 0.25s;
  }
  .nav-menu.open {
    transform: translateY(0);
    opacity: 1;
    pointer-events: auto;
  }
  .nav-link {
    width: 100%;
    padding: 12px 14px;
  }
}
</style>
