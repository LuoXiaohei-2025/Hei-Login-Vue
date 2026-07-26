/**
 * Hei Login - OAuth2.0 控制器
 * 授权端点、Token端点、撤销、UserInfo、内省
 */

import { Response, fail, ErrorCodes } from '../utils/Response.js';
import * as oauth2Service from '../services/oauth2Service.js';
import * as userService from '../services/userService.js';

function getBearer(req) {
  const header = req.headers['authorization'] || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

/**
 * GET /api/v1/oauth/authorize
 */
export async function authorize(req, res, next) {
  try {
    const {
      response_type,
      client_id,
      redirect_uri,
      scope,
      state,
      code_challenge,
      code_challenge_method,
    } = req.query;

    if (!client_id || !redirect_uri) {
      fail.validation({ client_id: 'client_id 和 redirect_uri 不能为空' });
    }
    if (!req.userId) fail.unauthorized('请先登录');

    if (response_type !== 'code') {
      fail.error('不支持的 response_type', 400, ErrorCodes.UNSUPPORTED_RESPONSE_TYPE);
    }

    const result = await oauth2Service.generateAuthCode(
      req.userId,
      client_id,
      redirect_uri,
      scope || null,
      code_challenge || null,
      code_challenge_method || null,
    );

    const sep = redirect_uri.includes('?') ? '&' : '?';
    const redirectUrl = `${redirect_uri}${sep}code=${encodeURIComponent(result.code)}${state ? `&state=${encodeURIComponent(state)}` : ''}`;

    return Response.success(res, {
      redirect_url: redirectUrl,
      code: result.code,
      expires_in: result.expires_in,
    }, '授权成功');
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/oauth/token
 */
export async function token(req, res, next) {
  try {
    const data = req.body || {};
    const grantType = data.grant_type;
    let result;
    if (grantType === 'authorization_code') {
      result = await oauth2Service.tokenByAuthCode(data);
    } else if (grantType === 'client_credentials') {
      result = await oauth2Service.tokenByClientCredentials(data);
    } else if (grantType === 'refresh_token') {
      result = await oauth2Service.refreshOAuth2Token(data);
    } else {
      fail.error(`不支持的 grant_type: ${grantType}`, 400, ErrorCodes.UNSUPPORTED_GRANT_TYPE);
    }
    return Response.success(res, result, 'ok');
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/oauth/revoke
 * RFC 7009：要求 client_id + client_secret 校验（与 token 端点一致）
 */
export async function revoke(req, res, next) {
  try {
    const { token, client_id, client_secret } = req.body || {};
    if (!token || !client_id) {
      fail.validation({ token: 'token 和 client_id 不能为空' });
    }
    await oauth2Service.revokeToken(token, client_id, client_secret);
    return Response.success(res, null, 'Token 已撤销');
  } catch (e) { return next(e); }
}

/** HTML 转义，防止 userinfo 返回的用户输入字段被第三方应用直接渲染导致 XSS */
function escapeHtml(s) {
  if (s == null) return s;
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * GET /api/v1/oauth/userinfo
 * 用户输入字段（nickname/avatar）做 HTML 转义，保护第三方接入方
 */
export async function userinfo(req, res, next) {
  try {
    const token = getBearer(req);
    if (!token) fail.unauthorized('缺少 Bearer Token');

    const tokenInfo = await oauth2Service.validateAccessToken(token);
    if (!tokenInfo) fail.unauthorized('Token 无效或已过期');
    if (tokenInfo.user_id === null) {
      fail.error('此 Token 没有关联用户（客户端凭证模式）', 400, ErrorCodes.NO_USER_FOR_TOKEN);
    }

    const user = await userService.getCurrentUser(tokenInfo.user_id);
    const scopes = String(tokenInfo.scopes).split(',').map((s) => s.trim());
    const result = { sub: tokenInfo.user_id };

    if (scopes.includes('basic') || scopes.includes('profile')) {
      result.username = user.username;
      result.nickname = escapeHtml(user.nickname);
      result.avatar = escapeHtml(user.avatar);
    }
    if (scopes.includes('email')) {
      result.email = user.email;
      result.email_verified = !!user.email_verified_at;
    }

    return Response.success(res, result);
  } catch (e) { return next(e); }
}

/**
 * POST /api/v1/oauth/introspect
 * RFC 7662：必须要求客户端凭证（client_id + client_secret）认证
 */
export async function introspect(req, res, next) {
  try {
    const { token, client_id, client_secret } = req.body || {};
    if (!token) fail.validation({ token: 'token 不能为空' });
    if (!client_id || !client_secret) {
      fail.unauthorized('introspect 端点要求 client_id 与 client_secret 客户端认证');
    }

    // 校验客户端凭证
    const app = await oauth2Service.verifyClient(client_id, client_secret);
    if (!app) {
      fail.unauthorized('client_id 或 client_secret 不正确');
    }

    const tokenInfo = await oauth2Service.validateAccessToken(token);
    // 仅返回该客户端有权知道的信息，且不泄露 app_key
    return Response.success(res, {
      active: tokenInfo !== null,
      scope: tokenInfo ? tokenInfo.scopes : '',
      client_id: tokenInfo ? tokenInfo.app_key : '',
      username: tokenInfo && tokenInfo.user_id ? String(tokenInfo.user_id) : null,
    });
  } catch (e) { return next(e); }
}

export default { authorize, token, revoke, userinfo, introspect };
