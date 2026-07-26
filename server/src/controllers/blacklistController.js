/**
 * Hei Login - 黑名单控制器（公开查询）
 */

import { Response } from '../utils/Response.js';
import blacklistService from '../services/blacklistService.js';
import { getClientIp } from '../middleware/blacklist.js';

/**
 * GET /api/v1/blacklist/status
 */
export async function status(req, res, next) {
  try {
    const clientIp = getClientIp(req);
    const ipBanned = await blacklistService.isIpBanned(clientIp);

    let userBanned = false;
    let userBanReason = null;
    if (req.userId) {
      userBanned = await blacklistService.isUserBanned(req.userId);
      if (userBanned) {
        userBanReason = await blacklistService.getBanReason('account', String(req.userId));
      }
    }

    return Response.success(res, {
      ip: clientIp,
      ip_banned: ipBanned,
      ip_reason: ipBanned ? await blacklistService.getBanReason('ip', clientIp) : null,
      user_id: req.userId || null,
      user_banned: userBanned,
      user_reason: userBanReason,
      banned: ipBanned || userBanned,
    });
  } catch (e) { return next(e); }
}

export default { status };
