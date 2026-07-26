/**
 * Hei Login - JWT 认证中间件
 *  - auth: 强制要求有效 Access Token
 *  - optionalAuth: 尝试解析 Token，失败不阻断
 *  - developerAuth: 要求开发者 Access Token（type=developer_access）
 */

import { decode } from '../utils/Jwt.js';
import { fail } from '../utils/Response.js';

function extractBearer(req) {
  const header = req.headers['authorization'] || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

/**
 * 强制用户认证（type=access）
 */
export function auth(req, res, next) {
  const token = extractBearer(req);
  if (!token) {
    return next(fail.unauthorized('缺少 Bearer Token'));
  }
  const payload = decode(token);
  if (!payload) {
    return next(fail.unauthorized('Token 无效或已过期'));
  }
  if (payload.type !== 'access') {
    return next(fail.unauthorized('Token 类型错误，需要 Access Token'));
  }
  req.user = payload;
  req.userId = payload.sub;
  return next();
}

/**
 * 可选认证：有 Token 则解析，无 Token 或无效则跳过
 */
export function optionalAuth(req, res, next) {
  const token = extractBearer(req);
  if (token) {
    const payload = decode(token);
    if (payload && payload.type === 'access') {
      req.user = payload;
      req.userId = payload.sub;
    }
  }
  return next();
}

/**
 * 开发者认证（type=developer_access）
 */
export function developerAuth(req, res, next) {
  const token = extractBearer(req);
  if (!token) {
    return next(fail.unauthorized('缺少开发者 Bearer Token'));
  }
  const payload = decode(token);
  if (!payload) {
    return next(fail.unauthorized('Token 无效或已过期'));
  }
  if (payload.type !== 'developer_access') {
    return next(fail.unauthorized('需要开发者 Access Token'));
  }
  req.developer = payload;
  req.developerId = payload.sub;
  return next();
}

export default { auth, optionalAuth, developerAuth };
