import axios from 'axios';

/**
 * 创建 axios 实例
 * baseURL: /api/v1，由 vite dev server 代理到 http://localhost:3000
 */
const request = axios.create({
  baseURL: '/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ============ 请求拦截器：自动附加 Access Token ============
request.interceptors.request.use(
  (config) => {
    // 从配置中读取使用哪种 token（用户 / 开发者）
    const tokenType = config.tokenType || 'user';
    const tokenKey = tokenType === 'developer' ? 'dev_access_token' : 'access_token';
    const token = localStorage.getItem(tokenKey);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// ============ 响应拦截器：统一处理 { code, message, data } ============
request.interceptors.response.use(
  (response) => {
    const body = response.data;
    // 非标准结构（如直接返回二进制等），原样返回
    if (body === null || typeof body !== 'object' || !('code' in body)) {
      return body;
    }
    if (body.code === 0) {
      return body.data;
    }
    // 业务错误：构造错误对象，便于调用方读取 message / errors
    const err = new Error(body.message || '请求失败');
    err.code = body.code;
    err.errors = body.errors || null;
    err.response = response;
    return Promise.reject(err);
  },
  (error) => {
    // HTTP 层错误（4xx / 5xx），尝试提取后端错误信息
    const resp = error.response;
    if (resp && resp.data && typeof resp.data === 'object') {
      const body = resp.data;
      const err = new Error(body.message || error.message || '请求失败');
      err.code = body.code || resp.status;
      err.errors = body.errors || null;
      err.status = resp.status;
      err.response = resp;
      return Promise.reject(err);
    }
    // 网络错误 / 超时
    const err = new Error(error.message || '网络异常');
    err.code = error.code || -1;
    return Promise.reject(err);
  },
);

export default request;
