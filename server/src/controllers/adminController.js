/**
 * Hei Login - 管理后台控制器
 * 需开发者登录 + 已审核（status=1），并按 role 分级鉴权
 *
 * 角色层级（数值越大权限越高）：
 *   developer  (0) 普通开发者：仅可访问自身应用/资料，不可进入后台
 *   admin      (1) 管理员：黑名单 / 设置查看 / 文档管理
 *   super_admin(2) 超级管理员：开发者审核 / 角色分配 / 站点设置修改
 */

import { Response, fail, ErrorCodes } from '../utils/Response.js';
import * as developerService from '../services/developerService.js';
import blacklistService from '../services/blacklistService.js';
import * as settingService from '../services/settingService.js';
import * as documentService from '../services/documentService.js';

const ROLE_LEVELS = { developer: 0, admin: 1, super_admin: 2 };

/**
 * 包装器：确保当前开发者已通过审核且具备所需角色
 * @param {object} req 请求对象
 * @param {string} requiredRole 需要的最低角色：admin | super_admin
 */
async function requireApproved(req, requiredRole = 'admin') {
  const dev = await developerService.getById(req.developerId);
  if (!dev) fail.unauthorized('开发者不存在');
  if (Number(dev.status) !== 1) {
    fail.error('开发者账号未通过审核，无权访问后台', 403, ErrorCodes.DEV_STATUS_ABNORMAL);
  }
  const userLevel = ROLE_LEVELS[dev.role] ?? 0;
  const requiredLevel = ROLE_LEVELS[requiredRole] ?? 1;
  if (userLevel < requiredLevel) {
    fail.forbidden('权限不足，无法执行此操作');
  }
  return dev;
}

/* ============== 开发者审核（super_admin） ============== */

export async function listDevelopers(req, res, next) {
  try {
    await requireApproved(req, 'super_admin');
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.page_size) || 50;
    const status = req.query.status !== undefined && req.query.status !== ''
      ? Number(req.query.status) : null;
    const result = await developerService.listAll(page, pageSize, status);
    return Response.success(res, result);
  } catch (e) { return next(e); }
}

export async function approveDeveloper(req, res, next) {
  try {
    await requireApproved(req, 'super_admin');
    await developerService.approve(Number(req.params.id), req.developerId);
    return Response.success(res, null, '审核通过');
  } catch (e) { return next(e); }
}

export async function rejectDeveloper(req, res, next) {
  try {
    await requireApproved(req, 'super_admin');
    const reason = (req.body && req.body.reason) || '';
    await developerService.reject(Number(req.params.id), req.developerId, reason);
    return Response.success(res, null, '已拒绝');
  } catch (e) { return next(e); }
}

/**
 * 设置开发者角色（仅 super_admin，且不能改自己的角色以防自降后无人可管理）
 * POST /api/v1/admin/developers/:id/role  body: { role: 'admin' | 'super_admin' | 'developer' }
 */
export async function setDeveloperRole(req, res, next) {
  try {
    const dev = await requireApproved(req, 'super_admin');
    const targetId = Number(req.params.id);
    const role = (req.body && req.body.role) || '';
    if (!['developer', 'admin', 'super_admin'].includes(role)) {
      fail.validation({ role: '角色取值非法' });
    }
    if (targetId === Number(dev.id)) {
      fail.error('不能修改自己的角色', 400, ErrorCodes.GENERIC);
    }
    await developerService.setRole(targetId, role, req.developerId);
    const updated = await developerService.getById(targetId);
    return Response.success(res, updated, '角色已更新');
  } catch (e) { return next(e); }
}

/* ============== 黑名单管理（admin） ============== */

export async function listBlacklist(req, res, next) {
  try {
    await requireApproved(req, 'admin');
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.page_size) || 50;
    const type = req.query.type || null;
    const result = await blacklistService.list(page, pageSize, type);
    return Response.success(res, result);
  } catch (e) { return next(e); }
}

export async function addBlacklist(req, res, next) {
  try {
    await requireApproved(req, 'admin');
    const { type, target, reason, expires_at } = req.body || {};
    const id = await blacklistService.add(type, target, reason || null, expires_at || null, req.developerId);
    return Response.success(res, { id }, '添加成功', 201);
  } catch (e) { return next(e); }
}

export async function deleteBlacklist(req, res, next) {
  try {
    await requireApproved(req, 'admin');
    await blacklistService.remove(Number(req.params.id));
    return Response.success(res, null, '删除成功');
  } catch (e) { return next(e); }
}

/* ============== 网站设置 ============== */

export async function getSettings(req, res, next) {
  try {
    await requireApproved(req, 'admin');
    const settings = await settingService.all();
    return Response.success(res, settings);
  } catch (e) { return next(e); }
}

export async function updateSettings(req, res, next) {
  try {
    await requireApproved(req, 'super_admin');
    await settingService.updateMany(req.body || {});
    const settings = await settingService.all();
    return Response.success(res, settings, '更新成功');
  } catch (e) { return next(e); }
}

/* ============== 文档管理（admin） ============== */

export async function listDocuments(req, res, next) {
  try {
    await requireApproved(req, 'admin');
    const docs = await documentService.listAll();
    return Response.success(res, { list: docs });
  } catch (e) { return next(e); }
}

export async function createDocument(req, res, next) {
  try {
    await requireApproved(req, 'admin');
    const id = await documentService.create(req.body || {});
    const doc = await documentService.getById(id);
    return Response.success(res, doc, '创建成功', 201);
  } catch (e) { return next(e); }
}

export async function updateDocument(req, res, next) {
  try {
    await requireApproved(req, 'admin');
    await documentService.update(Number(req.params.id), req.body || {});
    const doc = await documentService.getById(Number(req.params.id));
    return Response.success(res, doc, '更新成功');
  } catch (e) { return next(e); }
}

export async function deleteDocument(req, res, next) {
  try {
    await requireApproved(req, 'admin');
    await documentService.remove(Number(req.params.id));
    return Response.success(res, null, '删除成功');
  } catch (e) { return next(e); }
}

export default {
  listDevelopers, approveDeveloper, rejectDeveloper, setDeveloperRole,
  listBlacklist, addBlacklist, deleteBlacklist,
  getSettings, updateSettings,
  listDocuments, createDocument, updateDocument, deleteDocument,
};
