/**
 * Hei Login - 文档服务
 * 用户文档的 CRUD 管理
 */

import { queryAll, queryOne, execute, insert, table } from '../db/index.js';
import { fail } from '../utils/Response.js';

/**
 * 后台列表（含草稿）
 */
export async function listAll() {
  return queryAll(
    `SELECT * FROM ${table('documents')} ORDER BY sort_order ASC, created_at DESC`,
  );
}

/**
 * 已发布文档列表（按分类分组）
 */
export async function listPublished() {
  const rows = await queryAll(
    `SELECT id, title, slug, category, sort_order, views, created_at
     FROM ${table('documents')}
     WHERE status = 1 ORDER BY sort_order ASC, created_at ASC`,
  );
  const grouped = {};
  for (const row of rows) {
    if (!grouped[row.category]) grouped[row.category] = [];
    grouped[row.category].push(row);
  }
  return grouped;
}

/**
 * 按 slug 获取文档（并增加浏览量）
 */
export async function getBySlug(slug) {
  const doc = await queryOne(`SELECT * FROM ${table('documents')} WHERE slug = ?`, [slug]);
  if (doc) {
    await execute(`UPDATE ${table('documents')} SET views = views + 1 WHERE id = ?`, [doc.id]);
  }
  return doc;
}

/**
 * 按 ID 获取文档
 */
export async function getById(id) {
  return queryOne(`SELECT * FROM ${table('documents')} WHERE id = ?`, [id]);
}

function validate(data) {
  const errors = {};
  if (!data.title) errors.title = '标题不能为空';
  if (data.title && String(data.title).length > 255) errors.title = '标题不能超过 255 字符';
  if (!data.slug) errors.slug = 'URL标识不能为空';
  if (data.slug) {
    if (!/^[a-z0-9\-_]+$/i.test(data.slug)) {
      errors.slug = 'URL标识只能包含字母、数字、横线和下划线';
    } else if (String(data.slug).length > 255) {
      errors.slug = 'URL标识不能超过 255 字符';
    }
  }
  if (!data.content) errors.content = '内容不能为空';
  if (data.category != null && String(data.category).length > 100) {
    errors.category = '分类不能超过 100 字符';
  }
  // status 仅允许 0（草稿）或 1（已发布）
  if (data.status !== undefined && ![0, 1].includes(Number(data.status))) {
    errors.status = '状态只能为 0（草稿）或 1（已发布）';
  }
  // sort_order 必须为非负整数
  if (data.sort_order !== undefined) {
    const so = Number(data.sort_order);
    if (!Number.isInteger(so) || so < 0) errors.sort_order = '排序必须为非负整数';
  }
  if (Object.keys(errors).length) fail.validation(errors);
}

/**
 * 校验 slug 唯一性，冲突时抛 422（而非静默改名）
 */
async function ensureUniqueSlug(slug, excludeId = null) {
  let sql = `SELECT id FROM ${table('documents')} WHERE slug = ?`;
  const params = [slug];
  if (excludeId) {
    sql += ' AND id != ?';
    params.push(excludeId);
  }
  if (await queryOne(sql, params)) {
    fail.validation({ slug: 'URL标识已存在，请更换' });
  }
  return slug;
}

/**
 * 创建文档（默认 status=0 草稿，避免误发布）
 */
export async function create(data) {
  validate(data);
  const slug = await ensureUniqueSlug(data.slug);
  const id = await insert(
    `INSERT INTO ${table('documents')} (title, slug, content, category, sort_order, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`,
    [
      data.title,
      slug,
      data.content,
      data.category || '默认',
      Number(data.sort_order) || 0,
      data.status !== undefined ? Number(data.status) : 0,
    ],
  );
  return id;
}

/**
 * 更新文档
 */
export async function update(id, data) {
  validate(data);
  const slug = await ensureUniqueSlug(data.slug, id);
  await execute(
    `UPDATE ${table('documents')}
     SET title = ?, slug = ?, content = ?, category = ?, sort_order = ?, status = ?, updated_at = NOW()
     WHERE id = ?`,
    [
      data.title,
      slug,
      data.content,
      data.category || '默认',
      Number(data.sort_order) || 0,
      data.status !== undefined ? Number(data.status) : 1,
      id,
    ],
  );
}

/**
 * 删除文档
 */
export async function remove(id) {
  await execute(`DELETE FROM ${table('documents')} WHERE id = ?`, [id]);
}

export default { listAll, listPublished, getBySlug, getById, create, update, remove };
