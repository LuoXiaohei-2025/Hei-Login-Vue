<script setup>
import { ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useUserStore } from '@/stores/user';
import { errorMessage } from '@/utils/index.js';

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();

const account = ref('');
const password = ref('');
const loading = ref(false);
const error = ref('');
const showPassword = ref(false);

async function handleSubmit() {
  error.value = '';
  if (!account.value || !password.value) {
    error.value = '请输入账号和密码';
    return;
  }
  loading.value = true;
  try {
    await userStore.login(account.value, password.value);
    const redirect = route.query.redirect;
    router.push(typeof redirect === 'string' ? redirect : '/dashboard');
  } catch (err) {
    error.value = errorMessage(err, '登录失败');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-card card">
      <h1 class="auth-title">欢迎登录</h1>
      <p class="auth-subtitle">使用你的 Hei Login 账号登录</p>

      <div v-if="error" class="alert alert-error">{{ error }}</div>

      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label class="form-label">账号<span class="required">*</span></label>
          <input
            v-model="account"
            class="form-input"
            type="text"
            placeholder="用户名或邮箱"
            autocomplete="username"
            autofocus
          />
        </div>

        <div class="form-group">
          <label class="form-label">密码<span class="required">*</span></label>
          <div class="password-field">
            <input
              v-model="password"
              class="form-input"
              :type="showPassword ? 'text' : 'password'"
              placeholder="请输入密码"
              autocomplete="current-password"
            />
            <button type="button" class="toggle-pwd" @click="showPassword = !showPassword">
              {{ showPassword ? '隐藏' : '显示' }}
            </button>
          </div>
        </div>

        <button class="btn btn-primary btn-block" type="submit" :disabled="loading">
          {{ loading ? '登录中...' : '登录' }}
        </button>
      </form>

      <div class="auth-links">
        <router-link to="/forgot">忘记密码？</router-link>
        <span class="link-divider">·</span>
        <router-link to="/register">注册新账号</router-link>
      </div>

      <div class="auth-hint">
        开发者请前往
        <router-link to="/developer/login">开发者登录</router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  max-width: 420px;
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
.password-field {
  position: relative;
}
.toggle-pwd {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: var(--text-light);
  cursor: pointer;
  font-size: 13px;
  padding: 4px 8px;
}
.toggle-pwd:hover {
  color: var(--primary);
}
.auth-links {
  text-align: center;
  margin-top: 20px;
  font-size: 14px;
}
.link-divider {
  margin: 0 8px;
  color: var(--text-lighter);
}
.auth-hint {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
  text-align: center;
  font-size: 13px;
  color: var(--text-light);
}
</style>
