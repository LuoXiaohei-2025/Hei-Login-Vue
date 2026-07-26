<script setup>
import { ref, onMounted, watch } from 'vue';
import AdminNav from '@/components/AdminNav.vue';
import adminApi from '@/api/admin.js';
import { formatTime, errorMessage } from '@/utils/index.js';

const list = ref([]);
const loading = ref(true);
const error = ref('');
const total = ref(0);
const statusFilter = ref(''); // '' 全部 / 0 待审核 / 1 已通过 / 2 已拒绝 / 3 已禁用

const statusOptions = [
  { value: '', label: '全部' },
  { value: '0', label: '待审核' },
  { value: '1', label: '已通过' },
  { value: '2', label: '已拒绝' },
  { value: '3', label: '已禁用' },
];

const statusMap = {
  0: { text: '待审核', cls: 'badge-warning' },
  1: { text: '已通过', cls: 'badge-success' },
  2: { text: '已拒绝', cls: 'badge-danger' },
  3: { text: '已禁用', cls: 'badge-secondary' },
};

// 拒绝弹窗
const rejecting = ref(null);
const rejectReason = ref('');
const actionLoading = ref(false);

onMounted(load);
watch(statusFilter, load);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const params = {};
    if (statusFilter.value !== '') params.status = statusFilter.value;
    const data = await adminApi.listDevelopers(params);
    list.value = data.list || [];
    total.value = data.total || 0;
  } catch (err) {
    error.value = errorMessage(err, '加载失败');
  } finally {
    loading.value = false;
  }
}

function openReject(dev) {
  rejecting.value = dev;
  rejectReason.value = '';
}

async function confirmReject() {
  if (!rejecting.value) return;
  actionLoading.value = true;
  try {
    await adminApi.rejectDeveloper(rejecting.value.id, rejectReason.value);
    rejecting.value = null;
    await load();
  } catch (err) {
    alert(errorMessage(err, '操作失败'));
  } finally {
    actionLoading.value = false;
  }
}

async function handleApprove(dev) {
  if (!confirm(`确定通过开发者「${dev.email}」的审核吗？`)) return;
  actionLoading.value = true;
  try {
    await adminApi.approveDeveloper(dev.id);
    await load();
  } catch (err) {
    alert(errorMessage(err, '操作失败'));
  } finally {
    actionLoading.value = false;
  }
}

function statusInfo(status) {
  return statusMap[Number(status)] || statusMap[0];
}
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">开发者审核</h1>
    <p class="page-subtitle">审核开发者注册申请</p>

    <AdminNav>
      <div class="card">
        <div class="filter-bar">
          <div class="filter-group">
            <label class="filter-label">状态：</label>
            <select v-model="statusFilter" class="form-select" style="width:auto">
              <option v-for="o in statusOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
          </div>
          <span class="text-muted text-sm">共 {{ total }} 条</span>
        </div>

        <div v-if="error" class="alert alert-error mt-16">{{ error }}</div>

        <div v-if="loading" class="loading"><span class="loading-spinner"></span><div class="mt-8">加载中...</div></div>

        <div v-else-if="!list.length" class="table-empty">
          <div style="font-size:36px;margin-bottom:10px">👥</div>
          <p>暂无开发者数据</p>
        </div>

        <div v-else class="table-wrap mt-16">
          <table class="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>邮箱</th>
                <th>QQ</th>
                <th>状态</th>
                <th>注册时间</th>
                <th>最后登录</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="dev in list" :key="dev.id">
                <td class="text-mono">#{{ dev.id }}</td>
                <td>{{ dev.email }}</td>
                <td>{{ dev.qq }}</td>
                <td>
                  <span class="badge" :class="statusInfo(dev.status).cls">{{ statusInfo(dev.status).text }}</span>
                  <div v-if="Number(dev.status) === 2 && dev.reject_reason" class="text-sm text-danger mt-8">
                    拒绝原因：{{ dev.reject_reason }}
                  </div>
                </td>
                <td class="text-sm">{{ formatTime(dev.created_at) }}</td>
                <td class="text-sm">{{ formatTime(dev.last_login_at) }}</td>
                <td>
                  <div class="row-actions">
                    <button v-if="Number(dev.status) !== 1" class="btn btn-success btn-sm" @click="handleApprove(dev)">通过</button>
                    <button v-if="Number(dev.status) !== 2" class="btn btn-danger btn-sm" @click="openReject(dev)">拒绝</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </AdminNav>

    <!-- 拒绝弹窗 -->
    <div v-if="rejecting" class="modal-overlay" @click.self="rejecting = null">
      <div class="modal">
        <div class="modal-header">
          <div class="modal-title">拒绝开发者申请</div>
          <button class="modal-close" @click="rejecting = null">×</button>
        </div>
        <div class="modal-body">
          <p>确定拒绝 <strong>{{ rejecting.email }}</strong> 的开发者申请吗？</p>
          <div class="form-group">
            <label class="form-label">拒绝原因（可选）</label>
            <textarea v-model="rejectReason" class="form-textarea" placeholder="请填写拒绝原因，便于申请人改进"></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="rejecting = null">取消</button>
          <button class="btn btn-danger" :disabled="actionLoading" @click="confirmReject">{{ actionLoading ? '处理中...' : '确认拒绝' }}</button>
        </div>
      </div>
    </div>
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
.filter-label {
  font-weight: 500;
  font-size: 14px;
}
.row-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
</style>
