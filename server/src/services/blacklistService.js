/**
 * Hei Login - 黑名单服务
 * 支持封禁账户（user_id）和封禁 IP（IP/CIDR）
 * type: account | ip
 */

import { queryAll, queryOne, execute, insert, table } from '../db/index.js';
import { fail } from '../utils/Response.js';
import { isValidIpOrCidr, ipMatches } from '../utils/Cidr.js';

// 内存缓存：当前生效的黑名单
let cache = null;

function isEntryActive(row) {
  if (!row.expires_at) return true; // 永久封禁
  return new Date(row.expires_at).getTime() > Date.now();
}

async function getActiveEntries(type) {
  if (!cache) {
    cache = { account: [], ip: [] };
    try {
      const rows = await queryAll(`SELECT type, target, reason, expires_at FROM ${table('blacklist')}`);
      for (const row of rows) {
        if (isEntryActive(row)) {
          if (cache[row.type]) cache[row.type].push(row);
        }
      }
    } catch {
      cache = { account: [], ip: [] };
    }
  }
  return cache[type] || [];
}

/**
 * 添加黑名单条目（已存在则更新）
 */
export async function add(type, target, reason = null, expiresAt = null, createdBy = null) {
  type = String(type || '').toLowerCase();
  if (!['account', 'ip'].includes(type)) {
    fail.validation({ type: 'type 必须是 account 或 ip' });
  }
  target = String(target || '').trim();
  if (!target) fail.validation({ target: 'target 不能为空' });

  if (type === 'ip') {
    if (!isValidIpOrCidr(target)) {
      fail.validation({ target: 'IP 或 CIDR 格式不正确，例如 1.2.3.4 或 10.0.0.0/24' });
    }
    target = target.toLowerCase();
  } else {
    if (!/^\d+$/.test(target)) {
      fail.validation({ target: 'account 类型 target 必须是用户ID（数字）' });
    }
  }

  if (expiresAt) {
    const ts = new Date(expiresAt).getTime();
    if (Number.isNaN(ts) || ts <= Date.now()) {
      fail.validation({ expires_at: '过期时间格式不正确或已过期' });
    }
    expiresAt = new Date(expiresAt).toISOString().slice(0, 19).replace('T', ' ');
  } else {
    expiresAt = null;
  }

  const existing = await queryOne(`SELECT id FROM ${table('blacklist')} WHERE type = ? AND target = ?`, [type, target]);
  if (existing) {
    await execute(
      `UPDATE ${table('blacklist')} SET reason = ?, expires_at = ?, created_by = ?, updated_at = NOW() WHERE id = ?`,
      [reason, expiresAt, createdBy, existing.id],
    );
    cache = null;
    return Number(existing.id);
  }

  const id = await insert(
    `INSERT INTO ${table('blacklist')} (type, target, reason, expires_at, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
    [type, target, reason, expiresAt, createdBy],
  );
  cache = null;
  return id;
}

/**
 * 移除黑名单条目
 */
export async function remove(id) {
  const affected = await execute(`DELETE FROM ${table('blacklist')} WHERE id = ?`, [id]);
  cache = null;
  return affected > 0;
}

/**
 * 列出全部黑名单（分页）
 */
export async function list(page = 1, pageSize = 50, type = null) {
  page = Math.max(1, Number(page) || 1);
  pageSize = Math.max(1, Math.min(200, Number(pageSize) || 50));
  const offset = (page - 1) * pageSize;

  let where = '';
  const params = [];
  if (type) {
    where = 'WHERE type = ?';
    params.push(String(type).toLowerCase());
  }

  const totalRow = await queryOne(`SELECT COUNT(*) AS cnt FROM ${table('blacklist')} ${where}`, params);
  const rows = await queryAll(
    `SELECT * FROM ${table('blacklist')} ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );

  for (const row of rows) {
    row.is_active = isEntryActive(row);
    row.user_id = row.type === 'account' ? Number(row.target) : null;
  }

  return { list: rows, total: Number(totalRow.cnt), page, page_size: pageSize };
}

/**
 * 检查用户ID是否被封禁
 */
export async function isUserBanned(userId) {
  const entries = await getActiveEntries('account');
  const target = String(userId);
  return entries.some((e) => e.target === target);
}

/**
 * 检查IP是否被封禁（支持CIDR）
 */
export async function isIpBanned(ip) {
  if (!ip) return false;
  const entries = await getActiveEntries('ip');
  return entries.some((e) => ipMatches(ip, e.target));
}

export async function isBanned(type, target) {
  type = String(type).toLowerCase();
  if (type === 'ip') return isIpBanned(target);
  return isUserBanned(target);
}

/**
 * 获取封禁原因
 */
export async function getBanReason(type, target) {
  type = String(type).toLowerCase();
  const entries = await getActiveEntries(type === 'ip' ? 'ip' : 'account');
  if (type === 'ip') {
    for (const e of entries) {
      if (ipMatches(target, e.target)) return e.reason;
    }
    return null;
  }
  const t = String(target);
  for (const e of entries) {
    if (e.target === t) return e.reason;
  }
  return null;
}

export function resetCache() {
  cache = null;
}

export default { add, remove, list, isUserBanned, isIpBanned, isBanned, getBanReason, resetCache };
