import { ref, onBeforeUnmount } from 'vue';
import authApi from '@/api/auth.js';
import { isEmail, errorMessage } from '@/utils/index.js';

/**
 * 发送邮箱验证码倒计时组合式函数
 * @param {object} opts
 * @param {string} opts.purpose - register | reset_password | developer_register
 */
export function useSendCode(opts = {}) {
  const purpose = opts.purpose || 'register';
  const countdown = ref(0);
  const sending = ref(false);
  const error = ref('');
  const success = ref('');
  let timer = null;

  function tick() {
    if (countdown.value <= 0) {
      clearInterval(timer);
      timer = null;
      return;
    }
    countdown.value -= 1;
  }

  /**
   * 发送验证码
   * @param {string} email
   */
  async function send(email) {
    error.value = '';
    success.value = '';
    if (sending.value || countdown.value > 0) return;
    if (!email) {
      error.value = '请先输入邮箱';
      return false;
    }
    if (!isEmail(email)) {
      error.value = '邮箱格式不正确';
      return false;
    }
    sending.value = true;
    try {
      await authApi.sendCode(email, purpose);
      success.value = '验证码已发送，请查收邮箱';
      countdown.value = 60;
      timer = setInterval(tick, 1000);
      return true;
    } catch (err) {
      error.value = errorMessage(err, '验证码发送失败');
      return false;
    } finally {
      sending.value = false;
    }
  }

  onBeforeUnmount(() => {
    if (timer) clearInterval(timer);
  });

  return { countdown, sending, error, success, send };
}
