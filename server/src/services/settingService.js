/**
 * Hei Login - 网站设置服务
 * 后台可编辑的站点配置，带内存缓存
 */

import { queryAll, queryOne, execute, table } from '../db/index.js';

const DEFAULTS = {
  site_name: 'Hei Login',
  site_title: 'Hei Login - 统一账号通行证平台',
  site_description: '一次登录，多平台通行。基于标准OAuth2.0协议，提供安全的用户认证、授权与应用管理能力。',
  site_logo_text: 'H',
  site_icp: '',
  site_footer: 'Powered by Hei Login',
};

let cache = null;

/**
 * 加载所有设置（合并默认值）
 */
export async function all() {
  if (cache) return cache;
  let rows = [];
  try {
    rows = await queryAll(`SELECT skey, svalue FROM ${table('settings')}`);
  } catch {
    rows = [];
  }
  const merged = { ...DEFAULTS };
  for (const row of rows) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, row.skey)) {
      merged[row.skey] = row.svalue;
    }
  }
  cache = merged;
  return merged;
}

export async function get(key, def = '') {
  const a = await all();
  return a[key] !== undefined ? a[key] : def;
}

/**
 * 批量更新设置
 */
export async function updateMany(data) {
  const allowed = Object.keys(DEFAULTS);
  for (const key of allowed) {
    if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
    const value = String(data[key] ?? '');
    const existing = await queryOne(`SELECT id FROM ${table('settings')} WHERE skey = ?`, [key]);
    if (existing) {
      await execute(`UPDATE ${table('settings')} SET svalue = ? WHERE skey = ?`, [value, key]);
    } else {
      await execute(`INSERT INTO ${table('settings')} (skey, svalue) VALUES (?, ?)`, [key, value]);
    }
  }
  cache = null;
}

export function resetCache() {
  cache = null;
}

export default { all, get, updateMany, resetCache };
