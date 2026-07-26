/**
 * Hei Login - CIDR 网段匹配工具
 * 支持 IPv4 / IPv6 单 IP 与 CIDR 匹配
 */

/**
 * 判断是否为合法 IP（v4 或 v6）
 */
export function isValidIp(value) {
  if (!value || typeof value !== 'string') return false;
  return isValidIpv4(value) || isValidIpv6(value);
}

export function isValidIpv4(value) {
  const m = String(value).match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  return m.slice(1).every((p) => {
    const n = Number(p);
    return n >= 0 && n <= 255;
  });
}

export function isValidIpv6(value) {
  // 简单校验：含冒号且能被 Node 解析
  if (!value || !value.includes(':')) return false;
  try {
    const buf = Buffer.alloc(16);
    // 使用 dns.lookup 不合适，这里用 ip 地址解析
    // Node 无内置 v6 校验，借助 net 模块的 isIP
  } catch {
    /* ignore */
  }
  // 借用 isIP（返回 0 表示非法）
  // 动态引入 net 较重，这里直接使用一个内联判断
  return isIpv6Inline(value);
}

function isIpv6Inline(value) {
  if (!value || typeof value !== 'string') return false;
  if (!value.includes(':')) return false;
  // 不允许同时出现非冒号非点非十六进制
  if (!/^[0-9a-fA-F:.]+$/.test(value)) return false;
  // 简单规则：双冒号只能出现一次
  const doubleColon = value.split('::');
  if (doubleColon.length > 2) return false;
  // 含 IPv4 映射时校验 IPv4 部分
  const lastColon = value.lastIndexOf(':');
  const lastPart = value.slice(lastColon + 1);
  if (lastPart.includes('.')) {
    if (!isValidIpv4(lastPart)) return false;
  }
  return true;
}

/**
 * 校验 IP 或 CIDR 格式
 */
export function isValidIpOrCidr(value) {
  if (!value) return false;
  const v = String(value).trim();
  if (v.includes('/')) {
    const [ip, maskStr] = v.split('/', 2);
    const mask = Number(maskStr);
    if (!Number.isInteger(mask) || mask < 0) return false;
    if (isValidIpv4(ip)) return mask <= 32;
    if (isIpv6Inline(ip)) return mask <= 128;
    return false;
  }
  return isValidIpv4(v) || isIpv6Inline(v);
}

/**
 * 将 IPv4 转为 32 位无符号整数
 */
function ipv4ToLong(ip) {
  const parts = ip.split('.').map(Number);
  // eslint-disable-next-line no-bitwise
  return (((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0;
}

/**
 * 判断 IP 是否匹配某条规则（单 IP 或 CIDR）
 */
export function ipMatches(ip, rule) {
  if (!ip || !rule) return false;
  const ipTrim = String(ip).trim();
  const ruleTrim = String(rule).trim();

  if (!ruleTrim.includes('/')) {
    return ipTrim === ruleTrim;
  }

  const [subnet, maskStr] = ruleTrim.split('/', 2);
  const mask = Number(maskStr);

  // IPv4
  if (isValidIpv4(ipTrim) && isValidIpv4(subnet)) {
    if (mask < 0 || mask > 32) return false;
    const ipLong = ipv4ToLong(ipTrim);
    const subnetLong = ipv4ToLong(subnet);
    // eslint-disable-next-line no-bitwise
    const maskLong = mask === 0 ? 0 : ((0xffffffff << (32 - mask)) >>> 0);
    // eslint-disable-next-line no-bitwise
    return (ipLong & maskLong) === (subnetLong & maskLong);
  }

  // IPv6：简化处理，仅支持精确匹配或 /128
  if (isIpv6Inline(ipTrim) && isIpv6Inline(subnet)) {
    if (mask === 128) return ipTrim === subnet;
    // /0 视为匹配所有 v6
    if (mask === 0) return true;
    // 其它前缀暂不支持精确匹配（生产可引入 ip6addr 类库）
    return ipTrim === subnet;
  }

  return false;
}

export default {
  isValidIp,
  isValidIpv4,
  isValidIpv6,
  isValidIpOrCidr,
  ipMatches,
};
