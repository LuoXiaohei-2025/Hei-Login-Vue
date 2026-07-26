/**
 * Hei Login - 安装向导路由
 * 前缀: /api/install
 * 仅在未安装时（无 .install.lock）可用；已安装后仅 status 端点可查
 */

import express from 'express';
import installController from '../controllers/installController.js';

const router = express.Router();

/**
 * GET /api/install/status - 查询安装状态
 */
router.get('/status', (req, res) => {
  return res.json({
    code: 0,
    message: 'ok',
    data: {
      installed: installController.isInstalled(),
    },
  });
});

/**
 * POST /api/install - 执行安装
 * Body 参数：db_host, db_port, db_name, db_user, db_pass, db_prefix,
 *           smtp_host, smtp_port, smtp_user, smtp_pass, smtp_secure,
 *           admin_user, admin_email, admin_pass
 */
router.post('/', async (req, res, next) => {
  try {
    const result = await installController.install(req.body || {});
    return res.status(result.httpCode).json(result.body);
  } catch (e) {
    return next(e);
  }
});

export default router;
