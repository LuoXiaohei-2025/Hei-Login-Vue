/**
 * Hei Login - 开发者控制器
 */

import { Response, fail } from '../utils/Response.js';
import * as developerService from '../services/developerService.js';
import appService from '../services/appService.js';
import { getClientIp } from '../middleware/blacklist.js';

/**
 * POST /api/v1/developer/register
 */
export async function register(req, res, next) {
  try {
    const { email, qq, password, email_code } = req.body || {};
    const result = await developerService.register({ email, qq, password, email_code });
    return Response.success(res, result, '注册成功，请等待管理员审核', 201);
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/developer/login
 */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const result = await developerService.login(email, password, {
      ip: getClientIp(req),
      userAgent: req.headers['user-agent'] || null,
    });
    return Response.success(res, result, '登录成功');
  } catch (e) { return next(e); }
}

/**
 * GET /api/v1/developer/me
 */
export async function me(req, res, next) {
  try {
    const dev = await developerService.getById(req.developerId);
    if (!dev) fail.notFound('开发者不存在');
    return Response.success(res, dev);
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/developer/apps  开发者创建应用（归属到开发者账号）
 */
export async function createApp(req, res, next) {
  try {
    // 开发者创建应用：归属到开发者本身。复用 applications 表，user_id 存开发者ID
    const result = await appService.create(req.developerId, req.body || {});
    return Response.success(res, result, '应用创建成功', 201);
  } catch (e) { return next(e); }
}

/**
 * GET /api/v1/developer/apps  开发者应用列表
 */
export async function listApps(req, res, next) {
  try {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.page_size) || 20;
    const result = await appService.list(req.developerId, page, pageSize);
    return Response.success(res, result);
  } catch (e) { return next(e); }
}

export default { register, login, me, createApp, listApps };
