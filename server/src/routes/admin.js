/**
 * Hei Login - 管理后台路由
 * 前缀: /api/v1/admin
 * 所有接口需开发者登录 + 已审核（status=1），由 adminController.requireApproved 内部按 role 分级校验
 */

import express from 'express';
import { developerAuth } from '../middleware/auth.js';
import blacklistCheck from '../middleware/blacklist.js';
import adminController from '../controllers/adminController.js';

const router = express.Router();

// 所有后台接口均需开发者登录
router.use(developerAuth, blacklistCheck);

/* ============== 开发者审核（super_admin） ============== */
router.get('/developers', adminController.listDevelopers);
router.post('/developers/:id/approve', adminController.approveDeveloper);
router.post('/developers/:id/reject', adminController.rejectDeveloper);
router.post('/developers/:id/role', adminController.setDeveloperRole);

/* ============== 黑名单管理（admin） ============== */
router.get('/blacklist', adminController.listBlacklist);
router.post('/blacklist', adminController.addBlacklist);
router.delete('/blacklist/:id', adminController.deleteBlacklist);

/* ============== 网站设置 ============== */
router.get('/settings', adminController.getSettings);
router.put('/settings', adminController.updateSettings);

/* ============== 文档管理（admin） ============== */
router.get('/documents', adminController.listDocuments);
router.post('/documents', adminController.createDocument);
router.put('/documents/:id', adminController.updateDocument);
router.delete('/documents/:id', adminController.deleteDocument);

export default router;
