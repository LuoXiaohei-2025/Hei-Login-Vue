<script setup>
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useSendCode } from '@/composables/useSendCode.js';
import developerApi from '@/api/developer.js';
import { errorMessage, validatePassword } from '@/utils/index.js';

const router = useRouter();
const { countdown, sending, error: codeError, success: codeSuccess, send } = useSendCode({ purpose: 'developer_register' });

const form = ref({
  email: '',
  qq: '',
  password: '',
  confirm: '',
  email_code: '',
});
const loading = ref(false);
const error = ref('');
const successMsg = ref('');

const passwordOk = computed(() => !validatePassword(form.value.password));

async function handleSendCode() {
  await send(form.value.email);
}

async function handleSubmit() {
  error.value = '';
  if (!form.value.email) {
    error.value = '请输入邮箱';
    return;
  }
  if (!/^[1-9][0-9]{4,11}$/.test(form.value.qq)) {
    error.value = 'QQ号格式不正确（5-12位数字）';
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
    await developerApi.register({
      email: form.value.email,
      qq: form.value.qq,
      password: form.value.password,
      email_code: form.value.email_code,
    });
    successMsg.value = '注册申请已提交，请等待管理员审核。审核通过后即可登录开发者中心。';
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
      <h1 class="auth-title">申请开发者</h1>
      <p class="auth-subtitle">注册开发者账号，审核通过后可管理后台与 API</p>

      <div v-if="successMsg" class="alert alert-success">
        {{ successMsg }}
        <div class="mt-8"><router-link to="/developer/login">前往开发者登录</router-link></div>
      </div>

      <form v-else @submit.prevent="handleSubmit">
        <div v-if="error" class="alert alert-error">{{ error }}</div>
        <div v-if="codeSuccess" class="alert alert-success">{{ codeSuccess }}</div>

        <div class="form-group">
          <label class="form-label">邮箱<span class="required">*</span></label>
          <input v-model="form.email" class="form-input" type="email" placeholder="developer@example.com" autocomplete="email" />
        </div>
        <div class="form-group">
          <label class="form-label">QQ号<span class="required">*</span></label>
          <input v-model="form.qq" class="form-input" type="text" placeholder="5-12位数字" maxlength="12" />
          <div class="form-hint">便于管理员联系审核</div>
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
          <div v-if="form.password" class="form-hint" :class="{ 'form-error': !passwordOk }">
            {{ passwordOk ? '密码强度合格' : '至少8位，需含大小写字母和数字' }}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">确认密码<span class="required">*</span></label>
          <input v-model="form.confirm" class="form-input" type="password" placeholder="再次输入密码" autocomplete="new-password" />
        </div>

        <button class="btn btn-primary btn-block" type="submit" :disabled="loading">
          {{ loading ? '提交中...' : '提交申请' }}
        </button>
      </form>

      <div class="auth-links">
        已是开发者？<router-link to="/developer/login">立即登录</router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-page { max-width: 460px; margin: 40px auto; padding: 0 16px; }
.auth-card { padding: 36px 32px; }
.auth-title { font-size: 24px; text-align: center; margin-bottom: 6px; }
.auth-subtitle { text-align: center; color: var(--text-light); margin-bottom: 28px; }
.auth-links { text-align: center; margin-top: 20px; font-size: 14px; }
</style>
