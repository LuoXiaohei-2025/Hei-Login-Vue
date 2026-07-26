/**
 * Hei Login - 统一响应工具
 * 所有接口统一返回 { code, message, data } 结构
 *  - code = 0 表示成功，非0为业务错误码
 *  - message 为可读提示信息
 *  - data 为业务数据，错误时为 null
 */

import config from '../config/index.js';

/**
 * 自定义 API 错误，供 service/controller 抛出，
 * 由全局错误处理中间件捕获并转换为统一响应。
 */
export class ApiError extends Error {
  /**
   * @param {string} message 可读提示
   * @param {number} httpStatus HTTP 状态码
   * @param {number} code 业务错误码（非0）
   * @param {object|null} errors 字段级错误（验证类）
   */
  constructor(message, httpStatus = 400, code = 1, errors = null) {
    super(message);
    this.name = 'ApiError';
    this.httpStatus = httpStatus;
    this.code = code;
    this.errors = errors;
  }
}

export const ErrorCodes = {
  OK: 0,
  GENERIC: 1,
  OLD_PASSWORD_WRONG: 40001,
  APP_NOT_FOUND: 40010,
  AUTH_CODE_INVALID: 40011,
  AUTH_CODE_EXPIRED: 40012,
  REDIRECT_URI_MISMATCH: 40013,
  PKCE_FAILED: 40014,
  CLIENT_CREDENTIALS_DISABLED: 40015,
  REFRESH_TOKEN_INVALID: 40016,
  REFRESH_TOKEN_EXPIRED: 40017,
  UNSUPPORTED_RESPONSE_TYPE: 40018,
  UNSUPPORTED_GRANT_TYPE: 40019,
  NO_USER_FOR_TOKEN: 40020,
  VERIFY_CODE_EXPIRED: 40030,
  VERIFY_TOO_MANY_ATTEMPTS: 40031,
  VERIFY_CODE_WRONG: 40032,
  RATE_LIMIT: 42901,
  UNAUTHORIZED: 40100,
  MISSING_APP_KEY: 40101,
  APP_DISABLED: 40102,
  OAUTH_APP_NOT_FOUND: 40103,
  APP_SECRET_WRONG: 40104,
  ACCOUNT_OR_PASSWORD_WRONG: 40110,
  FORBIDDEN: 40300,
  ACCOUNT_LOCKED: 40301,
  DEV_REJECTED: 40302,
  DEV_DISABLED: 40303,
  DEV_STATUS_ABNORMAL: 40304,
  NOT_FOUND: 40400,
  VALIDATION_FAILED: 42200,
  SERVER_ERROR: 50000,
};

export const Response = {
  /**
   * 成功响应
   */
  success(res, data = null, message = 'ok', httpCode = 200) {
    return res.status(httpCode).json({
      code: 0,
      message,
      data,
    });
  },

  /**
   * 直接发送错误响应（少用，多数情况应抛 ApiError）
   */
  error(res, message, httpCode = 400, code = 1, errors = null) {
    const body = { code, message, data: null };
    if (errors) body.errors = errors;
    return res.status(httpCode).json(body);
  },
};

/* ============== 快捷抛错函数（供 service/controller 调用） ============== */

export const fail = {
  error(message, httpStatus = 400, code = ErrorCodes.GENERIC, errors = null) {
    throw new ApiError(message, httpStatus, code, errors);
  },
  unauthorized(message = '未授权，请先登录') {
    throw new ApiError(message, 401, ErrorCodes.UNAUTHORIZED);
  },
  forbidden(message = '禁止访问') {
    throw new ApiError(message, 403, ErrorCodes.FORBIDDEN);
  },
  notFound(message = '资源不存在') {
    throw new ApiError(message, 404, ErrorCodes.NOT_FOUND);
  },
  serverError(message = '服务器内部错误') {
    throw new ApiError(message, 500, ErrorCodes.SERVER_ERROR);
  },
  validation(errors, message = '参数验证失败') {
    throw new ApiError(message, 422, ErrorCodes.VALIDATION_FAILED, errors);
  },
};

export default Response;
