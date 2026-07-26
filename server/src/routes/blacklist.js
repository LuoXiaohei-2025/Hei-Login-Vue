/**
 * Hei Login - 黑名单路由（公开查询）
 * 前缀: /api/v1/blacklist
 */

import express from 'express';
import { optionalAuth } from '../middleware/auth.js';
import blacklistController from '../controllers/blacklistController.js';

const router = express.Router();

// 客户端主动查询当前 IP / 账号的封禁状态
// 可选认证：若携带 Token 则同时返回账户封禁状态
router.get('/status', optionalAuth, blacklistController.status);

export default router;
