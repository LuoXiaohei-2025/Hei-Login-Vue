import request from './request.js';

/**
 * 开发者 API（调用时使用开发者 Token）
 * 通过 config.tokenType = 'developer' 让请求拦截器携带 dev_access_token
 */
const devRequest = (config) => request({ ...config, tokenType: 'developer' });

export const developerApi = {
  /** 开发者注册（邮箱 + QQ + 密码 + 邮箱验证码） */
  register(data) {
    return request.post('/developer/register', data);
  },

  /** 开发者登录 */
  login(email, password) {
    return request.post('/developer/login', { email, password });
  },

  /** 获取当前开发者信息 */
  me() {
    return devRequest({ method: 'get', url: '/developer/me' });
  },

  /** 开发者应用列表 */
  listApps(page = 1, pageSize = 20) {
    return devRequest({
      method: 'get',
      url: '/developer/apps',
      params: { page, page_size: pageSize },
    });
  },

  /** 开发者创建应用 */
  createApp(data) {
    return devRequest({ method: 'post', url: '/developer/apps', data });
  },
};

export default developerApi;
