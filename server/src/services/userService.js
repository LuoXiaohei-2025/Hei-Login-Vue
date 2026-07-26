/**
 * Hei Login - 用户服务
 * 注册、登录、Token刷新、资料更新、密码修改、找回密码
 */

import bcrypt from 'bcrypt';
import { queryOne, execute, insert, table } from '../db/index.js';
import { generateTokenPair, decode } from '../utils/Jwt.js';
import { fail, ErrorCodes } from '../utils/Response.js';
import { verifyCode } from './verifyCodeService.js';
import config from '../config/index.js';

const { security, jwt } = config;

/**
 * 密码强度校验，返回错误消息或 null
 */
export function validatePassword(password) {
  if (typeof password !== 'string' || password.length < security.passwordMinLength) {
    return `密码长度不能少于${security.passwordMinLength}位`;
  }
  if (security.passwordRequireUpper && !/[A-Z]/.test(password)) return '密码需要包含大写字母';
  if (security.passwordRequireLower && !/[a-z]/.test(password)) return '密码需要包含小写字母';
  if (security.passwordRequireDigit && !/\d/.test(password)) return '密码需要包含数字';
  return null;
}

function hashPassword(password) {
  return bcrypt.hashSync(password, security.bcryptCost);
}

function formatUser(user) {
  return {
    id: Number(user.id),
    username: user.username,
    email: user.email,
    nickname: user.nickname,
    avatar: user.avatar,
    status: Number(user.status),
    email_verified_at: user.email_verified_at,
    last_login_at: user.last_login_at,
    created_at: user.created_at,
  };
}

/**
 * 用户注册（需邮箱验证码）
 */
export async function register(data) {
  const errors = {};
  if (!data.username) errors.username = '用户名不能为空';
  if (!data.email) errors.email = '邮箱不能为空';
  if (!data.password) errors.password = '密码不能为空';
  if (!data.email_code) errors.email_code = '邮箱验证码不能为空';
  if (Object.keys(errors).length) fail.validation(errors);

  // 格式校验
  if (!/^[a-zA-Z0-9_]{3,50}$/.test(data.username)) {
    errors.username = '用户名仅允许3-50位字母、数字、下划线';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = '邮箱格式不正确';
  }
  const pwdErr = validatePassword(data.password);
  if (pwdErr) errors.password = pwdErr;

  // 唯一性
  if (await queryOne(`SELECT id FROM ${table('users')} WHERE username = ?`, [data.username])) {
    errors.username = '用户名已存在';
  }
  if (await queryOne(`SELECT id FROM ${table('users')} WHERE email = ?`, [data.email])) {
    errors.email = '邮箱已被注册';
  }
  if (Object.keys(errors).length) fail.validation(errors);

  // 验证邮箱验证码
  await verifyCode(data.email, data.email_code, 'register');

  // 创建用户
  const passwordHash = hashPassword(data.password);
  const userId = await insert(
    `INSERT INTO ${table('users')} (username, email, password_hash, nickname, email_verified_at, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, NOW(), 1, NOW(), NOW())`,
    [data.username, data.email, passwordHash, data.nickname || data.username],
  );

  return {
    user: formatUser(await queryOne(`SELECT * FROM ${table('users')} WHERE id = ?`, [userId])),
    token: generateTokenPair(userId),
  };
}

/**
 * 用户登录（支持用户名/邮箱，5次失败锁15分钟）
 */
export async function login(data, meta = {}) {
  const account = data.account || '';
  const password = data.password || '';
  if (!account || !password) {
    fail.validation({ account: '账号和密码不能为空' });
  }

  const user = await queryOne(
    `SELECT * FROM ${table('users')} WHERE (username = ? OR email = ?) AND status = 1`,
    [account, account],
  );
  if (!user) {
    fail.error('账号或密码错误', 401, ErrorCodes.ACCOUNT_OR_PASSWORD_WRONG);
  }

  // 检查锁定
  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    fail.error('账号已被锁定，请稍后再试', 403, ErrorCodes.ACCOUNT_LOCKED);
  }

  // 验证密码
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) {
    await handleLoginFailure(user);
    fail.error('账号或密码错误', 401, ErrorCodes.ACCOUNT_OR_PASSWORD_WRONG);
  }

  // 登录成功
  await handleLoginSuccess(user, meta);
  return {
    user: formatUser(user),
    token: generateTokenPair(Number(user.id)),
  };
}

