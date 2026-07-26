/**
 * Hei Login - 开发者服务
 * 开发者注册（待审核）、登录（需已审核）、审核管理
 *
 * status: 0=待审核, 1=已通过, 2=已拒绝, 3=已禁用
 */

import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { queryOne, queryAll, execute, insert, table } from '../db/index.js';
import { encode } from '../utils/Jwt.js';
import { fail, ErrorCodes } from '../utils/Response.js';
import { verifyCode } from './verifyCodeService.js';
import config from '../config/index.js';

function cryptoRandom() {
  return crypto.randomBytes(16).toString('hex');
}

function hashPassword(password) {
  return bcrypt.hashSync(password, config.security.bcryptCost);
}

/**
 * 生成开发者双 Token
 */
function generateDeveloperTokenPair(developerId) {
  const now = Math.floor(Date.now() / 1000);
  return {
    access_token: encode({
      iss: config.jwt.issuer,
      sub: developerId,
      iat: now,
      exp: now + config.jwt.accessTtl,
      type: 'developer_access',
      jti: cryptoRandom(),
    }),
    refresh_token: encode({
      iss: config.jwt.issuer,
      sub: developerId,
      iat: now,
      exp: now + config.jwt.refreshTtl,
      type: 'developer_refresh',
      jti: cryptoRandom(),
    }),
    token_type: 'Bearer',
    expires_in: config.jwt.accessTtl,
  };
}

/**
 * 开发者注册（注册后进入待审核状态）
 * @param {object} params { email, qq, password, email_code }
 */
export async function register({ email, qq, password, email_code }) {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail.validation({ email: '邮箱格式不正确' });
  }
  if (!/^[1-9][0-9]{4,11}$/.test(qq || '')) {
    fail.validation({ qq: 'QQ号格式不正确（5-12位数字）' });
  }
  const pwdErr = passwordStrength(password);
  if (pwdErr) fail.validation({ password: pwdErr });
  if (!email_code) {
    fail.validation({ email_code: '请输入邮箱验证码' });
  }

  // 唯一性
  const existing = await queryOne(`SELECT id, status FROM ${table('developers')} WHERE email = ?`, [email]);
  if (existing) {
    // 已被拒绝，允许重新申请
    if (Number(existing.status) === 2) {
      // 重新申请时仍需校验新的验证码（防止旧验证码被复用）
      await verifyCode(email, email_code, 'developer_register');
      const hash = hashPassword(password);
      await execute(
        `UPDATE ${table('developers')}
         SET qq = ?, password_hash = ?, status = 0, reject_reason = NULL, reviewed_at = NULL, updated_at = NOW()
         WHERE id = ?`,
        [qq, hash, existing.id],
      );
      return { id: Number(existing.id), email, qq, status: 0 };
    }
    fail.validation({ email: '该邮箱已注册为开发者' });
  }
  if (await queryOne(`SELECT id FROM ${table('developers')} WHERE qq = ?`, [qq])) {
    fail.validation({ qq: '该QQ号已注册' });
  }

  // 校验邮箱验证码（成功会标记 used=1，防止重放）
  await verifyCode(email, email_code, 'developer_register');

  const hash = hashPassword(password);
  const developerId = await insert(
    `INSERT INTO ${table('developers')} (email, qq, password_hash, status, created_at, updated_at)
     VALUES (?, ?, ?, 0, NOW(), NOW())`,
    [email, qq, hash],
  );

  return { id: developerId, email, qq, status: 0 };
}

function passwordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) return '密码至少8位，需包含大小写字母和数字';
  if (!/[A-Z]/.test(password)) return '密码至少8位，需包含大小写字母和数字';
  if (!/[a-z]/.test(password)) return '密码至少8位，需包含大小写字母和数字';
  if (!/\d/.test(password)) return '密码至少8位，需包含大小写字母和数字';
  return null;
}

/**
 * 开发者登录（仅 status=1 可登录）
 */
