/**
 * Hei Login - OAuth2.0 授权服务
 * 支持授权码模式、客户端凭证模式、刷新令牌、PKCE (RFC 7636)
 * 实现 Token 撤销 (RFC 7009) 与 Token 内省 (RFC 7662)
 *
 * Access/Refresh Token 为不透明随机串，存于数据库（非 JWT）
 */

import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { queryOne, execute, insert, table } from '../db/index.js';
import { fail, ErrorCodes } from '../utils/Response.js';
import config from '../config/index.js';

const { authCodeTtl, accessTtl, refreshTtl, enableClientCredentials } = config.oauth2;

function generateSecureToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function base64UrlEncode(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function validateRedirectUri(allowedUris, redirectUri) {
  if (!allowedUris) return false;
  const allowed = String(allowedUris)
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.includes(redirectUri);
}

function validateScopes(allowedScopes, requestedScopes) {
  const allowed = String(allowedScopes).split(',').map((s) => s.trim()).filter(Boolean);
  const requested = String(requestedScopes).split(',').map((s) => s.trim()).filter(Boolean);
  if (requested.length === 0) return true;
  return requested.every((s) => allowed.includes(s));
}

async function verifyClientCredentials(appKey, appSecret) {
  const app = await queryOne(
    `SELECT * FROM ${table('applications')} WHERE app_key = ? AND status = 1`,
    [appKey],
  );
  if (!app) fail.error('OAuth2 应用不存在或已禁用', 401, ErrorCodes.OAUTH_APP_NOT_FOUND);
  const ok = await bcrypt.compare(appSecret, app.app_secret);
  if (!ok) fail.error('应用密钥错误', 401, ErrorCodes.APP_SECRET_WRONG);
  return app;
}

/**
 * 生成授权码
 */
export async function generateAuthCode(userId, appKey, redirectUri, scopes = null, codeChallenge = null, codeChallengeMethod = null) {
  const app = await queryOne(
    `SELECT * FROM ${table('applications')} WHERE app_key = ? AND status = 1`,
    [appKey],
  );
  if (!app) fail.error('应用不存在或已禁用', 400, ErrorCodes.APP_NOT_FOUND);

  if (!validateRedirectUri(app.redirect_uri, redirectUri)) {
    fail.validation({ redirect_uri: '回调地址不合法' });
  }

  const finalScopes = scopes || app.scopes;
  if (!validateScopes(app.scopes, finalScopes)) {
    fail.validation({ scope: '请求的权限范围超出应用授权范围' });
  }

  if (codeChallenge) {
    if (!['S256', 'plain'].includes(codeChallengeMethod)) {
      fail.validation({ code_challenge_method: '仅支持 S256 或 plain' });
    }
  }

  const code = generateSecureToken(20);
  const expiresAt = new Date(Date.now() + authCodeTtl * 1000)
    .toISOString().slice(0, 19).replace('T', ' ');

  await insert(
    `INSERT INTO ${table('oauth_auth_codes')}
     (code, user_id, app_id, scopes, redirect_uri, code_challenge, code_challenge_method, used, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, NOW())`,
    [code, userId, app.id, finalScopes, redirectUri, codeChallenge, codeChallengeMethod, expiresAt],
  );

  await saveUserConsent(userId, Number(app.id), finalScopes);

  return { code, expires_in: authCodeTtl };
}

async function saveUserConsent(userId, appId, scopes) {
  const existing = await queryOne(
    `SELECT * FROM ${table('oauth_user_consents')} WHERE user_id = ? AND app_id = ?`,
    [userId, appId],
  );
  if (existing) {
    await execute(
      `UPDATE ${table('oauth_user_consents')} SET scopes = ?, updated_at = NOW() WHERE id = ?`,
      [scopes, existing.id],
    );
  } else {
    await insert(
      `INSERT INTO ${table('oauth_user_consents')} (user_id, app_id, scopes, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())`,
      [userId, appId, scopes],
    );
  }
}

/**
 * 用授权码换取 Token
 */
export async function tokenByAuthCode(params) {
  const code = params.code || '';
  const appKey = params.client_id || '';
  const appSecret = params.client_secret || '';
  const redirectUri = params.redirect_uri || '';
  const codeVerifier = params.code_verifier || null;

  const app = await verifyClientCredentials(appKey, appSecret);

  const authCode = await queryOne(
    `SELECT * FROM ${table('oauth_auth_codes')} WHERE code = ? AND app_id = ? AND used = 0`,
    [code, app.id],
  );
  if (!authCode) fail.error('授权码无效', 400, ErrorCodes.AUTH_CODE_INVALID);

  if (new Date(authCode.expires_at).getTime() < Date.now()) {
    await execute(`UPDATE ${table('oauth_auth_codes')} SET used = 1 WHERE id = ?`, [authCode.id]);
    fail.error('授权码已过期', 400, ErrorCodes.AUTH_CODE_EXPIRED);
  }

  if (authCode.redirect_uri !== redirectUri) {
    fail.error('回调地址不匹配', 400, ErrorCodes.REDIRECT_URI_MISMATCH);
  }

  // PKCE 验证
  if (authCode.code_challenge) {
    if (!codeVerifier) fail.validation({ code_verifier: '缺少 code_verifier' });
    const expected = authCode.code_challenge_method === 'S256'
      ? base64UrlEncode(crypto.createHash('sha256').update(codeVerifier).digest())
      : codeVerifier;
    const a = Buffer.from(expected);
    const b = Buffer.from(authCode.code_challenge);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      fail.error('PKCE 验证失败', 400, ErrorCodes.PKCE_FAILED);
    }
  }

  // 一次性使用：原子更新 WHERE used = 0，防止 TOCTOU 竞态
  // RFC 6749 §4.1.2：若授权码被多次使用，应拒绝。并发情况下第二个请求会因 used=1 而失败。
  const result = await execute(
    `UPDATE ${table('oauth_auth_codes')} SET used = 1 WHERE id = ? AND used = 0`,
    [authCode.id],
  );
  if (result === 0) {
    // 并发情况下，另一个请求已兑换过该码 → 拒绝
    fail.error('授权码已被使用', 400, ErrorCodes.AUTH_CODE_INVALID);
  }

  return generateOAuth2Tokens(Number(authCode.user_id), Number(app.id), authCode.scopes);
}

