<script setup>
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useSendCode } from '@/composables/useSendCode.js';
import authApi from '@/api/auth.js';
import { errorMessage, validatePassword } from '@/utils/index.js';

const router = useRouter();
const step = ref(1);
const form = ref({
  email: '',
  email_code: '',
  new_password: '',
  confirm: '',
});
const loading = ref(false);
const error = ref('');
const successMsg = ref('');

const { countdown, sending, error: codeError, success: codeSuccess, send } = useSendCode({ purpose: 'reset_password' });

const passwordOk = computed(() => !validatePassword(form.value.new_password));

async function handleSendCode() {
  await send(form.value.email);
}

async function handleNext() {
  error.value = '';
  if (!form.value.email) {
    error.value = '请输入邮箱';
    return;
  }
  // 验证码发送后进入下一步
  step.value = 2;
}

async function handleSubmit() {
  error.value = '';
  if (!form.value.email_code) {
    error.value = '请输入验证码';
    return;
  }
  if (!passwordOk.value) {
    error.value = validatePassword(form.value.new_password);
    return;
  }
  if (form.value.new_password !== form.value.confirm) {
    error.value = '两次输入的密码不一致';
    return;
  }
  loading.value = true;
  try {
    await authApi.resetPassword(form.value.email, form.value.email_code, form.value.new_password);
    successMsg.value = '密码重置成功，请使用新密码登录';
    setTimeout(() => router.push('/login'), 1500);
  } catch (err) {
    error.value = errorMessage(err, '重置失败');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-card card">
      <h1 class="auth-title">找回密码</h1>
      <p class="auth-subtitle">通过邮箱验证码重置你的密码</p>

      <div class="steps">
        <div class="step" :class="{ active: step >= 1, done: step > 1 }">1. 验证邮箱</div>
        <div class="step-line" :class="{ active: step > 1 }"></div>
        <div class="step" :class="{ active: step >= 2 }">2. 设置新密码</div>
      </div>

      <div v-if="error" class="alert alert-error">{{ error }}</div>
      <div v-if="successMsg" class="alert alert-success">{{ successMsg }}</div>

      <!-- 步骤1：邮箱 + 发送验证码 -->
      <form v-if="step === 1" @submit.prevent="handleNext">
        <div class="form-group">
          <label class="form-label">注册邮箱<span class="required">*</span></label>
          <input v-model="form.email" class="form-input" type="email" placeholder="you@example.com" autocomplete="email" />
          <div class="form-hint">输入注册时使用的邮箱，我们将向其发送验证码</div>
        </div>

        <div class="form-group">
          <label class="form-label">发送验证码</label>
          <button class="btn btn-secondary btn-block" type="button" :disabled="sending || countdown > 0 || !form.email" @click="handleSendCode">
            {{ countdown > 0 ? `${countdown}s 后可重发` : (sending ? '发送中...' : '发送验证码到邮箱') }}
          </button>
          <div v-if="codeError" class="form-error">{{ codeError }}</div>
          <div v-if="codeSuccess" class="form-hint text-success">{{ codeSuccess }}</div>
        </div>

        <button class="btn btn-primary btn-block" type="submit">下一步</button>
      </form>

      <!-- 步骤2：验证码 + 新密码 -->
      <form v-else @submit.prevent="handleSubmit">
        <div class="form-group">
          <label class="form-label">邮箱验证码<span class="required">*</span></label>
          <input v-model="form.email_code" class="form-input" type="text" placeholder="请输入收到的验证码" maxlength="10" />
          <button type="button" class="btn btn-link btn-sm" :disabled="countdown > 0 || sending" @click="handleSendCode">
            {{ countdown > 0 ? `${countdown}s` : '重新发送' }}
          </button>
        </div>

        <div class="form-group">
          <label class="form-label">新密码<span class="required">*</span></label>
          <input v-model="form.new_password" class="form-input" type="password" placeholder="至少8位，含大小写字母和数字" autocomplete="new-password" />
          <div v-if="form.new_password" class="form-hint" :class="{ 'form-error': !passwordOk }">
            {{ passwordOk ? '密码强度合格' : '至少8位，需含大小写字母和数字' }}
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">确认新密码<span class="required">*</span></label>
          <input v-model="form.confirm" class="form-input" type="password" placeholder="再次输入新密码" autocomplete="new-password" />
        </div>

        <div class="btn-row">
          <button class="btn btn-secondary" type="button" @click="step = 1">上一步</button>
          <button class="btn btn-primary" type="submit" :disabled="loading">
            {{ loading ? '重置中...' : '重置密码' }}
          </button>
        </div>
      </form>

      <div class="auth-links">
        想起密码了？<router-link to="/login">返回登录</router-link>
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
  margin-bottom: 24px;
}
.steps {
  display: flex;
  align-items: center;
  margin-bottom: 28px;
  font-size: 13px;
}
.step {
  color: var(--text-lighter);
  white-space: nowrap;
}
.step.active {
  color: var(--primary);
  font-weight: 600;
}
.step.done {
  color: var(--success);
}
.step-line {
  flex: 1;
  height: 2px;
  background: var(--border);
  margin: 0 10px;
}
.step-line.active {
  background: var(--primary);
}
.btn-row {
  display: flex;
  gap: 12px;
}
.btn-row .btn {
  flex: 1;
}
.auth-links {
  text-align: center;
  margin-top: 20px;
  font-size: 14px;
}
</style>
