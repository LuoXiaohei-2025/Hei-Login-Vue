<script setup>
import { ref, onMounted } from 'vue';
import appsApi from '@/api/apps.js';
import { formatTime, errorMessage, copyToClipboard } from '@/utils/index.js';

const apps = ref([]);
const loading = ref(true);
const error = ref('');

// 创建应用弹窗
const showCreate = ref(false);
const creating = ref(false);
const form = ref({
  name: '',
  description: '',
  homepage_url: '',
  redirect_uri: '',
});
const createError = ref('');

// 一次性 secret 显示
const secretResult = ref(null);

// 重置密钥结果
const resetResult = ref(null);

// 编辑应用
const editingApp = ref(null);
const editForm = ref({});

onMounted(loadApps);

async function loadApps() {
  loading.value = true;
  error.value = '';
  try {
    const data = await appsApi.list(1, 100);
    apps.value = data.list || [];
  } catch (err) {
    error.value = errorMessage(err, '加载应用列表失败');
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  form.value = { name: '', description: '', homepage_url: '', redirect_uri: '' };
  createError.value = '';
  showCreate.value = true;
}

async function handleCreate() {
  createError.value = '';
  if (!form.value.name) {
    createError.value = '请输入应用名称';
    return;
  }
  creating.value = true;
  try {
    const data = await appsApi.create({
      name: form.value.name,
      description: form.value.description || undefined,
      homepage_url: form.value.homepage_url || undefined,
      redirect_uri: form.value.redirect_uri || undefined,
    });
    secretResult.value = data;
    showCreate.value = false;
    await loadApps();
  } catch (err) {
    createError.value = errorMessage(err, '创建失败');
  } finally {
    creating.value = false;
  }
}

function openEdit(app) {
  editingApp.value = app;
  editForm.value = {
    name: app.name,
    description: app.description || '',
    homepage_url: app.homepage_url || '',
    redirect_uri: app.redirect_uri || '',
  };
}

async function handleEdit() {
  try {
    await appsApi.update(editingApp.value.id, editForm.value);
    editingApp.value = null;
    await loadApps();
  } catch (err) {
    alert(errorMessage(err, '更新失败'));
  }
}

async function handleDelete(app) {
  if (!confirm(`确定删除应用「${app.name}」吗？此操作不可恢复。`)) return;
  try {
    await appsApi.remove(app.id);
    await loadApps();
  } catch (err) {
    alert(errorMessage(err, '删除失败'));
  }
}

async function handleResetSecret(app) {
  if (!confirm(`确定重置应用「${app.name}」的密钥吗？旧密钥将立即失效。`)) return;
  try {
    const data = await appsApi.resetSecret(app.id);
    resetResult.value = { app, ...data };
  } catch (err) {
    alert(errorMessage(err, '重置失败'));
  }
}

async function handleCopy(text) {
  const ok = await copyToClipboard(text);
  if (ok) alert('已复制到剪贴板');
}

function statusBadge(status) {
  return Number(status) === 1 ? 'badge-success' : 'badge-danger';
}
function statusText(status) {
  return Number(status) === 1 ? '启用' : '禁用';
}
</script>

<template>
  <div class="container page-wrap">
    <div class="page-head">
      <div>
        <h1 class="page-title">应用管理</h1>
        <p class="page-subtitle">管理你的 OAuth 应用与密钥</p>
      </div>
      <button class="btn btn-primary" @click="openCreate">+ 创建应用</button>
    </div>

    <div v-if="error" class="alert alert-error">{{ error }}</div>

    <div class="card">
      <div v-if="loading" class="loading"><span class="loading-spinner"></span><div class="mt-8">加载中...</div></div>
      <div v-else-if="!apps.length" class="table-empty">
        <div style="font-size:36px;margin-bottom:10px">🧩</div>
        <p>还没有应用，点击右上角「创建应用」开始接入</p>
      </div>
      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>名称</th>
              <th>App Key</th>
              <th>状态</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="app in apps" :key="app.id">
              <td>
                <div class="fw-600">{{ app.name }}</div>
                <div class="text-sm text-muted">{{ app.description || '-' }}</div>
              </td>
              <td>
                <code class="app-key">{{ app.app_key }}</code>
              </td>
              <td><span class="badge" :class="statusBadge(app.status)">{{ statusText(app.status) }}</span></td>
              <td class="text-sm">{{ formatTime(app.created_at) }}</td>
              <td>
                <div class="row-actions">
                  <button class="btn btn-link btn-sm" @click="openEdit(app)">编辑</button>
                  <button class="btn btn-link btn-sm" @click="handleResetSecret(app)">重置密钥</button>
                  <button class="btn btn-link btn-sm text-danger" @click="handleDelete(app)">删除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 创建应用弹窗 -->
    <div v-if="showCreate" class="modal-overlay" @click.self="showCreate = false">
      <div class="modal">
        <div class="modal-header">
          <div class="modal-title">创建应用</div>
          <button class="modal-close" @click="showCreate = false">×</button>
        </div>
        <div class="modal-body">
          <div v-if="createError" class="alert alert-error">{{ createError }}</div>
          <div class="form-group">
            <label class="form-label">应用名称<span class="required">*</span></label>
            <input v-model="form.name" class="form-input" placeholder="例如：我的博客" />
          </div>
          <div class="form-group">
            <label class="form-label">应用描述</label>
            <input v-model="form.description" class="form-input" placeholder="简要描述应用用途" />
          </div>
          <div class="form-group">
            <label class="form-label">主页地址</label>
            <input v-model="form.homepage_url" class="form-input" placeholder="https://example.com" />
          </div>
          <div class="form-group">
            <label class="form-label">回调地址</label>
            <textarea v-model="form.redirect_uri" class="form-textarea" style="min-height:80px" placeholder="OAuth 授权回调地址，每行一个"></textarea>
            <div class="form-hint">多个回调地址请换行分隔</div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="showCreate = false">取消</button>
          <button class="btn btn-primary" :disabled="creating" @click="handleCreate">{{ creating ? '创建中...' : '创建' }}</button>
        </div>
      </div>
    </div>

    <!-- 编辑应用弹窗 -->
    <div v-if="editingApp" class="modal-overlay" @click.self="editingApp = null">
      <div class="modal">
        <div class="modal-header">
          <div class="modal-title">编辑应用</div>
          <button class="modal-close" @click="editingApp = null">×</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label class="form-label">应用名称<span class="required">*</span></label>
            <input v-model="editForm.name" class="form-input" />
          </div>
          <div class="form-group">
            <label class="form-label">应用描述</label>
            <input v-model="editForm.description" class="form-input" />
          </div>
          <div class="form-group">
            <label class="form-label">主页地址</label>
            <input v-model="editForm.homepage_url" class="form-input" />
          </div>
          <div class="form-group">
            <label class="form-label">回调地址</label>
            <textarea v-model="editForm.redirect_uri" class="form-textarea" style="min-height:80px"></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="editingApp = null">取消</button>
          <button class="btn btn-primary" @click="handleEdit">保存</button>
        </div>
      </div>
    </div>

    <!-- App Secret 一次性展示弹窗（创建后） -->
    <div v-if="secretResult" class="modal-overlay" @click.self="secretResult = null">
      <div class="modal">
        <div class="modal-header">
          <div class="modal-title">应用创建成功</div>
          <button class="modal-close" @click="secretResult = null">×</button>
        </div>
        <div class="modal-body">
          <div class="alert alert-warning">
            <strong>请立即保存你的 App Secret！</strong>
            出于安全考虑，App Secret 仅在创建时显示一次，关闭后将无法再次查看。
          </div>
          <div class="form-group">
            <label class="form-label">App Key</label>
            <div class="copy-row">
              <code class="secret-code">{{ secretResult.app_key }}</code>
              <button class="btn btn-secondary btn-sm" @click="handleCopy(secretResult.app_key)">复制</button>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">App Secret</label>
            <div class="copy-row">
              <code class="secret-code">{{ secretResult.app_secret }}</code>
              <button class="btn btn-secondary btn-sm" @click="handleCopy(secretResult.app_secret)">复制</button>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-primary" @click="secretResult = null">我已保存</button>
        </div>
      </div>
    </div>

    <!-- 重置密钥结果弹窗 -->
    <div v-if="resetResult" class="modal-overlay" @click.self="resetResult = null">
      <div class="modal">
        <div class="modal-header">
          <div class="modal-title">密钥重置成功</div>
          <button class="modal-close" @click="resetResult = null">×</button>
        </div>
        <div class="modal-body">
          <div class="alert alert-warning">
            <strong>请立即保存新的 App Secret！</strong>
            旧密钥已失效，新密钥仅显示一次。
          </div>
          <div class="form-group">
            <label class="form-label">App Key</label>
            <div class="copy-row">
              <code class="secret-code">{{ resetResult.app_key }}</code>
              <button class="btn btn-secondary btn-sm" @click="handleCopy(resetResult.app_key)">复制</button>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">新 App Secret</label>
            <div class="copy-row">
              <code class="secret-code">{{ resetResult.app_secret }}</code>
              <button class="btn btn-secondary btn-sm" @click="handleCopy(resetResult.app_secret)">复制</button>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-primary" @click="resetResult = null">我已保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 12px;
}
.app-key {
  font-family: 'SF Mono', Monaco, Consolas, monospace;
  font-size: 12px;
  background: var(--bg);
  padding: 2px 8px;
  border-radius: 4px;
  color: var(--text);
}
.row-actions {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.copy-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.secret-code {
  flex: 1;
  font-family: 'SF Mono', Monaco, Consolas, monospace;
  font-size: 13px;
  background: var(--bg);
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  word-break: break-all;
}
</style>
