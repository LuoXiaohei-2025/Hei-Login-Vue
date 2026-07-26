import request from './request.js';

/**
 * 管理后台 API（需开发者 Token + 已审核）
 */
const devRequest = (config) => request({ ...config, tokenType: 'developer' });

export const adminApi = {
  /* ============== 开发者审核 ============== */
  listDevelopers(params = {}) {
    return devRequest({ method: 'get', url: '/admin/developers', params });
  },
  approveDeveloper(id) {
    return devRequest({ method: 'post', url: `/admin/developers/${id}/approve` });
  },
  rejectDeveloper(id, reason = '') {
    return devRequest({ method: 'post', url: `/admin/developers/${id}/reject`, data: { reason } });
  },

  /* ============== 黑名单管理 ============== */
  listBlacklist(params = {}) {
    return devRequest({ method: 'get', url: '/admin/blacklist', params });
  },
  addBlacklist(data) {
    return devRequest({ method: 'post', url: '/admin/blacklist', data });
  },
  deleteBlacklist(id) {
    return devRequest({ method: 'delete', url: `/admin/blacklist/${id}` });
  },

  /* ============== 网站设置 ============== */
  getSettings() {
    return devRequest({ method: 'get', url: '/admin/settings' });
  },
  updateSettings(data) {
    return devRequest({ method: 'put', url: '/admin/settings', data });
  },

  /* ============== 文档管理 ============== */
  listDocs() {
    return devRequest({ method: 'get', url: '/admin/documents' });
  },
  createDoc(data) {
    return devRequest({ method: 'post', url: '/admin/documents', data });
  },
  updateDoc(id, data) {
    return devRequest({ method: 'put', url: `/admin/documents/${id}`, data });
  },
  deleteDoc(id) {
    return devRequest({ method: 'delete', url: `/admin/documents/${id}` });
  },
};

export default adminApi;
