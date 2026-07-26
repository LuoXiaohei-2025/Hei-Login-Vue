import { createRouter, createWebHistory } from 'vue-router';
import { useUserStore } from '@/stores/user';
import { useDeveloperStore } from '@/stores/developer';

const routes = [
  {
    path: '/',
    component: () => import('@/layouts/AppLayout.vue'),
    children: [
      { path: '', name: 'home', component: () => import('@/views/HomeView.vue') },
      { path: 'login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { public: true } },
      { path: 'register', name: 'register', component: () => import('@/views/RegisterView.vue'), meta: { public: true } },
      { path: 'forgot', name: 'forgot', component: () => import('@/views/ForgotView.vue'), meta: { public: true } },
      { path: 'dashboard', name: 'dashboard', component: () => import('@/views/DashboardView.vue'), meta: { requiresUser: true } },
      { path: 'apps', name: 'apps', component: () => import('@/views/AppsView.vue'), meta: { requiresUser: true } },
      { path: 'profile', name: 'profile', component: () => import('@/views/ProfileView.vue'), meta: { requiresUser: true } },
      { path: 'developer/login', name: 'developer-login', component: () => import('@/views/DeveloperLoginView.vue'), meta: { public: true } },
      { path: 'developer/register', name: 'developer-register', component: () => import('@/views/DeveloperRegisterView.vue'), meta: { public: true } },
      { path: 'docs', name: 'docs', component: () => import('@/views/DocsView.vue'), meta: { requiresDeveloper: true } },
      { path: 'help', name: 'help', component: () => import('@/views/HelpView.vue') },
      { path: 'help/:slug', name: 'help-detail', component: () => import('@/views/HelpDetailView.vue') },
      { path: 'admin/developers', name: 'admin-developers', component: () => import('@/views/AdminDevelopersView.vue'), meta: { requiresDeveloper: true } },
      { path: 'admin/blacklist', name: 'admin-blacklist', component: () => import('@/views/AdminBlacklistView.vue'), meta: { requiresDeveloper: true } },
      { path: 'admin/settings', name: 'admin-settings', component: () => import('@/views/AdminSettingsView.vue'), meta: { requiresDeveloper: true } },
      { path: 'admin/documents', name: 'admin-documents', component: () => import('@/views/AdminDocumentsView.vue'), meta: { requiresDeveloper: true } },
      { path: 'admin/documents/new', name: 'admin-doc-new', component: () => import('@/views/AdminDocEditView.vue'), meta: { requiresDeveloper: true } },
      { path: 'admin/documents/:id/edit', name: 'admin-doc-edit', component: () => import('@/views/AdminDocEditView.vue'), meta: { requiresDeveloper: true } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  },
});

// 全局前置守卫
router.beforeEach((to) => {
  const userStore = useUserStore();
  const developerStore = useDeveloperStore();

  // 需要用户登录
  if (to.meta.requiresUser && !userStore.isLoggedIn) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  // 需要开发者登录
  if (to.meta.requiresDeveloper && !developerStore.isLoggedIn) {
    return { name: 'developer-login', query: { redirect: to.fullPath } };
  }
  return true;
});

export default router;
