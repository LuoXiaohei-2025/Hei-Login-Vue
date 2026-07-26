<script setup>
import { ref, onMounted } from 'vue';
import AdminNav from '@/components/AdminNav.vue';
import adminApi from '@/api/admin.js';
import { formatTime, errorMessage } from '@/utils/index.js';

const list = ref([]);
const loading = ref(true);
const error = ref('');
const typeFilter = ref('');

const form = ref({
  type: 'ip',
  target: '',
  reason: '',
  expires_at: '',
});
const adding = ref(false);
const addError = ref('');

const typeOptions = [
  { value: '', label: '全部' },
  { value: 'ip', label: 'IP' },
  { value: 'account', label: '账户' },
];

onMounted(load);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const params = {};
    if (typeFilter.value) params.type = typeFilter.value;
    const data = await adminApi.listBlacklist(params);
    list.value = data.list || [];
  } catch (err) {
    error.value = errorMessage(err, '加载失败');
  } finally {
    loading.value = false;
  }
}

async function handleAdd() {
  addError.value = '';
  if (!form.value.target) {
    addError.value = '请输入封禁目标';
    return;
  }
  adding.value = true;
  try {
    await adminApi.addBlacklist({
      type: form.value.type,
      target: form.value.target,
      reason: form.value.reason || undefined,
      expires_at: form.value.expires_at || undefined,
    });
    form.value = { type: 'ip', target: '', reason: '', expires_at: '' };
    await load();
  } catch (err) {
    addError.value = errorMessage(err, '添加失败');
  } finally {
    adding.value = false;
  }
}

async function handleDelete(item) {
  if (!confirm(`确定删除黑名单条目「${item.target}」吗？`)) return;
  try {
    await adminApi.deleteBlacklist(item.id);
    await load();
  } catch (err) {
    alert(errorMessage(err, '删除失败'));
  }
}

function typeText(type) {
  return type === 'ip' ? 'IP' : '账户';
}
function typeBadge(type) {
  return type === 'ip' ? 'badge-info' : 'badge-warning';
}
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">黑名单管理</h1>
    <p class="page-subtitle">封禁 IP 或账户，阻断恶意访问</p>

    <AdminNav>
      <!-- 添加黑名单 -->
      <div class="card">
        <h3 class="card-title">添加黑名单</h3>
        <div v-if="addError" class="alert alert-error">{{ addError }}</div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">类型</label>
            <select v-model="form.type" class="form-select">
              <option value="ip">IP</option>
              <option value="account">账户</option>
            </select>
          </div>
          <div class="form-group" style="flex:2">
            <label class="form-label">目标<span class="required">*</span></label>
            <input v-model="form.target" class="form-input" :placeholder="form.type === 'ip' ? 'IP 或 CIDR，如 1.2.3.4 或 10.0.0.0/24' : '用户 ID（数字）'" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group" style="flex:2">
            <label class="form-label">原因</label>
            <input v-model="form.reason" class="form-input" placeholder="封禁原因（可选）" />
          </div>
          <div class="form-group">
            <label class="form-label">过期时间</label>
            <input v-model="form.expires_at" class="form-input" type="datetime-local" />
            <div class="form-hint">留空表示永久封禁</div>
          </div>
        </div>
        <button class="btn btn-primary" :disabled="adding" @click="handleAdd">{{ adding ? '添加中...' : '添加黑名单' }}</button>
      </div>

      <!-- 黑名单列表 -->
      <div class="card">
        <div class="filter-bar">
          <h3 class="card-title" style="margin:0;border:0;padding:0">黑名单列表</h3>
          <div class="filter-group">
            <select v-model="typeFilter" class="form-select" style="width:auto" @change="load">
              <option v-for="o in typeOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
            <button class="btn btn-secondary btn-sm" @click="load">刷新</button>
          </div>
        </div>

        <div v-if="error" class="alert alert-error mt-16">{{ error }}</div>

        <div v-if="loading" class="loading"><span class="loading-spinner"></span><div class="mt-8">加载中...</div></div>

        <div v-else-if="!list.length" class="table-empty mt-16">
          <div style="font-size:36px;margin-bottom:10px">🛡️</div>
          <p>暂无黑名单记录</p>
        </div>

        <div v-else class="table-wrap mt-16">
          <table class="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>类型</th>
                <th>目标</th>
                <th>原因</th>
                <th>状态</th>
                <th>过期时间</th>
                <th>创建时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in list" :key="item.id">
                <td class="text-mono">#{{ item.id }}</td>
                <td><span class="badge" :class="typeBadge(item.type)">{{ typeText(item.type) }}</span></td>
                <td class="text-mono">{{ item.target }}</td>
                <td>{{ item.reason || '-' }}</td>
                <td>
                  <span v-if="item.is_active" class="badge badge-danger">生效中</span>
                  <span v-else class="badge badge-secondary">已过期</span>
                </td>
                <td class="text-sm">{{ item.expires_at ? formatTime(item.expires_at) : '永久' }}</td>
                <td class="text-sm">{{ formatTime(item.created_at) }}</td>
                <td>
                  <button class="btn btn-link btn-sm text-danger" @click="handleDelete(item)">删除</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </AdminNav>
  </div>
</template>

<style scoped>
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.filter-group {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
