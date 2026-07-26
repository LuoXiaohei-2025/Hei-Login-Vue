<script setup>
import { ref, onMounted } from 'vue';
import AdminNav from '@/components/AdminNav.vue';
import adminApi from '@/api/admin.js';
import { errorMessage } from '@/utils/index.js';

const form = ref({
  site_name: '',
  site_title: '',
  site_description: '',
  site_logo_text: '',
  site_icp: '',
  site_footer: '',
});
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const success = ref('');

const fields = [
  { key: 'site_name', label: '网站名称', placeholder: 'Hei Login' },
  { key: 'site_title', label: '网站标题', placeholder: '浏览器标题' },
  { key: 'site_logo_text', label: 'Logo 文本', placeholder: 'H' },
  { key: 'site_icp', label: '备案号', placeholder: '如：京ICP备XXXXX号' },
  { key: 'site_footer', label: 'Footer 文本', placeholder: 'Powered by Hei Login' },
];

onMounted(async () => {
  loading.value = true;
  error.value = '';
  try {
    const data = await adminApi.getSettings();
    Object.assign(form.value, data);
  } catch (err) {
    error.value = errorMessage(err, '加载设置失败');
  } finally {
    loading.value = false;
  }
});

async function handleSave() {
  saving.value = true;
  error.value = '';
  success.value = '';
  try {
    const data = await adminApi.updateSettings(form.value);
    Object.assign(form.value, data);
    success.value = '设置保存成功';
  } catch (err) {
    error.value = errorMessage(err, '保存失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">网站设置</h1>
    <p class="page-subtitle">配置站点基本信息</p>

    <AdminNav>
      <div class="card" style="max-width:680px">
        <div v-if="loading" class="loading"><span class="loading-spinner"></span><div class="mt-8">加载中...</div></div>

        <template v-else>
          <div v-if="error" class="alert alert-error">{{ error }}</div>
          <div v-if="success" class="alert alert-success">{{ success }}</div>

          <div v-for="f in fields" :key="f.key" class="form-group">
            <label class="form-label">{{ f.label }}</label>
            <input v-model="form[f.key]" class="form-input" :placeholder="f.placeholder" />
          </div>

          <div class="form-group">
            <label class="form-label">网站描述</label>
            <textarea v-model="form.site_description" class="form-textarea" style="min-height:80px;font-family:inherit" placeholder="站点一句话描述"></textarea>
          </div>

          <button class="btn btn-primary" :disabled="saving" @click="handleSave">
            {{ saving ? '保存中...' : '保存设置' }}
          </button>
        </template>
      </div>
    </AdminNav>
  </div>
</template>
