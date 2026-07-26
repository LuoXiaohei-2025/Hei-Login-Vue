/**
 * Hei Login - 安装向导控制器
 * 一次性完成：创建数据库 → 执行 schema → 创建管理员/开发者账号 → 生成 .env → 写入 .install.lock
 *
 * 本模块独立于 config/db 单例，直接使用 mysql2 原生连接，
 * 以便在 .env 尚未生成、连接池尚未建立的情况下完成安装。
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ROOT = path.resolve(__dirname, '..', '..');
const ENV_FILE = path.join(SERVER_ROOT, '.env');
const LOCK_FILE = path.join(SERVER_ROOT, '.install.lock');
const SQL_FILE = path.join(SERVER_ROOT, 'sql', 'schema.sql');

/**
 * 判断是否已安装
 */
export function isInstalled() {
  return fs.existsSync(LOCK_FILE);
}

/**
 * 处理 schema.sql：
 *  - 移除 -- 注释行（避免 PHP 版本的 bug）
 *  - 移除 CREATE DATABASE / USE 语句（由安装器单独处理）
 *  - 替换表前缀 p_ → 用户前缀
 *  - 按分号分割为可执行语句
 */
function parseSchema(sql, prefix) {
  // 移除 -- 注释行
  let out = sql.replace(/^\s*--.*$/gm, '');
  // 移除 CREATE DATABASE ... ; 和 USE ... ;
  out = out.replace(/CREATE\s+DATABASE\s+IF\s+NOT\s+EXISTS[^;]+;/gi, '');
  out = out.replace(/USE\s+`[^`]+`;/gi, '');
  // 替换表前缀（默认 schema 已是 p_，若用户自定义则替换）
  if (prefix !== 'p_') {
    out = out.replace(/`p_/g, '`' + prefix);
  }
  // 移除空行
  out = out.replace(/\n\s*\n+/g, '\n');
  // 按分号分割
  const statements = out
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return statements;
}

function buildEnvContent(db, smtp, jwtSecret) {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  return `# Hei Login - 自动生成配置（安装向导）
# 生成时间: ${now}

# 应用配置
APP_NAME=Hei Login
APP_ENV=production
APP_DEBUG=false
APP_URL=http://localhost:3000
APP_TIMEZONE=Asia/Shanghai

# 数据库配置
DB_HOST=${db.host}
DB_PORT=${db.port}
DB_NAME=${db.name}
DB_USER=${db.user}
DB_PASS=${db.pass}
DB_PREFIX=${db.prefix}
DB_CHARSET=utf8mb4

# JWT配置
JWT_SECRET=${jwtSecret}
JWT_ALGORITHM=HS256
JWT_ACCESS_TTL=7200
JWT_REFRESH_TTL=2592000

# SMTP邮件配置
SMTP_HOST=${smtp.host}
SMTP_PORT=${smtp.port}
SMTP_USER=${smtp.user}
SMTP_PASS=${smtp.pass}
SMTP_SECURE=${smtp.secure}
SMTP_FROM_NAME=Hei Login
SMTP_FROM_EMAIL=${smtp.user || 'noreply@hei-login.local'}

# 验证码配置
VERIFY_CODE_LENGTH=6
VERIFY_CODE_TTL=600
VERIFY_SEND_INTERVAL=60
VERIFY_MAX_ATTEMPTS=5

# OAuth2配置
OAUTH2_AUTH_CODE_TTL=600
OAUTH2_ACCESS_TOKEN_TTL=86400
OAUTH2_REFRESH_TOKEN_TTL=2592000

# 安全配置
SECURITY_LOGIN_MAX_ATTEMPTS=5
SECURITY_LOCK_DURATION=900

# CORS配置
CORS_ALLOW_ORIGINS=*
CORS_ALLOW_METHODS=GET,POST,PUT,DELETE,OPTIONS
CORS_ALLOW_HEADERS=Content-Type,Authorization

# 日志配置
LOG_LEVEL=info
`;
}

/**
 * 执行安装
 * @param {object} data 安装参数
 * @returns {object} { installed, body, httpCode }
 */
