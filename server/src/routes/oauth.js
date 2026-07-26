/**
 * Hei Login - OAuth2.0 路由
 * 前缀: /api/v1/oauth
 */

import express from 'express';
import { auth } from '../middleware/auth.js';
import blacklistCheck from '../middleware/blacklist.js';
import oauthController from '../controllers/oauthController.js';

const router = express.Router();

// 授权端点（需要用户登录，由 authController 通过 access token 鉴权）
router.get('/authorize', auth, blacklistCheck, oauthController.authorize);

// Token 端点（client_id / client_secret 在请求体中校验，无需用户 Token）
router.post('/token', blacklistCheck, oauthController.token);

// 撤销 Token (RFC 7009)
router.post('/revoke', oauthController.revoke);

// 用户信息端点（OpenID Connect 风格，使用 OAuth2 Access Token）
router.get('/userinfo', oauthController.userinfo);

// Token 内省 (RFC 7662)
router.post('/introspect', oauthController.introspect);

export default router;