/**
 * 客户端凭证模式
 */
export async function tokenByClientCredentials(params) {
  if (!enableClientCredentials) {
    fail.error('客户端凭证模式未启用', 400, ErrorCodes.CLIENT_CREDENTIALS_DISABLED);
  }
  const appKey = params.client_id || '';
  const appSecret = params.client_secret || '';
  const scopes = params.scope || null;

  const app = await verifyClientCredentials(appKey, appSecret);

  if (scopes && !validateScopes(app.scopes, scopes)) {
    fail.validation({ scope: '请求的权限范围超出应用授权范围' });
  }

  return generateOAuth2Tokens(null, Number(app.id), scopes || app.scopes);
}

/**
 * 刷新 Token
 */
export async function refreshOAuth2Token(params) {
  const refreshToken = params.refresh_token || '';
  const appKey = params.client_id || '';
  const appSecret = params.client_secret || '';
  const scopes = params.scope || null;

  const app = await verifyClientCredentials(appKey, appSecret);

  const rt = await queryOne(
    `SELECT * FROM ${table('oauth_refresh_tokens')} WHERE refresh_token = ? AND app_id = ? AND revoked = 0`,
    [refreshToken, app.id],
  );
  if (!rt) fail.error('Refresh Token 无效', 400, ErrorCodes.REFRESH_TOKEN_INVALID);
  if (new Date(rt.expires_at).getTime() < Date.now()) {
    fail.error('Refresh Token 已过期', 400, ErrorCodes.REFRESH_TOKEN_EXPIRED);
  }

  // 撤销旧 refresh token 与对应 access token
  await execute(`UPDATE ${table('oauth_refresh_tokens')} SET revoked = 1 WHERE id = ?`, [rt.id]);
  await execute(`UPDATE ${table('oauth_access_tokens')} SET revoked = 1 WHERE id = ?`, [rt.access_token_id]);

  const newScopes = scopes || rt.scopes;
  if (scopes && !validateScopes(rt.scopes, scopes)) {
    fail.validation({ scope: '请求的权限范围超出原授权范围' });
  }

  return generateOAuth2Tokens(rt.user_id !== null ? Number(rt.user_id) : null, Number(app.id), newScopes);
}

