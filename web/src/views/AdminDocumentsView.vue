<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import AdminNav from '@/components/AdminNav.vue';
import adminApi from '@/api/admin.js';
import { formatTime, errorMessage } from '@/utils/index.js';

const router = useRouter();
const list = ref([]);
const loading = ref(true);
const error = ref('');

const statusMap = {
  0: { text: '草稿', cls: 'badge-secondary' },
  1: { text: '已发布', cls: 'badge-success' },
};

onMounted(load);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const data = await adminApi.listDocs();
    list.value = data.list || [];
  } catch (err) {
    error.value = errorMessage(err, '加载失败');
  } finally {
    loading.value = false;
  }
}

async function handleDelete(doc) {
  if (!confirm(`确定删除文档「${doc.title}」吗？`)) return;
  try {
    await adminApi.deleteDoc(doc.id);
    await load();
  } catch (err) {
    alert(errorMessage(err, '删除失败'));
  }
}

function statusInfo(status) {
  return statusMap[Number(status)] || statusMap[0];
}
</script>

<template>
  <div class="container page-wrap">
    <div class="page-head">
      <div>
        <h1 class="page-title">文档管理</h1>
        <p class="page-subtitle">管理帮助文档内容</p>
      </div>
      <button class="btn btn-primary" @click="router.push('/admin/documents/new')">+ 新建文档</button>
    </div>

    <AdminNav>
      <div class="card">
        <div v-if="error" class="alert alert-error">{{ error }}</div>

        <div v-if="loading" class="loading"><span class="loading-spinner"></span><div class="mt-8">加载中...</div></div>

        <div v-else-if="!list.length" class="table-empty">
          <div style="font-size:36px;margin-bottom:10px">📄</div>
          <p>暂无文档，点击右上角「新建文档」开始创建</p>
        </div>

        <div v-else class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>标题</th>
                <th>URL 标识</th>
                <th>分类</th>
                <th>排序</th>
                <th>状态</th>
                <th>浏览</th>
                <th>更新时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="doc in list" :key="doc.id">
                <td class="text-mono">#{{ doc.id }}</td>
                <td class="fw-600">{{ doc.title }}</td>
                <td><code class="slug-code">{{ doc.slug }}</code></td>
                <td>{{ doc.category || '-' }}</td>
                <td>{{ doc.sort_order }}</td>
                <td><span class="badge" :class="statusInfo(doc.status).cls">{{ statusInfo(doc.status).text }}</span></td>
                <td>{{ doc.views || 0 }}</td>
                <td class="text-sm">{{ formatTime(doc.updated_at || doc.created_at) }}</td>
                <td>
                  <div class="row-actions">
                    <router-link :to="`/help/${doc.slug}`" class="btn btn-link btn-sm" target="_blank">查看</router-link>
                    <router-link :to="`/admin/documents/${doc.id}/edit`" class="btn btn-link btn-sm">编辑</router-link>
                    <button class="btn btn-link btn-sm text-danger" @click="handleDelete(doc)">删除</button>
                  </div>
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
.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 12px;
}
.slug-code {
  font-family: 'SF Mono', Monaco, Consolas, monospace;
  font-size: 12px;
  background: var(--bg);
  padding: 2px 8px;
  border-radius: 4px;
}
.row-actions {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
</style>