async function handleLoginFailure(user) {
  const attempts = Number(user.login_attempts || 0) + 1;
  if (attempts >= security.maxLoginAttempts) {
    await execute(
      `UPDATE ${table('users')} SET login_attempts = ?, locked_until = DATE_ADD(NOW(), INTERVAL ? SECOND) WHERE id = ?`,
      [attempts, security.lockoutDuration, user.id],
    );
  } else {
    await execute(
      `UPDATE ${table('users')} SET login_attempts = ? WHERE id = ?`,
      [attempts, user.id],
    );
  }
}

async function handleLoginSuccess(user, meta) {
  await execute(
    `UPDATE ${table('users')} SET login_attempts = 0, locked_until = NULL, last_login_at = NOW(), last_login_ip = ?, updated_at = NOW() WHERE id = ?`,
    [meta.ip || null, user.id],
  );
  await insert(
    `INSERT INTO ${table('login_logs')} (user_id, ip, user_agent, success, message, created_at) VALUES (?, ?, ?, 1, '登录成功', NOW())`,
    [user.id, meta.ip || null, meta.userAgent || null],
  );
}

/**
 * 刷新 Token
 */
export async function refreshToken(refreshToken) {
  const payload = decode(refreshToken);
  if (!payload || payload.type !== 'refresh') {
    fail.unauthorized('Refresh Token 无效或已过期');
  }
  const user = await queryOne(
    `SELECT * FROM ${table('users')} WHERE id = ? AND status = 1`,
    [payload.sub],
  );
  if (!user) fail.unauthorized('用户不存在或已禁用');
  return generateTokenPair(Number(user.id));
}

/**
 * 获取当前用户信息
 */
export async function getCurrentUser(userId) {
  const user = await queryOne(`SELECT * FROM ${table('users')} WHERE id = ?`, [userId]);
  if (!user) fail.notFound('用户不存在');
  return formatUser(user);
}

/**
 * 更新用户资料（nickname / avatar）
 */
export async function updateProfile(userId, data) {
  const fields = [];
  const params = [];
  for (const f of ['nickname', 'avatar']) {
    if (data[f] !== undefined) {
      fields.push(`${f} = ?`);
      params.push(data[f]);
    }
  }
  if (!fields.length) fail.validation({ general: '没有需要更新的字段' });
  params.push(userId);
  await execute(
    `UPDATE ${table('users')} SET ${fields.join(', ')}, updated_at = NOW() WHERE id = ?`,
    params,
  );
  return getCurrentUser(userId);
}

/**
 * 修改密码
 */
export async function changePassword(userId, oldPassword, newPassword) {
  const user = await queryOne(`SELECT * FROM ${table('users')} WHERE id = ?`, [userId]);
  if (!user) fail.notFound('用户不存在');
  const ok = await bcrypt.compare(oldPassword, user.password_hash);
  if (!ok) fail.error('原密码错误', 400, ErrorCodes.OLD_PASSWORD_WRONG);
  const err = validatePassword(newPassword);
  if (err) fail.validation({ password: err });
  const hash = hashPassword(newPassword);
  await execute(
    `UPDATE ${table('users')} SET password_hash = ?, updated_at = NOW() WHERE id = ?`,
    [hash, userId],
  );
}

/**
 * 找回密码（通过邮箱验证码重置密码）
 */
export async function resetPassword(data) {
  const email = data.email || '';
  const code = data.email_code || '';
  const newPassword = data.new_password || '';
  const errors = {};
  if (!email) errors.email = '邮箱不能为空';
  if (!code) errors.email_code = '验证码不能为空';
  if (!newPassword) errors.new_password = '新密码不能为空';
  if (Object.keys(errors).length) fail.validation(errors);

  // 验证邮箱验证码
  await verifyCode(email, code, 'reset_password');

  const user = await queryOne(`SELECT * FROM ${table('users')} WHERE email = ? AND status = 1`, [email]);
  if (!user) fail.notFound('用户不存在或已禁用');

  const err = validatePassword(newPassword);
  if (err) fail.validation({ new_password: err });

  const hash = hashPassword(newPassword);
  await execute(
    `UPDATE ${table('users')} SET password_hash = ?, login_attempts = 0, locked_until = NULL, updated_at = NOW() WHERE id = ?`,
    [hash, user.id],
  );
}

export default {
  validatePassword,
  register,
  login,
  refreshToken,
  getCurrentUser,
  updateProfile,
  changePassword,
  resetPassword,
};
