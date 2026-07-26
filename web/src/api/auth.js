import request from './request.js';

/**
 * 用户认证 API
 */
export const authApi = {
  /** 发送邮箱验证码 purpose: register | reset_password | developer_register */
  sendCode(email, purpose = 'register') {
    return request.post('/auth/send-code', { email, purpose });
  },

  /** 用户注册 */
  register(data) {
    return request.post('/auth/register', data);
  },

  /** 用户登录（account 支持用户名/邮箱） */
  login(account, password) {
    return request.post('/auth/login', { account, password });
  },

  /** 刷新 Token */
  refresh(refreshToken) {
    return request.post('/auth/refresh', { refresh_token: refreshToken });
  },

  /** 退出登录（服务端无状态，仅清理本地） */
  logout() {
    return request.post('/auth/logout', {});
  },

  /** 获取当前登录用户信息 */
  me() {
    return request.get('/auth/me');
  },

  /** 更新个人资料（nickname / avatar） */
  updateProfile(data) {
    return request.put('/auth/profile', data);
  },

  /** 修改密码 */
  changePassword(oldPassword, newPassword) {
    return request.put('/auth/password', {
      old_password: oldPassword,
      new_password: newPassword,
    });
  },

  /** 找回密码（邮箱 + 验证码 + 新密码） */
  resetPassword(email, emailCode, newPassword) {
    return request.post('/auth/reset-password', {
      email,
      email_code: emailCode,
      new_password: newPassword,
    });
  },
};

export default authApi;