export async function install(data) {
  if (isInstalled()) {
    return {
      installed: false,
      httpCode: 400,
      body: { code: 1, message: '系统已安装，如需重新安装请删除 .install.lock 文件', data: null },
    };
  }

  const db = {
    host: data.db_host || '127.0.0.1',
    port: data.db_port || 3306,
    name: data.db_name || 'hei_login_db',
    user: data.db_user || 'root',
    pass: data.db_pass || '',
    prefix: data.db_prefix || 'p_',
  };
  const smtp = {
    host: data.smtp_host || 'smtp.example.com',
    port: data.smtp_port || 587,
    user: data.smtp_user || '',
    pass: data.smtp_pass || '',
    secure: String(data.smtp_secure || 'tls').toLowerCase(),
  };
  const admin = {
    username: data.admin_user || '',
    email: data.admin_email || '',
    password: data.admin_pass || '',
  };

  // 参数校验
  if (!db.name) return errResp('请填写数据库名');
  if (!/^[a-zA-Z0-9_]{3,50}$/.test(admin.username)) {
    return errResp('用户名仅允许3-50位字母、数字、下划线');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin.email)) {
    return errResp('邮箱格式不正确');
  }
  if (admin.password.length < 8 || !/[A-Z]/.test(admin.password) || !/[a-z]/.test(admin.password) || !/\d/.test(admin.password)) {
    return errResp('密码至少8位，需包含大小写字母和数字');
  }
  if (!['tls', 'ssl', 'none'].includes(smtp.secure)) {
    return errResp('smtp_secure 仅支持 tls/ssl/none');
  }

  let conn;
  try {
    // 1. 连接数据库服务器（不指定数据库）
    conn = await mysql.createConnection({
      host: db.host,
      port: Number(db.port),
      user: db.user,
      password: db.pass,
      charset: 'utf8mb4',
    });

    // 2. 创建数据库（如不存在）
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${db.name}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await conn.query(`USE \`${db.name}\``);

    // 3. 执行 schema.sql
    const rawSql = fs.readFileSync(SQL_FILE, 'utf8');
    const statements = parseSchema(rawSql, db.prefix);
    for (const stmt of statements) {
      await conn.query(stmt);
    }

    const prefix = db.prefix;
    const hash = bcrypt.hashSync(admin.password, 12);

    // 4. 创建管理员账号（先清除同名用户）
    await conn.query(`DELETE FROM ${prefix}users WHERE username = ? OR email = ?`, [admin.username, admin.email]);
    await conn.query(
      `INSERT INTO ${prefix}users (username, email, password_hash, nickname, email_verified_at, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, NOW(), 1, NOW(), NOW())`,
      [admin.username, admin.email, hash, admin.username],
    );

    // 5. 自动创建已通过审核的开发者账号（便于管理员进入后台）
    //    首位开发者设为 super_admin，避免无人在后台可分配角色
    await conn.query(`DELETE FROM ${prefix}developers WHERE email = ?`, [admin.email]);
    await conn.query(
      `INSERT INTO ${prefix}developers (email, qq, password_hash, status, role, reviewed_at, created_at, updated_at)
       VALUES (?, '00000', ?, 1, 'super_admin', NOW(), NOW(), NOW())`,
      [admin.email, hash],
    );

    // 6. 生成 JWT 密钥
    const jwtSecret = crypto.randomBytes(32).toString('hex');

    // 7. 写入 .env
    fs.writeFileSync(ENV_FILE, buildEnvContent(db, smtp, jwtSecret), 'utf8');

    // 8. 写入安装锁
    const lockContent = JSON.stringify({
      installed_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      version: '1.1A2',
      admin: admin.username,
    }, null, 2);
    fs.writeFileSync(LOCK_FILE, lockContent, 'utf8');

    return {
      installed: true,
      httpCode: 200,
      body: {
        code: 0,
        message: '安装成功',
        data: {
          admin: { username: admin.username, email: admin.email },
          database: db.name,
          tables_executed: statements.length,
        },
      },
    };
  } catch (e) {
    return {
      installed: false,
      httpCode: 500,
      body: { code: 50000, message: `安装失败: ${e && e.message ? e.message : e}`, data: null },
    };
  } finally {
    if (conn) {
      try { await conn.end(); } catch { /* ignore */ }
    }
  }
}

function errResp(message) {
  return { installed: false, httpCode: 400, body: { code: 1, message, data: null } };
}

export default { install, isInstalled };
