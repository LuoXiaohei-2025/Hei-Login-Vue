import { defineStore } from 'pinia';
import developerApi from '@/api/developer.js';

/**
 * 开发者状态管理
 */
export const useDeveloperStore = defineStore('developer', {
  state: () => ({
    devToken: localStorage.getItem('dev_access_token') || '',
    devRefreshToken: localStorage.getItem('dev_refresh_token') || '',
    devInfo: null,
    loading: false,
  }),

  getters: {
    isLoggedIn: (state) => !!state.devToken,
    email: (state) => state.devInfo?.email || '',
    qq: (state) => state.devInfo?.qq || '',
    isApproved: (state) => Number(state.devInfo?.status) === 1,
  },

  actions: {
    /**
     * 开发者登录
     */
    async login(email, password) {
      const data = await developerApi.login(email, password);
      this.devToken = data.token.access_token;
      this.devRefreshToken = data.token.refresh_token;
      localStorage.setItem('dev_access_token', this.devToken);
      localStorage.setItem('dev_refresh_token', this.devRefreshToken);
      // 登录返回的 developer 信息较精简，再拉取完整信息
      this.devInfo = { ...data.developer, status: 1 };
      try {
        await this.fetchMe();
      } catch {
        // 忽略
      }
      return data;
    },

    /**
     * 获取当前开发者信息
     */
    async fetchMe() {
      if (!this.devToken) return null;
      this.loading = true;
      try {
        this.devInfo = await developerApi.me();
        return this.devInfo;
      } finally {
        this.loading = false;
      }
    },

    /**
     * 退出登录
     */
    async logout() {
      this.clearLocal();
    },

    /**
     * 清理本地登录态
     */
    clearLocal() {
      this.devToken = '';
      this.devRefreshToken = '';
      this.devInfo = null;
      localStorage.removeItem('dev_access_token');
      localStorage.removeItem('dev_refresh_token');
    },
  },
});
