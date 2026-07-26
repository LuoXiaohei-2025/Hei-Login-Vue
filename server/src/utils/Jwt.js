/**
 * Hei Login - JWT 工具
 * 双 Token：access_token (2小时) + refresh_token (30天)
 * 载荷包含 iss/sub/iat/exp/jti/type
 * 使用 HMAC-SHA256 签名
 */

import crypto from 'crypto';
import config from '../config/index.js';

const ALG_MAP = {
  HS256: 'sha256',
  HS384: 'sha384',
  HS512: 'sha512',
};

function base64UrlEncode(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Buffer.from(s, 'base64');
}

function sign(data) {
  const alg = ALG_MAP[config.jwt.algorithm] || 'sha256';
  return base64UrlEncode(crypto.createHmac(alg, config.jwt.secret).update(data).digest());
}

function generateJti() {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * 编码 JWT
 */
export function encode(payload) {
  const header = { typ: 'JWT', alg: config.jwt.algorithm };
  const headerEncoded = base64UrlEncode(JSON.stringify(header));
  const payloadEncoded = base64UrlEncode(JSON.stringify(payload));
  const signature = sign(`${headerEncoded}.${payloadEncoded}`);
  return `${headerEncoded}.${payloadEncoded}.${signature}`;
}

/**
 * 解码并验证 JWT（签名+过期），无效返回 null
 */
export function decode(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerEncoded, payloadEncoded, signatureProvided] = parts;
  const signatureExpected = sign(`${headerEncoded}.${payloadEncoded}`);

  // 恒定时间比较防时序攻击
  const a = Buffer.from(signatureExpected);
  const b = Buffer.from(signatureProvided);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  let payload;
  try {
    payload = JSON.parse(base64UrlDecode(payloadEncoded).toString('utf8'));
  } catch {
    return null;
  }
  if (!payload || typeof payload !== 'object') return null;

  if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return payload;
}

/**
 * 生成 Access Token
 */
export function generateAccessToken(userId) {
  const now = Math.floor(Date.now() / 1000);
  return encode({
    iss: config.jwt.issuer,
    sub: userId,
    iat: now,
    exp: now + config.jwt.accessTtl,
    type: 'access',
    jti: generateJti(),
  });
}

/**
 * 生成 Refresh Token
 */
export function generateRefreshToken(userId) {
  const now = Math.floor(Date.now() / 1000);
  return encode({
    iss: config.jwt.issuer,
    sub: userId,
    iat: now,
    exp: now + config.jwt.refreshTtl,
    type: 'refresh',
    jti: generateJti(),
  });
}

/**
 * 生成双 Token 套件
 */
export function generateTokenPair(userId) {
  return {
    access_token: generateAccessToken(userId),
    refresh_token: generateRefreshToken(userId),
    token_type: 'Bearer',
    expires_in: config.jwt.accessTtl,
  };
}

export default {
  encode,
  decode,
  generateAccessToken,
  generateRefreshToken,
  generateTokenPair,
};
