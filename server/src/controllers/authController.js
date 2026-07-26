/**
 * Hei Login - 用户认证控制器
 */

import { Response, fail } from '../utils/Response.js';
import * as userService from '../services/userService.js';
import * as verifyCodeService from '../services/verifyCodeService.js';
import blacklistService from '../services/blacklistService.js';
import { getClientIp } from '../middleware/blacklist.js';
import config from '../config/index.js';

function meta(req) {
  return {
    ip: getClientIp(req),
    userAgent: req.headers['user-agent'] || null,
  };
}

/**
 * POST /api/v1/auth/send-code
 */
export async function sendCode(req, res, next) {
  try {
    const { email, purpose = 'register' } = req.body || {};
    if (!email) fail.validation({ email: '邮箱不能为空' });
    const result = await verifyCodeService.sendEmailCode(email, purpose);
    return Response.success(res, result, '验证码已发送');
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/auth/register
 */
export async function register(req, res, next) {
  try {
    const result = await userService.register(req.body || {});
    return Response.success(res, result, '注册成功', 201);
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/auth/login
 */
export async function login(req, res, next) {
  try {
    const result = await userService.login(req.body || {}, meta(req));
    return Response.success(res, result, '登录成功');
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/auth/refresh
 */
export async function refresh(req, res, next) {
  try {
    const { refresh_token } = req.body || {};
    if (!refresh_token) fail.validation({ refresh_token: 'Refresh Token 不能为空' });
    const result = await userService.refreshToken(refresh_token);
    return Response.success(res, result, 'Token 刷新成功');
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/auth/logout
 */
export async function logout(req, res, next) {
  try {
    // JWT 无状态，客户端自行删除 Token
    return Response.success(res, null, '退出成功');
  } catch (e) { return next(e); }
}

/**
 * GET /api/v1/auth/me
 */
export async function me(req, res, next) {
  try {
    const user = await userService.getCurrentUser(req.userId);
    return Response.success(res, user);
  } catch (e) { return next(e); }
}

/**
 * PUT /api/v1/auth/profile
 */
export async function updateProfile(req, res, next) {
  try {
    const result = await userService.updateProfile(req.userId, req.body || {});
    return Response.success(res, result, '更新成功');
  } catch (e) { return next(e); }
}

/**
 * PUT /api/v1/auth/password
 */
export async function changePassword(req, res, next) {
  try {
    const { old_password, new_password } = req.body || {};
    await userService.changePassword(req.userId, old_password || '', new_password || '');
    return Response.success(res, null, '密码修改成功');
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/auth/reset-password
 */
export async function resetPassword(req, res, next) {
  try {
    await userService.resetPassword(req.body || {});
    return Response.success(res, null, '密码重置成功');
  } catch (e) { return next(e); }
}

/**
 * GET /api/v1/health
 */
export async function health(req, res, next) {
  try {
    return Response.success(res, {
      status: 'ok',
      version: config.app.version,
      time: new Date().toISOString(),
    });
  } catch (e) { return next(e); }
}

/**
 * GET /api/v1/blacklist/status
 */
export async function blacklistStatus(req, res, next) {
  try {
    const clientIp = getClientIp(req);
    const ipBanned = await blacklistService.isIpBanned(clientIp);

    let userBanned = false;
    let userBanReason = null;
    if (req.userId) {
      userBanned = await blacklistService.isUserBanned(req.userId);
      if (userBanned) {
        userBanReason = await blacklistService.getBanReason('account', String(req.userId));
      }
    }

    return Response.success(res, {
      ip: clientIp,
      ip_banned: ipBanned,
      ip_reason: ipBanned ? await blacklistService.getBanReason('ip', clientIp) : null,
      user_id: req.userId || null,
      user_banned: userBanned,
      user_reason: userBanReason,
      banned: ipBanned || userBanned,
    });
  } catch (e) { return next(e); }
}

export default {
  sendCode, register, login, refresh, logout, me, updateProfile, changePassword, resetPassword,
  health, blacklistStatus,
};
