/**
 * Hei Login - 应用管理控制器
 */

import { Response } from '../utils/Response.js';
import appService from '../services/appService.js';

/**
 * POST /api/v1/apps
 */
export async function create(req, res, next) {
  try {
    const result = await appService.create(req.userId, req.body || {});
    return Response.success(res, result, '应用创建成功', 201);
  } catch (e) { return next(e); }
}

/**
 * GET /api/v1/apps
 */
export async function list(req, res, next) {
  try {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.page_size) || 20;
    const result = await appService.list(req.userId, page, pageSize);
    return Response.success(res, result);
  } catch (e) { return next(e); }
}

/**
 * GET /api/v1/apps/:id
 */
export async function get(req, res, next) {
  try {
    const result = await appService.get(Number(req.params.id), req.userId);
    return Response.success(res, result);
  } catch (e) { return next(e); }
}

/**
 * PUT /api/v1/apps/:id
 */
export async function update(req, res, next) {
  try {
    const result = await appService.update(Number(req.params.id), req.userId, req.body || {});
    return Response.success(res, result, '更新成功');
  } catch (e) { return next(e); }
}

/**
 * DELETE /api/v1/apps/:id
 */
export async function remove(req, res, next) {
  try {
    await appService.remove(Number(req.params.id), req.userId);
    return Response.success(res, null, '删除成功');
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/apps/:id/reset-secret
 */
export async function resetSecret(req, res, next) {
  try {
    const result = await appService.resetSecret(Number(req.params.id), req.userId);
    return Response.success(res, result, '密钥重置成功');
  } catch (e) { return next(e); }
}

export default { create, list, get, update, remove, resetSecret };
