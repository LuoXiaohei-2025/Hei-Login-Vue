<script setup>
import { ref } from 'vue';
import { useUserStore } from '@/stores/user';
import authApi from '@/api/auth.js';
import { errorMessage, validatePassword } from '@/utils/index.js';

const userStore = useUserStore();

// 资料表单
const profileForm = ref({
  nickname: userStore.user?.nickname || '',
  avatar: userStore.user?.avatar || '',
});
const profileLoading = ref(false);
const profileError = ref('');
const profileSuccess = ref('');

// 密码表单
const pwdForm = ref({ old_password: '', new_password: '', confirm: '' });
const pwdLoading = ref(false);
const pwdError = ref('');
const pwdSuccess = ref('');
const showOld = ref(false);
const showNew = ref(false);

async function handleProfile() {
  profileError.value = '';
  profileSuccess.value = '';
  profileLoading.value = true;
  try {
    const data = await authApi.updateProfile({
      nickname: profileForm.value.nickname,
      avatar: profileForm.value.avatar,
    });
    userStore.setUser(data);
    profileSuccess.value = '资料更新成功';
  } catch (err) {
    profileError.value = errorMessage(err, '更新失败');
  } finally {
    profileLoading.value = false;
  }
}

async function handlePassword() {
  pwdError.value = '';
  pwdSuccess.value = '';
  if (!pwdForm.value.old_password) {
    pwdError.value = '请输入原密码';
    return;
  }
  const pwdErr = validatePassword(pwdForm.value.new_password);
  if (pwdErr) {
    pwdError.value = pwdErr;
    return;
  }
  if (pwdForm.value.new_password !== pwdForm.value.confirm) {
    pwdError.value = '两次输入的新密码不一致';
    return;
  }
  pwdLoading.value = true;
  try {
    await authApi.changePassword(pwdForm.value.old_password, pwdForm.value.new_password);
    pwdSuccess.value = '密码修改成功';
    pwdForm.value = { old_password: '', new_password: '', confirm: '' };
  } catch (err) {
    pwdError.value = errorMessage(err, '修改失败');
  } finally {
    pwdLoading.value = false;
  }
}
</script>

<template>
  <div class="container page-wrap" style="max-width:720px">
    <h1 class="page-title">个人资料</h1>
    <p class="page-subtitle">管理你的账号信息与密码</p>

    <!-- 基本资料 -->
    <div class="card">
      <h3 class="card-title">基本资料</h3>
      <div v-if="profileError" class="alert alert-error">{{ profileError }}</div>
      <div v-if="profileSuccess" class="alert alert-success">{{ profileSuccess }}</div>
      <form @submit.prevent="handleProfile">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">用户名</label>
            <input class="form-input" :value="userStore.user?.username" disabled />
            <div class="form-hint">用户名注册后不可修改</div>
          </div>
          <div class="form-group">
            <label class="form-label">邮箱</label>
            <input class="form-input" :value="userStore.user?.email" disabled />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">昵称</label>
          <input v-model="profileForm.nickname" class="form-input" placeholder="设置一个昵称" />
        </div>
        <div class="form-group">
          <label class="form-label">头像 URL</label>
          <input v-model="profileForm.avatar" class="form-input" placeholder="https://example.com/avatar.png" />
          <div class="form-hint">填写头像图片地址</div>
        </div>
        <button class="btn btn-primary" type="submit" :disabled="profileLoading">
          {{ profileLoading ? '保存中...' : '保存资料' }}
        </button>
      </form>
    </div>

    <!-- 修改密码 -->
    <div class="card">
      <h3 class="card-title">修改密码</h3>
      <div v-if="pwdError" class="alert alert-error">{{ pwdError }}</div>
      <div v-if="pwdSuccess" class="alert alert-success">{{ pwdSuccess }}</div>
      <form @submit.prevent="handlePassword">
        <div class="form-group">
          <label class="form-label">原密码<span class="required">*</span></label>
          <input v-model="pwdForm.old_password" class="form-input" :type="showOld ? 'text' : 'password'" placeholder="请输入当前密码" autocomplete="current-password" />
        </div>
        <div class="form-group">
          <label class="form-label">新密码<span class="required">*</span></label>
          <input v-model="pwdForm.new_password" class="form-input" :type="showNew ? 'text' : 'password'" placeholder="至少8位，含大小写字母和数字" autocomplete="new-password" />
        </div>
        <div class="form-group">
          <label class="form-label">确认新密码<span class="required">*</span></label>
          <input v-model="pwdForm.confirm" class="form-input" :type="showNew ? 'text' : 'password'" placeholder="再次输入新密码" autocomplete="new-password" />
        </div>
        <button class="btn btn-primary" type="submit" :disabled="pwdLoading">
          {{ pwdLoading ? '修改中...' : '修改密码' }}
        </button>
      </form>
    </div>
  </div>
</template>
