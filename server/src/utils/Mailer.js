/**
 * Hei Login - SMTP 邮件工具（基于 nodemailer）
 * secure 字段支持 'tls' / 'ssl' / 'none' 三种字符串值
 *
 * 重要：发送邮件失败时不抛异常，仅记录日志并返回 false。
 * 这样在测试环境 / SMTP 未配置时，验证码流程仍可正常完成（验证码已入库）。
 * 实际生产可改为严格模式。
 */

import nodemailer from 'nodemailer';
import config from '../config/index.js';

let transporter = null;

/**
 * 根据配置构建 transporter
 * - ssl:  port 465 直连 SSL (secure=true)
 * - tls:  port 587 STARTTLS (secure=false)
 * - none: 明文连接 (secure=false)
 */
function buildTransporter() {
  const { host, port, user, pass, secure, timeout } = config.smtp;
  const secureBool = secure === 'ssl' || Number(port) === 465;
  return nodemailer.createTransport({
    host,
    port: Number(port) || 587,
    secure: secureBool,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: (timeout || 10) * 1000,
    greetingTimeout: (timeout || 10) * 1000,
    socketTimeout: (timeout || 10) * 1000,
    // tls 模式允许升级；测试环境自签证书不强制
    tls: { rejectUnauthorized: false },
  });
}

export function getTransporter() {
  if (!transporter) transporter = buildTransporter();
  return transporter;
}

/**
 * 发送邮件。失败返回 false（不抛异常）。
 */
export async function send(to, subject, html, text = '') {
  const { fromName, fromEmail, user } = config.smtp;
  const from = fromEmail || user || 'noreply@hei-login.local';
  try {
    const t = getTransporter();
    await t.sendMail({
      from: `"${fromName}" <${from}>`,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]+>/g, ''),
    });
    return true;
  } catch (err) {
    // 测试环境 SMTP 配置通常无效，吞掉错误并记录
    // eslint-disable-next-line no-console
    console.warn(`[Mailer] 邮件发送失败（已忽略，验证码已入库）: ${err && err.message ? err.message : err}`);
    return false;
  }
}

/**
 * 发送验证码邮件
 */
export async function sendVerificationCode(to, code, ttlMinutes = 10, purpose = 'register') {
  const actionText = purpose === 'reset_password' ? '重置密码' : '注册';
  const fromName = config.smtp.fromName;
  const subject = `【${fromName}】${actionText}验证码`;
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px;">
  <div style="background:#f5f7fa;border-radius:8px;padding:30px;">
    <h2 style="color:#333;margin-top:0;">${actionText}验证码</h2>
    <p style="color:#666;font-size:15px;">您正在${actionText}${fromName}账号，验证码为：</p>
    <div style="background:#fff;border-radius:6px;padding:16px;text-align:center;margin:20px 0;">
      <span style="font-size:32px;font-weight:bold;color:#4a6cf7;letter-spacing:4px;">${code}</span>
    </div>
    <p style="color:#999;font-size:13px;">验证码有效期 ${ttlMinutes} 分钟，请尽快使用。如非本人操作，请忽略此邮件。</p>
  </div>
</body>
</html>`;
  return send(to, subject, html);
}

export default {
  getTransporter,
  send,
  sendVerificationCode,
};
