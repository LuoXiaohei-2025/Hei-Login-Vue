/**
 * Hei Login - 应用管理路由（用户）
 * 前缀: /api/v1/apps
 */

import express from 'express';
import { auth } from '../middleware/auth.js';
import blacklistCheck from '../middleware/blacklist.js';
import appController from '../controllers/appController.js';

const router = express.Router();

// 所有应用管理接口均需用户登录
router.use(auth, blacklistCheck);

router.post('/', appController.create);
router.get('/', appController.list);
router.get('/:id', appController.get);
router.put('/:id', appController.update);
router.delete('/:id', appController.remove);
router.post('/:id/reset-secret', appController.resetSecret);

export default router;
