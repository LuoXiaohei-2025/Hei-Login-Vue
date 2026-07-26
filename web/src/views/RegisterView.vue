<script setup>
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useUserStore } from '@/stores/user';
import { useSendCode } from '@/composables/useSendCode.js';
import authApi from '@/api/auth.js';
import { errorMessage, validatePassword } from '@/utils/index.js';

const router = useRouter();
const userStore = useUserStore();
const { countdown, sending, error: codeError, success: codeSuccess, send } = useSendCode({ purpose: 'register' });

const form = ref({
  username: '',
  email: '',
  password: '',
  confirm: '',
  email_code: '',
});
const loading = ref(false);
const error = ref('');

const passwordHint = computed(() => {
  const pwd = form.value.password;
  if (!pwd) return '';
  const err = validatePassword(pwd);
  return err || '密码强度合格';
});
const passwordOk = computed(() => !validatePassword(form.value.password));

function checkUsername() {
  if (form.value.username && !/^[a-zA-Z0-9_]{3,50}$/.test(form.value.username)) {
    return '用户名仅允许3-50位字母、数字、下划线';
  }
  return '';
}

async function handleSendCode() {
  await send(form.value.email);
}

async function handleSubmit() {
  error.value = '';
  const nameErr = checkUsername();
  if (nameErr) {
    error.value = nameErr;
    return;
  }
  if (!form.value.email) {
    error.value = '请输入邮箱';
    return;
  }
  if (!passwordOk.value) {
    error.value = validatePassword(form.value.password);
    return;
  }
  if (form.value.password !== form.value.confirm) {
    error.value = '两次输入的密码不一致';
    return;
  }
  if (!form.value.email_code) {
    error.value = '请输入邮箱验证码';
    return;
  }
  loading.value = true;
  try {
    await userStore.login; // ensure store
    const data = await authApi.register({
      username: form.value.username,
      email: form.value.email,
      password: form.value.password,
      email_code: form.value.email_code,
    });
    // 注册成功后自动登录
    userStore.token = data.token.access_token;
    userStore.refreshToken = data.token.refresh_token;
    localStorage.setItem('access_token', userStore.token);
    localStorage.setItem('refresh_token', userStore.refreshToken);
    userStore.user = data.user;
    router.push('/dashboard');
  } catch (err) {
    error.value = errorMessage(err, '注册失败');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-card card">
      <h1 class="auth-title">创建账号</h1>
      <p class="auth-subtitle">注册即可使用统一账号通行证</p>

      <div v-if="error" class="alert alert-error">{{ error }}</div>
      <div v-if="codeSuccess" class="alert alert-success">{{ codeSuccess }}</div>

      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label class="form-label">用户名<span class="required">*</span></label>
          <input v-model="form.username" class="form-input" type="text" placeholder="3-50位字母、数字、下划线" autocomplete="username" />
        </div>

        <div class="form-group">
          <label class="form-label">邮箱<span class="required">*</span></label>
          <input v-model="form.email" class="form-input" type="email" placeholder="you@example.com" autocomplete="email" />
        </div>

        <div class="form-group">
          <label class="form-label">邮箱验证码<span class="required">*</span></label>
          <div class="input-group">
            <input v-model="form.email_code" class="form-input" type="text" placeholder="请输入邮箱验证码" maxlength="10" />
            <button class="btn btn-secondary" type="button" :disabled="sending || countdown > 0" @click="handleSendCode">
              {{ countdown > 0 ? `${countdown}s` : (sending ? '发送中' : '发送验证码') }}
            </button>
          </div>
          <div v-if="codeError" class="form-error">{{ codeError }}</div>
        </div>

        <div class="form-group">
          <label class="form-label">密码<span class="required">*</span></label>
          <input v-model="form.password" class="form-input" type="password" placeholder="至少8位，含大小写字母和数字" autocomplete="new-password" />
          <div v-if="passwordHint" class="form-hint" :class="{ 'form-error': !passwordOk }">{{ passwordHint }}</div>
        </div>

        <div class="form-group">
          <label class="form-label">确认密码<span class="required">*</span></label>
          <input v-model="form.confirm" class="form-input" type="password" placeholder="再次输入密码" autocomplete="new-password" />
        </div>

        <button class="btn btn-primary btn-block" type="submit" :disabled="loading">
          {{ loading ? '注册中...' : '注册' }}
        </button>
      </form>

      <div class="auth-links">
        已有账号？<router-link to="/login">立即登录</router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  max-width: 460px;
  margin: 40px auto;
  padding: 0 16px;
}
.auth-card {
  padding: 36px 32px;
}
.auth-title {
  font-size: 24px;
  text-align: center;
  margin-bottom: 6px;
}
.auth-subtitle {
  text-align: center;
  color: var(--text-light);
  margin-bottom: 28px;
}
.auth-links {
  text-align: center;
  margin-top: 20px;
  font-size: 14px;
}
</style>
