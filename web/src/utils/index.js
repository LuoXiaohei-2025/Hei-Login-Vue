/**
 * 通用工具函数
 */

/** 格式化时间，支持 MySQL datetime 字符串 / ISO 字符串 / Date / 时间戳 */
export function formatTime(value, fallback = '-') {
  if (!value) return fallback;
  const d = value instanceof Date ? value : new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return fallback;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 仅日期 */
export function formatDate(value, fallback = '-') {
  if (!value) return fallback;
  const d = value instanceof Date ? value : new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return fallback;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 从错误对象中提取可读消息（支持字段级 errors） */
export function errorMessage(err, fallback = '操作失败') {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  if (err.errors && typeof err.errors === 'object') {
    const parts = Object.values(err.errors).filter(Boolean);
    if (parts.length) return parts.join('；');
  }
  return err.message || fallback;
}

/** 密码强度校验：至少8位，含大小写字母和数字。返回错误信息或 null */
export function validatePassword(pwd) {
  if (typeof pwd !== 'string' || pwd.length < 8) return '密码长度不能少于8位';
  if (!/[A-Z]/.test(pwd)) return '密码需要包含大写字母';
  if (!/[a-z]/.test(pwd)) return '密码需要包含小写字母';
  if (!/\d/.test(pwd)) return '密码需要包含数字';
  return null;
}

/** 邮箱格式校验 */
export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** 将 Markdown 渲染为 HTML（轻量实现，覆盖标题/列表/代码/链接/强调等） */
export function renderMarkdown(text) {
  if (!text) return '';
  let html = String(text);
  // 转义 HTML 特殊字符（含引号，防止属性 breakout）
  html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // 代码块 ```...```
  const codeBlocks = [];
  html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre class="code-block"><code>${code.replace(/\n$/, '')}</code></pre>`);
    return `\u0000CODEBLOCK${idx}\u0000`;
  });

  // 行内代码 `code`
  const inlineCodes = [];
  html = html.replace(/`([^`]+)`/g, (_, code) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code>${code}</code>`);
    return `\u0000INLINE${idx}\u0000`;
  });

  // 标题
  html = html.replace(/^######\s+(.+)$/gm, '<h6>$1</h6>');
  html = html.replace(/^#####\s+(.+)$/gm, '<h5>$1</h5>');
  html = html.replace(/^####\s+(.+)$/gm, '<h4>$1</h4>');
  html = html.replace(/^###\s+(.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^##\s+(.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^#\s+(.+)$/gm, '<h1>$1</h1>');

  // 水平线
  html = html.replace(/^---+$/gm, '<hr/>');

  // 引用
  html = html.replace(/^>\s+(.+)$/gm, '<blockquote>$1</blockquote>');

  // 无序列表
  html = html.replace(/(?:^|\n)((?:[-*+]\s+.+(?:\n|$))+)/g, (match) => {
    const items = match.trim().split('\n').map((line) => {
      return `<li>${line.replace(/^[-*+]\s+/, '')}</li>`;
    }).join('');
    return `\n<ul>${items}</ul>\n`;
  });

  // 有序列表
  html = html.replace(/(?:^|\n)((?:\d+\.\s+.+(?:\n|$))+)/g, (match) => {
    const items = match.trim().split('\n').map((line) => {
      return `<li>${line.replace(/^\d+\.\s+/, '')}</li>`;
    }).join('');
    return `\n<ol>${items}</ol>\n`;
  });

  // 粗体 / 斜体
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  html = html.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');

  // 链接 [text](url) —— 协议白名单，拒绝 javascript:/data:/vbscript:
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, linkText, url) => {
    const trimmedUrl = String(url).trim();
    // 还原 HTML 实体后判断协议（用户输入的 " 会被转成 &quot;）
    const decoded = trimmedUrl.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    // 仅允许 http(s) / mailto / tel 协议，或以 / # 开头的相对锚点
    const safe = /^(https?:|mailto:|tel:|\/|#)/i.test(decoded);
    if (!safe) {
      // 不安全链接，去掉 href，仅保留文本
      return `<a target="_blank" rel="noopener">${linkText}</a>`;
    }
    return `<a href="${trimmedUrl}" target="_blank" rel="noopener noreferrer">${linkText}</a>`;
  });

  // 段落：连续两个换行分隔
  const paragraphs = html.split(/\n{2,}/).map((block) => {
    if (/^\s*<(h\d|ul|ol|pre|blockquote|hr)/.test(block) || block.includes('\u0000CODEBLOCK')) {
      return block;
    }
    const text = block.trim();
    if (!text) return '';
    return `<p>${text.replace(/\n/g, '<br/>')}</p>`;
  }).filter(Boolean);
  html = paragraphs.join('\n');

  // 还原代码块与行内代码
  html = html.replace(/\u0000CODEBLOCK(\d+)\u0000/g, (_, i) => codeBlocks[Number(i)]);
  html = html.replace(/\u0000INLINE(\d+)\u0000/g, (_, i) => inlineCodes[Number(i)]);

  return html;
}

/** 复制文本到剪贴板 */
export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  // 兜底方案
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    document.body.removeChild(ta);
    return false;
  }
}
