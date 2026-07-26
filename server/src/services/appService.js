/**
 * Hei Login - 应用管理服务
 * 应用 CRUD、密钥重置
 * app_secret 以 bcrypt 哈希存储，明文仅在创建/重置时返回一次
 */

import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { queryOne, queryAll, execute, insert, table } from '../db/index.js';
import { fail } from '../utils/Response.js';
import config from '../config/index.js';

function generateAppKey() {
  return 'ak_' + crypto.randomBytes(16).toString('hex');
}

function generateRawSecret() {
  return 'sk_' + crypto.randomBytes(24).toString('hex');
}

function hashSecret(raw) {
  return bcrypt.hashSync(raw, config.security.bcryptCost);
}

function formatApp(app, withSecret = false) {
  const out = {
    id: Number(app.id),
    app_key: app.app_key,
    name: app.name,
    description: app.description,
    homepage_url: app.homepage_url,
    logo_url: app.logo_url,
    redirect_uri: app.redirect_uri,
    scopes: app.scopes,
    grant_types: app.grant_types,
    is_trusted: Number(app.is_trusted),
    status: Number(app.status),
    created_at: app.created_at,
    updated_at: app.updated_at,
  };
  if (withSecret) out.app_secret = app.__raw_secret;
  return out;
}

/**
 * 创建应用
 */
export async function create(userId, data) {
  if (!data.name) fail.validation({ name: '应用名称不能为空' });

  const appKey = generateAppKey();
  const rawSecret = generateRawSecret();
  const secretHash = hashSecret(rawSecret);

  const appId = await insert(
    `INSERT INTO ${table('applications')}
     (user_id, app_key, app_secret, name, description, homepage_url, logo_url, redirect_uri, scopes, grant_types, status, is_trusted, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, NOW(), NOW())`,
    [
      userId,
      appKey,
      secretHash,
      data.name,
      data.description ?? null,
      data.homepage_url ?? null,
      data.logo_url ?? null,
      data.redirect_uri ?? '',
      data.scopes ?? 'basic',
      data.grant_types ?? 'authorization_code,refresh_token',
    ],
  );

  const app = await queryOne(`SELECT * FROM ${table('applications')} WHERE id = ?`, [appId]);
  app.__raw_secret = rawSecret;
  return formatApp(app, true);
}

/**
 * 应用列表（按创建者）
 */
export async function list(userId, page = 1, pageSize = 20) {
  page = Math.max(1, Number(page) || 1);
  pageSize = Math.max(1, Math.min(200, Number(pageSize) || 20));
  const offset = (page - 1) * pageSize;
  const apps = await queryAll(
    `SELECT * FROM ${table('applications')} WHERE user_id = ? ORDER BY id DESC LIMIT ? OFFSET ?`,
    [userId, pageSize, offset],
  );
  const totalRow = await queryOne(`SELECT COUNT(*) AS cnt FROM ${table('applications')} WHERE user_id = ?`, [userId]);
  return {
    list: apps.map((a) => formatApp(a)),
    total: Number(totalRow.cnt),
    page,
    page_size: pageSize,
  };
}

/**
 * 应用详情（仅创建者可见）
 */
export async function get(appId, userId) {
  const app = await queryOne(`SELECT * FROM ${table('applications')} WHERE id = ? AND user_id = ?`, [appId, userId]);
  if (!app) fail.notFound('应用不存在');
  return formatApp(app);
}

/**
 * 更新应用
 */
export async function update(appId, userId, data) {
  const app = await queryOne(`SELECT * FROM ${table('applications')} WHERE id = ? AND user_id = ?`, [appId, userId]);
  if (!app) fail.notFound('应用不存在');

  const fields = [];
  const params = [];
  for (const f of ['name', 'description', 'homepage_url', 'logo_url', 'redirect_uri', 'scopes', 'grant_types']) {
    if (data[f] !== undefined) {
      fields.push(`${f} = ?`);
      params.push(data[f]);
    }
  }
  if (!fields.length) fail.validation({ general: '没有需要更新的字段' });
  params.push(appId);
  await execute(`UPDATE ${table('applications')} SET ${fields.join(', ')}, updated_at = NOW() WHERE id = ?`, params);
  return get(appId, userId);
}

/**
 * 重置应用密钥
 */
export async function resetSecret(appId, userId) {
  const app = await queryOne(`SELECT * FROM ${table('applications')} WHERE id = ? AND user_id = ?`, [appId, userId]);
  if (!app) fail.notFound('应用不存在');
  const rawSecret = generateRawSecret();
  const secretHash = hashSecret(rawSecret);
  await execute(`UPDATE ${table('applications')} SET app_secret = ?, updated_at = NOW() WHERE id = ?`, [secretHash, appId]);
  return { app_key: app.app_key, app_secret: rawSecret };
}

/**
 * 删除应用
 */
export async function remove(appId, userId) {
  const app = await queryOne(`SELECT * FROM ${table('applications')} WHERE id = ? AND user_id = ?`, [appId, userId]);
  if (!app) fail.notFound('应用不存在');
  await execute(`DELETE FROM ${table('applications')} WHERE id = ?`, [appId]);
}

export default { create, list, get, update, resetSecret, remove };