/**
 * 生成 OAuth2 Token 对（client_credentials 不返回 refresh_token）
 */
async function generateOAuth2Tokens(userId, appId, scopes) {
  const accessToken = generateSecureToken(32);
  const accessExpiresAt = new Date(Date.now() + accessTtl * 1000)
    .toISOString().slice(0, 19).replace('T', ' ');

  const accessTokenId = await insert(
    `INSERT INTO ${table('oauth_access_tokens')} (access_token, user_id, app_id, scopes, revoked, expires_at, created_at)
     VALUES (?, ?, ?, ?, 0, ?, NOW())`,
    [accessToken, userId, appId, scopes, accessExpiresAt],
  );

  const result = {
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: accessTtl,
    scope: scopes,
  };

  // client_credentials 模式不返回 refresh_token
  if (userId !== null) {
    const refreshToken = generateSecureToken(32);
    const refreshExpiresAt = new Date(Date.now() + refreshTtl * 1000)
      .toISOString().slice(0, 19).replace('T', ' ');
    await insert(
      `INSERT INTO ${table('oauth_refresh_tokens')} (refresh_token, access_token_id, app_id, user_id, scopes, revoked, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, NOW())`,
      [refreshToken, accessTokenId, appId, userId, scopes, refreshExpiresAt],
    );
    result.refresh_token = refreshToken;
  }

  return result;
}

/**
 * 验证 OAuth2 Access Token（资源服务器调用）
 */
export async function validateAccessToken(token) {
  if (!token) return null;
  const at = await queryOne(
    `SELECT at.*, a.app_key, a.name AS app_name
     FROM ${table('oauth_access_tokens')} at
     JOIN ${table('applications')} a ON at.app_id = a.id
     WHERE at.access_token = ? AND at.revoked = 0`,
    [token],
  );
  if (!at) return null;
  if (new Date(at.expires_at).getTime() < Date.now()) return null;
  return {
    token_id: Number(at.id),
    user_id: at.user_id !== null ? Number(at.user_id) : null,
    app_id: Number(at.app_id),
    app_key: at.app_key,
    app_name: at.app_name,
    scopes: at.scopes,
  };
}

/**
 * 校验客户端凭证（供 introspect/revoke 等需要客户端认证的端点使用）
 * 返回 app 记录或 null
 */
export async function verifyClient(appKey, appSecret) {
  const app = await queryOne(
    `SELECT * FROM ${table('applications')} WHERE app_key = ? AND status = 1`,
    [appKey],
  );
  if (!app) return null;
  if (!appSecret) return null;
  const ok = await bcrypt.compare(String(appSecret), app.app_secret);
  return ok ? app : null;
}

/**
 * 撤销 Token (RFC 7009)
 * 要求客户端凭证校验，仅允许撤销本应用签发的 token
 */
export async function revokeToken(token, appKey, appSecret) {
  const app = await queryOne(`SELECT * FROM ${table('applications')} WHERE app_key = ?`, [appKey]);
  if (!app) {
    // 应用不存在：RFC 7009 要求返回 200 不泄露存在性
    return;
  }
  // 校验 client_secret，防止他人凭 app_key 即可撤销 token 造成 DoS
  if (!appSecret || !(await bcrypt.compare(String(appSecret), app.app_secret))) {
    fail.unauthorized('client_secret 不正确');
  }
  await execute(
    `UPDATE ${table('oauth_access_tokens')} SET revoked = 1 WHERE access_token = ? AND app_id = ?`,
    [token, app.id],
  );
  await execute(
    `UPDATE ${table('oauth_refresh_tokens')} SET revoked = 1 WHERE refresh_token = ? AND app_id = ?`,
    [token, app.id],
  );
}

/**
 * 获取用户对某应用的授权记录
 */
export async function getUserConsent(userId, appId) {
  return queryOne(
    `SELECT * FROM ${table('oauth_user_consents')} WHERE user_id = ? AND app_id = ?`,
    [userId, appId],
  );
}

export default {
  generateAuthCode,
  tokenByAuthCode,
  tokenByClientCredentials,
  refreshOAuth2Token,
  validateAccessToken,
  revokeToken,
  verifyClient,
  getUserConsent,
};
