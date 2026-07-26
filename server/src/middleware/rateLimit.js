/**
 * Hei Login - 内存级 IP 速率限制中间件
 * 用于防暴力破解、密码喷洒、邮件轰炸等
 *
 * 注意：单实例内存方案，多实例部署应替换为 Redis 共享存储
 */
import { fail } from '../utils/Response.js';
import { getClientIp } from './blacklist.js';

const buckets = new Map();

/**
 * 清理过期记录（每 5 分钟触发一次）
 */
let lastCleanup = Date.now();
function maybeCleanup(now, windowMs) {
  if (now - lastCleanup < 5 * 60 * 1000) return;
  lastCleanup = now;
  for (const [key, rec] of buckets) {
    if (now - rec.windowStart > windowMs) buckets.delete(key);
  }
}

/**
 * 创建速率限制中间件
 * @param {object} opts
 * @param {number} opts.max       窗口内最大请求数
 * @param {number} opts.windowMs  窗口大小（毫秒）
 * @param {string} opts.key       限流维度标识（用于区分不同接口的桶）
 */
export function rateLimit({ max, windowMs, key = 'default' }) {
  return (req, res, next) => {
    const now = Date.now();
    maybeCleanup(now, windowMs);

    const ip = getClientIp(req);
    const bucketKey = `${key}:${ip}`;
    let rec = buckets.get(bucketKey);

    if (!rec || now - rec.windowStart >= windowMs) {
      rec = { windowStart: now, count: 0 };
      buckets.set(bucketKey, rec);
    }
    rec.count += 1;

    if (rec.count > max) {
      const retryAfter = Math.ceil((rec.windowStart + windowMs - now) / 1000);
      res.set('Retry-After', String(retryAfter));
      return next(fail.error('请求过于频繁，请稍后再试', 429, 42901));
    }
    next();
  };
}

export default rateLimit;
