import mysql from 'mysql2/promise';
import config from '../config/index.js';

let pool = null;

/**
 * 获取 MySQL 连接池（单例）
 * 安装前 config.database.name 可能为空，此时不创建池
 */
export function getPool() {
  if (pool) return pool;
  const { host, port, name, user, password, charset } = config.database;
  pool = mysql.createPool({
    host,
    port,
    user,
    password,
    database: name,
    charset,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    multipleStatements: false,
    timezone: '+00:00',
  });
  return pool;
}

/**
 * 获取一个连接（需手动 release）
 */
export async function getConnection() {
  return getPool().getConnection();
}

/**
 * 查询返回多行
 */
export async function queryAll(sql, params = []) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}

/**
 * 查询返回单行（无结果返回 null）
 */
export async function queryOne(sql, params = []) {
  const [rows] = await getPool().query(sql, params);
  if (!rows || rows.length === 0) return null;
  return rows[0];
}

/**
 * 执行写操作，返回影响行数
 */
export async function execute(sql, params = []) {
  const [result] = await getPool().query(sql, params);
  return result.affectedRows || 0;
}

/**
 * 执行写操作，返回插入ID
 */
export async function insert(sql, params = []) {
  const [result] = await getPool().query(sql, params);
  return result.insertId;
}

/**
 * 获取带前缀的表名
 */
export function table(name) {
  return config.database.prefix + name;
}

/**
 * 测试连接是否可用
 */
export async function testConnection() {
  const conn = await getPool().getConnection();
  try {
    await conn.query('SELECT 1');
    return true;
  } finally {
    conn.release();
  }
}

export default {
  getPool,
  getConnection,
  queryAll,
  queryOne,
  execute,
  insert,
  table,
  testConnection,
};
