import request from './request.js';

/**
 * 用户 OAuth 应用管理 API
 */
export const appsApi = {
  /** 应用列表 */
  list(page = 1, pageSize = 20) {
    return request.get('/apps', { params: { page, page_size: pageSize } });
  },

  /** 应用详情 */
  get(id) {
    return request.get(`/apps/${id}`);
  },

  /** 创建应用 */
  create(data) {
    return request.post('/apps', data);
  },

  /** 更新应用 */
  update(id, data) {
    return request.put(`/apps/${id}`, data);
  },

  /** 删除应用 */
  remove(id) {
    return request.delete(`/apps/${id}`);
  },

  /** 重置应用密钥 */
  resetSecret(id) {
    return request.post(`/apps/${id}/reset-secret`);
  },
};

export default appsApi;
