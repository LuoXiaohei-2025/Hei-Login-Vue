/**
 * Hei Login - 应用入口
 *
 * 启动流程：
 *  1. 加载配置（config 会自动 dotenv .env）
 *  2. 注册全局中间件（helmet/cors/morgan/json 解析/日志）
 *  3. 安装状态判断：
 *     - 未安装（无 .install.lock）：仅暴露 /api/install 与 /api/install/status
 *     - 已安装：暴露全部业务路由（auth/oauth/apps/developer/blacklist/admin）+ 健康检查
 *  4. 监听端口（默认 3000）
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';

import config from './config/index.js';
import { errorHandler, notFound } from './middleware/error.js';
import installController from './controllers/installController.js';

// 路由
import installRouter from './routes/install.js';
import authRouter from './routes/auth.js';
import oauthRouter from './routes/oauth.js';
import appsRouter from './routes/apps.js';
import developerRouter from './routes/developer.js';
import blacklistRouter from './routes/blacklist.js';
import adminRouter from './routes/admin.js';
import authController from './controllers/authController.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const installed = installController.isInstalled();

const app = express();

// 信任代理，使 req.ip / x-forwarded-for 正确解析（黑名单 IP 判断依赖）
app.set('trust proxy', true);
// 禁用 X-Powered-By 头
app.disable('x-powered-by');

// ============== 全局中间件 ==============
app.use(helmet({
  // 允许 JSON API 跨域加载；按需调整
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));

// CORS
const corsOrigins = config.cors.origins
  ? String(config.cors.origins).split(',').map((s) => s.trim())
  : '*';
app.use(cors({
  origin: corsOrigins.includes('*') ? true : corsOrigins,
  methods: String(config.cors.methods || 'GET,POST,PUT,DELETE,OPTIONS').split(',').map((s) => s.trim()),
  allowedHeaders: String(config.cors.headers || 'Content-Type,Authorization').split(',').map((s) => s.trim()),
  credentials: false,
}));

// 请求日志
app.use(morgan(config.app.env === 'development' ? 'dev' : 'combined'));

// 请求体解析
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ============== 路由挂载 ==============

// 安装向导路由：始终可用（status 在已安装后仍可查询，install 在已安装后返回 400）
app.use('/api/install', installRouter);

if (!installed) {
  // 未安装：仅暴露 /api/install，其它业务接口一律返回 503
  app.use('/api', (req, res) => {
    return res.status(503).json({
      code: 50300,
      message: '系统尚未安装，请先调用 POST /api/install 完成安装',
      data: null,
    });
  });
} else {
  // 已安装：挂载全部业务路由
  app.get('/api/v1/health', authController.health);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/oauth', oauthRouter);
  app.use('/api/v1/apps', appsRouter);
  app.use('/api/v1/developer', developerRouter);
  app.use('/api/v1/blacklist', blacklistRouter);
  app.use('/api/v1/admin', adminRouter);
}

// ============== 兜底 404 & 错误处理 ==============
app.use(notFound);
app.use(errorHandler);

// ============== 启动监听 ==============
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

if (!installed) {
  // eslint-disable-next-line no-console
  console.warn('[Hei Login] 系统尚未安装，请通过 POST /api/install 完成安装向导');
} else {
  // eslint-disable-next-line no-console
  console.info(`[Hei Login] 系统已安装，正在启动服务...`);
}

const server = app.listen(PORT, HOST, () => {
  // eslint-disable-next-line no-console
  console.info(`[Hei Login] 服务已启动: http://${HOST}:${PORT} (env=${config.app.env})`);
});

// 优雅退出
function shutdown(signal) {
  // eslint-disable-next-line no-console
  console.info(`[Hei Login] 收到 ${signal}，正在关闭服务...`);
  server.close(() => {
    // eslint-disable-next-line no-console
    console.info('[Hei Login] 服务已关闭');
    process.exit(0);
  });
  // 兜底：5 秒后强制退出
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
