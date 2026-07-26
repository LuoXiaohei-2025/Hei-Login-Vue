/**
 * Hei Login - 验证码服务
 * 注册用纯数字验证码，找回密码用数字+字母混合验证码
 * 有效期 10 分钟，60 秒内不可重复发送，最多 5 次验证尝试
 */

import crypto from 'crypto';
import { queryOne, insert, execute, table } from '../db/index.js';
import { fail, ErrorCodes } from '../utils/Response.js';
import { sendVerificationCode } from '../utils/Mailer.js';
import config from '../config/index.js';

const { ttl, sendInterval, maxAttempts, length } = config.verifyCode;

/**
 * 生成纯数字验证码（注册用）
 */
function generateNumericCode() {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += crypto.randomInt(0, 10).toString();
  }
  return code;
}

/**
 * 生成数字+字母混合验证码（找回密码用，去掉易混淆字符）
 */
function generateAlphanumericCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < length; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code;
}

/**
 * 发送邮箱验证码
 */
export async function sendEmailCode(email, purpose = 'register') {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail.validation({ email: '邮箱格式不正确' });
  }

  // 防刷：60 秒内不可重复发送
  const recent = await queryOne(
    `SELECT * FROM ${table('verify_codes')}
     WHERE email = ? AND purpose = ? AND created_at > DATE_SUB(NOW(), INTERVAL ? SECOND)
     ORDER BY created_at DESC LIMIT 1`,
    [email, purpose, sendInterval],
  );
  if (recent) {
    const wait = sendInterval - Math.floor((Date.now() - new Date(recent.created_at).getTime()) / 1000);
    fail.error(`请${wait > 0 ? wait : sendInterval}秒后再试`, 429, ErrorCodes.RATE_LIMIT);
  }

  // 业务校验
  if (purpose === 'register') {
    const exists = await queryOne(`SELECT id FROM ${table('users')} WHERE email = ?`, [email]);
    if (exists) fail.validation({ email: '该邮箱已被注册' });
  } else if (purpose === 'reset_password') {
    const exists = await queryOne(`SELECT id FROM ${table('users')} WHERE email = ? AND status = 1`, [email]);
    if (!exists) fail.validation({ email: '该邮箱未注册或账号已禁用' });
  } else if (purpose === 'developer_register') {
    const exists = await queryOne(`SELECT id FROM ${table('developers')} WHERE email = ?`, [email]);
    if (exists) fail.validation({ email: '该邮箱已注册为开发者' });
  }

  // 生成验证码：找回密码用混合码，其它用纯数字
  const code = purpose === 'reset_password'
    ? generateAlphanumericCode()
    : generateNumericCode();

  // 入库
  await insert(
    `INSERT INTO ${table('verify_codes')} (email, code, purpose, attempts, used, expires_at, created_at)
     VALUES (?, ?, ?, 0, 0, DATE_ADD(NOW(), INTERVAL ? SECOND), NOW())`,
    [email, code, purpose, ttl],
  );

  // 发送邮件（失败不抛异常，测试环境仍返回成功）
  const ttlMinutes = Math.ceil(ttl / 60);
  await sendVerificationCode(email, code, ttlMinutes, purpose);

  return { email, expires_in: ttl };
}

/**
 * 验证验证码（成功标记 used=1，失败累加 attempts）
 */
export async function verifyCode(email, code, purpose = 'register') {
  const record = await queryOne(
    `SELECT * FROM ${table('verify_codes')}
     WHERE email = ? AND purpose = ? AND used = 0 AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [email, purpose],
  );

  if (!record) {
    fail.error('验证码已过期或不存在，请重新发送', 400, ErrorCodes.VERIFY_CODE_EXPIRED);
  }

  if (record.attempts >= maxAttempts) {
    fail.error('验证次数过多，请重新发送验证码', 400, ErrorCodes.VERIFY_TOO_MANY_ATTEMPTS);
  }

  // 累加尝试次数
  await execute(`UPDATE ${table('verify_codes')} SET attempts = attempts + 1 WHERE id = ?`, [record.id]);

  // 恒定时间比较防时序攻击
  const a = Buffer.from(String(record.code));
  const b = Buffer.from(String(code));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    const remaining = maxAttempts - record.attempts - 1;
    fail.error(`验证码错误，还可尝试${remaining > 0 ? remaining : 0}次`, 400, ErrorCodes.VERIFY_CODE_WRONG);
  }

  // 标记已使用
  await execute(`UPDATE ${table('verify_codes')} SET used = 1 WHERE id = ?`, [record.id]);

  return { email, purpose, verified: true };
}

/**
 * 检查邮箱是否已通过验证（开发者注册用）
 */
export async function isEmailVerified(email, purpose = 'developer_register') {
  const record = await queryOne(
    `SELECT * FROM ${table('verify_codes')}
     WHERE email = ? AND purpose = ? AND used = 1 AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [email, purpose],
  );
  return !!record;
}

export default { sendEmailCode, verifyCode, isEmailVerified };
