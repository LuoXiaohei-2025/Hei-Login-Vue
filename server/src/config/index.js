import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..', '..');

// 加载 .env（安装向导生成后存在）
dotenv.config({ path: path.join(serverRoot, '.env') });

function env(key, def = null) {
  const v = process.env[key];
  if (v === undefined || v === '') return def;
  return v;
}

function envInt(key, def) {
  const v = process.env[key];
  if (v === undefined || v === '') return def;
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? def : n;
}

function envBool(key, def) {
  const v = process.env[key];
  if (v === undefined || v === '') return def;
  return String(v).toLowerCase() === 'true';
}

const config = {
  app: {
    name: env('APP_NAME', 'Hei Login'),
    version: '1.1A2',
    env: env('APP_ENV', 'development'),
    debug: envBool('APP_DEBUG', false),
    url: env('APP_URL', 'http://localhost:3000'),
    timezone: env('APP_TIMEZONE', 'Asia/Shanghai'),
    root: serverRoot,
  },

  database: {
    host: env('DB_HOST', '127.0.0.1'),
    port: envInt('DB_PORT', 3306),
    name: env('DB_NAME', 'hei_login_db'),
    user: env('DB_USER', 'root'),
    password: env('DB_PASS', ''),
    prefix: env('DB_PREFIX', 'p_'),
    charset: env('DB_CHARSET', 'utf8mb4'),
  },

  jwt: {
    secret: env('JWT_SECRET', 'change-this-secret-in-production-min-32-chars-long'),
    algorithm: env('JWT_ALGORITHM', 'HS256'),
    accessTtl: envInt('JWT_ACCESS_TTL', 7200),
    refreshTtl: envInt('JWT_REFRESH_TTL', 2592000),
    issuer: 'hei-login',
  },

  oauth2: {
    authCodeTtl: envInt('OAUTH2_AUTH_CODE_TTL', 600),
    accessTtl: envInt('OAUTH2_ACCESS_TOKEN_TTL', 86400),
    refreshTtl: envInt('OAUTH2_REFRESH_TOKEN_TTL', 2592000),
    enableClientCredentials: true,
  },

  smtp: {
    host: env('SMTP_HOST', 'smtp.example.com'),
    port: envInt('SMTP_PORT', 587),
    user: env('SMTP_USER', ''),
    pass: env('SMTP_PASS', ''),
    fromName: env('SMTP_FROM_NAME', 'Hei Login'),
    fromEmail: env('SMTP_FROM_EMAIL', ''),
    // secure: tls | ssl | none
    secure: String(env('SMTP_SECURE', 'tls')).toLowerCase(),
    timeout: 10,
  },

  verifyCode: {
    length: envInt('VERIFY_CODE_LENGTH', 6),
    ttl: envInt('VERIFY_CODE_TTL', 600),
    sendInterval: envInt('VERIFY_SEND_INTERVAL', 60),
    maxAttempts: envInt('VERIFY_MAX_ATTEMPTS', 5),
  },

  security: {
    passwordMinLength: 8,
    passwordRequireUpper: true,
    passwordRequireLower: true,
    passwordRequireDigit: true,
    bcryptCost: 12,
    maxLoginAttempts: envInt('SECURITY_LOGIN_MAX_ATTEMPTS', 5),
    lockoutDuration: envInt('SECURITY_LOCK_DURATION', 900),
  },

  cors: {
    origins: env('CORS_ALLOW_ORIGINS', '*'),
    methods: env('CORS_ALLOW_METHODS', 'GET,POST,PUT,DELETE,OPTIONS'),
    headers: env('CORS_ALLOW_HEADERS', 'Content-Type,Authorization'),
  },

  log: {
    level: env('LOG_LEVEL', 'info'),
  },
};

export default config;
