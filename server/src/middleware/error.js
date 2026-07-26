/**
 * Hei Login - 全局错误处理中间件
 * 捕获 ApiError 及其它未知错误，统一输出 { code, message, data }
 */

import { ApiError, ErrorCodes } from '../utils/Response.js';
import config from '../config/index.js';

// 404 处理（无匹配路由）
export function notFound(req, res) {
  return res.status(404).json({
    code: ErrorCodes.NOT_FOUND,
    message: '资源不存在',
    data: null,
  });
}

// 统一错误处理
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    const body = {
      code: err.code,
      message: err.message,
      data: null,
    };
    if (err.errors) body.errors = err.errors;
    return res.status(err.httpStatus).json(body);
  }

  // Express body-parser JSON 解析错误
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      code: ErrorCodes.GENERIC,
      message: '请求体 JSON 格式错误',
      data: null,
    });
  }

  // 其它未知错误
  // eslint-disable-next-line no-console
  console.error('[ErrorHandler] 未捕获错误:', err);
  const message = config.app.debug
    ? err && err.message ? err.message : '服务器内部错误'
    : '服务器内部错误';
  return res.status(500).json({
    code: ErrorCodes.SERVER_ERROR,
    message,
    data: null,
  });
}

export default errorHandler;
