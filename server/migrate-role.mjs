import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

const conn = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'hei_login_db',
  charset: 'utf8mb4',
});

try {
  const [cols] = await conn.query("SHOW COLUMNS FROM p_developers LIKE 'role'");
  if (cols.length === 0) {
    await conn.query("ALTER TABLE p_developers ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'developer' COMMENT '角色: super_admin=超级管理员, admin=管理员, developer=普通开发者' AFTER status");
    await conn.query('ALTER TABLE p_developers ADD KEY idx_role (role)');
    console.log('✅ role 字段已添加');
  } else {
    console.log('role 字段已存在，跳过');
  }
  const [r1] = await conn.query("UPDATE p_developers SET role='super_admin' WHERE status=1 AND role='developer'");
  console.log(`✅ 已将 ${r1.affectedRows} 个已审核开发者升级为 super_admin`);
  const [rows] = await conn.query('SELECT id, email, status, role FROM p_developers');
  console.table(rows);
} catch (e) {
  console.error('❌ 迁移失败:', e.message);
  process.exit(1);
} finally {
  await conn.end();
}
