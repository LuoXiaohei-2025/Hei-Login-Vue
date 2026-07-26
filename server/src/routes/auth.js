/**
 * Hei Login - 用户认证路由
 * 前缀: /api/v1/auth
 */

import express from 'express';
import { auth } from '../middleware/auth.js';
import blacklistCheck from '../middleware/blacklist.js';
import { rateLimit } from '../middleware/rateLimit.js';
import authController from '../controllers/authController.js';

const router = express.Router();

// 公开接口（含 IP 速率限制，防暴力破解与邮件轰炸）
router.post('/send-code', blacklistCheck, rateLimit({ max: 10, windowMs: 60 * 1000, key: 'send-code' }), authController.sendCode);
router.post('/register', blacklistCheck, rateLimit({ max: 10, windowMs: 60 * 1000, key: 'register' }), authController.register);
router.post('/login', blacklistCheck, rateLimit({ max: 15, windowMs: 60 * 1000, key: 'login' }), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.post('/reset-password', blacklistCheck, rateLimit({ max: 10, windowMs: 60 * 1000, key: 'reset-pwd' }), authController.resetPassword);

// 需要登录的接口
router.get('/me', auth, blacklistCheck, authController.me);
router.put('/profile', auth, blacklistCheck, authController.updateProfile);
router.put('/password', auth, blacklistCheck, authController.changePassword);

export default router;
