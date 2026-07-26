/**
 * Hei Login - 开发者路由
 * 前缀: /api/v1/developer
 */

import express from 'express';
import { developerAuth } from '../middleware/auth.js';
import blacklistCheck from '../middleware/blacklist.js';
import developerController from '../controllers/developerController.js';

const router = express.Router();

// 公开接口
router.post('/register', blacklistCheck, developerController.register);
router.post('/login', blacklistCheck, developerController.login);

// 需要开发者登录
router.use(developerAuth, blacklistCheck);

router.get('/me', developerController.me);
router.post('/apps', developerController.createApp);
router.get('/apps', developerController.listApps);

export default router;
