import request from './request.js';

/**
 * 黑名单公开查询 API
 */
export const blacklistApi = {
  /** 查询当前 IP / 账号是否被封禁 */
  getStatus() {
    return request.get('/blacklist/status');
  },
};

export default blacklistApi;
