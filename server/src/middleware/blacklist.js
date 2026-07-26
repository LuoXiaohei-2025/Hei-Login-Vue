/**
 * Hei Login - 黑名单检查中间件
 * 检查当前 IP / 用户是否被封禁（支持 CIDR 匹配）
 */

import blacklistService from '../services/blacklistService.js';
import { fail } from '../utils/Response.js';

/**
 * 获取客户端真实 IP（穿透常见代理头）
 */
export function getClientIp(req) {
  const candidates = [
    req.headers['cf-connecting-ip'],
    req.headers['x-real-ip'],
    req.headers['x-forwarded-for'],
    req.headers['client-ip'],
    req.socket && req.socket.remoteAddress,
  ];
  for (const c of candidates) {
    if (!c) continue;
    const ip = String(c).split(',')[0].trim();
    if (ip) return ip;
  }
  return '0.0.0.0';
}

/**
 * 黑名单检查中间件：若 IP 被封禁则拒绝。
 * 用户级封禁在登录时检查。
 */
export async function blacklistCheck(req, res, next) {
  try {
    const ip = getClientIp(req);
    if (await blacklistService.isIpBanned(ip)) {
      const reason = await blacklistService.getBanReason('ip', ip);
      throw fail.forbidden(reason || '您的 IP 已被封禁');
    }
    // 已登录用户检查账户封禁
    if (req.userId) {
      if (await blacklistService.isUserBanned(req.userId)) {
        const reason = await blacklistService.getBanReason('account', String(req.userId));
        throw fail.forbidden(reason || '账号已被封禁');
      }
    }
  } catch (e) {
    // 业务错误（ApiError）必须抛出，不能吞掉
    if (e && e.name === 'ApiError') {
      return next(e);
    }
    // 其他异常（如 DB 表未创建）记录但不阻断主流程
    // eslint-disable-next-line no-console
    console.warn('[blacklistCheck] 检查异常，已放行:', e && e.message);
  }
  return next();
}

export default blacklistCheck;
