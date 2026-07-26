import { defineStore } from 'pinia';
import authApi from '@/api/auth.js';

/**
 * 用户状态管理
 * Token 持久化到 localStorage，刷新页面后仍保留登录态
 */
export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('access_token') || '',
    refreshToken: localStorage.getItem('refresh_token') || '',
    user: null,
    loading: false,
  }),

  getters: {
    isLoggedIn: (state) => !!state.token,
    username: (state) => state.user?.username || '',
    nickname: (state) => state.user?.nickname || state.user?.username || '',
    avatar: (state) => state.user?.avatar || '',
  },

  actions: {
    /**
     * 登录：调用 API，存储 token
     */
    async login(account, password) {
      const data = await authApi.login(account, password);
      this.token = data.token.access_token;
      this.refreshToken = data.token.refresh_token;
      localStorage.setItem('access_token', this.token);
      localStorage.setItem('refresh_token', this.refreshToken);
      this.user = data.user;
      return data;
    },

    /**
     * 获取当前用户信息
     */
    async fetchMe() {
      if (!this.token) return null;
      this.loading = true;
      try {
        this.user = await authApi.me();
        return this.user;
      } finally {
        this.loading = false;
      }
    },

    /**
     * 退出登录：调用接口 + 清理本地
     */
    async logout() {
      try {
        await authApi.logout();
      } catch {
        // 忽略退出接口错误，仍清理本地
      }
      this.clearLocal();
    },

    /**
     * 清理本地登录态
     */
    clearLocal() {
      this.token = '';
      this.refreshToken = '';
      this.user = null;
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
    },

    /**
     * 更新本地用户信息（修改资料后）
     */
    setUser(user) {
      this.user = user;
    },
  },
});