export async function login(email, password, meta = {}) {
  if (!email || !password) fail.validation({ account: '邮箱和密码不能为空' });

  const developer = await queryOne(`SELECT * FROM ${table('developers')} WHERE email = ?`, [email]);
  if (!developer || !(await bcrypt.compare(password, developer.password_hash))) {
    fail.error('邮箱或密码错误', 401, ErrorCodes.ACCOUNT_OR_PASSWORD_WRONG);
  }

  const status = Number(developer.status);
  if (status === 0) fail.error('您的开发者账号正在审核中，请耐心等待管理员审核', 403, ErrorCodes.ACCOUNT_LOCKED);
  if (status === 2) {
    const reason = developer.reject_reason ? '，原因：' + developer.reject_reason : '';
    fail.error('您的开发者申请已被拒绝' + reason + '，可修改资料后重新申请', 403, ErrorCodes.DEV_REJECTED);
  }
  if (status === 3) fail.error('您的开发者账号已被禁用，如有疑问请联系管理员', 403, ErrorCodes.DEV_DISABLED);
  if (status !== 1) fail.error('账号状态异常', 403, ErrorCodes.DEV_STATUS_ABNORMAL);

  await execute(
    `UPDATE ${table('developers')} SET last_login_at = NOW(), last_login_ip = ? WHERE id = ?`,
    [meta.ip || null, developer.id],
  );

  return {
    developer: {
      id: Number(developer.id),
      email: developer.email,
      qq: developer.qq,
      role: developer.role || 'developer',
    },
    token: generateDeveloperTokenPair(Number(developer.id)),
  };
}

/**
 * 根据 ID 获取开发者信息
 */
export async function getById(id) {
  const dev = await queryOne(
    `SELECT id, email, qq, status, role, reject_reason, reviewed_at, last_login_at, created_at FROM ${table('developers')} WHERE id = ?`,
    [id],
  );
  return dev || null;
}

/**
 * 列出所有开发者（后台审核用）
 */
export async function listAll(page = 1, pageSize = 50, status = null) {
  page = Math.max(1, Number(page) || 1);
  pageSize = Math.max(1, Math.min(200, Number(pageSize) || 50));
  const offset = (page - 1) * pageSize;

  let where = '';
  const params = [];
  if (status !== null && status !== '' && status !== undefined) {
    where = 'WHERE status = ?';
    params.push(Number(status));
  }

  const totalRow = await queryOne(`SELECT COUNT(*) AS cnt FROM ${table('developers')} ${where}`, params);
  const rows = await queryAll(
    `SELECT id, email, qq, status, role, reject_reason, reviewed_at, last_login_at, last_login_ip, created_at
     FROM ${table('developers')} ${where}
     ORDER BY (status = 0) DESC, created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );

  return { list: rows, total: Number(totalRow.cnt), page, page_size: pageSize };
}

/**
 * 审核通过
 */
export async function approve(id, reviewerId) {
  const dev = await getById(id);
  if (!dev) fail.notFound('开发者不存在');
  if (Number(dev.status) === 1) fail.error('该开发者已通过审核', 400, ErrorCodes.GENERIC);
  await execute(
    `UPDATE ${table('developers')}
     SET status = 1, reject_reason = NULL, reviewed_at = NOW(), reviewed_by = ?, updated_at = NOW()
     WHERE id = ?`,
    [reviewerId, id],
  );
}

/**
 * 审核拒绝
 */
export async function reject(id, reviewerId, reason = '') {
  const dev = await getById(id);
  if (!dev) fail.notFound('开发者不存在');
  if (Number(dev.status) === 2) fail.error('该开发者已被拒绝', 400, ErrorCodes.GENERIC);
  await execute(
    `UPDATE ${table('developers')}
     SET status = 2, reject_reason = ?, reviewed_at = NOW(), reviewed_by = ?, updated_at = NOW()
     WHERE id = ?`,
    [reason || null, reviewerId, id],
  );
}

/**
 * 设置开发者角色
 * @param {number} id 目标开发者ID
 * @param {string} role developer | admin | super_admin
 * @param {number} operatorId 操作人ID
 */
export async function setRole(id, role, operatorId) {
  if (!['developer', 'admin', 'super_admin'].includes(role)) {
    fail.validation({ role: '角色取值非法' });
  }
  const dev = await getById(id);
  if (!dev) fail.notFound('开发者不存在');
  if (Number(dev.status) !== 1) {
    fail.error('仅可对已通过审核的开发者设置角色', 400, ErrorCodes.DEV_STATUS_ABNORMAL);
  }
  await execute(
    `UPDATE ${table('developers')}
     SET role = ?, reviewed_by = ?, updated_at = NOW()
     WHERE id = ?`,
    [role, operatorId, id],
  );
}

export function statusText(status) {
  return { 0: '待审核', 1: '已通过', 2: '已拒绝', 3: '已禁用' }[Number(status)] || '未知';
}

export default {
  register,
  login,
  getById,
  listAll,
  approve,
  reject,
  setRole,
  statusText,
};
