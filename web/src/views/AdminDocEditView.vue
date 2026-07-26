<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import AdminNav from '@/components/AdminNav.vue';
import adminApi from '@/api/admin.js';
import { renderMarkdown, errorMessage } from '@/utils/index.js';

const router = useRouter();
const route = useRoute();

const isEdit = computed(() => !!route.params.id);
const loading = ref(false);
const saving = ref(false);
const error = ref('');

const form = ref({
  title: '',
  slug: '',
  category: '默认',
  sort_order: 0,
  status: 1,
  content: '',
});

const showPreview = ref(true);
const previewHtml = computed(() => renderMarkdown(form.value.content));

onMounted(async () => {
  if (isEdit.value) {
    loading.value = true;
    try {
      const data = await adminApi.listDocs();
      const doc = (data.list || []).find((d) => String(d.id) === String(route.params.id));
      if (!doc) {
        error.value = '文档不存在';
        return;
      }
      form.value = {
        title: doc.title || '',
        slug: doc.slug || '',
        category: doc.category || '默认',
        sort_order: Number(doc.sort_order) || 0,
        status: Number(doc.status),
        content: doc.content || '',
      };
    } catch (err) {
      error.value = errorMessage(err, '加载文档失败');
    } finally {
      loading.value = false;
    }
  } else {
    // 新建：默认填充示例内容
    form.value.content = '# 文档标题\n\n在此输入 Markdown 内容...\n\n## 小节\n\n- 列表项 1\n- 列表项 2\n';
  }
});

async function handleSave() {
  error.value = '';
  if (!form.value.title) {
    error.value = '请输入文档标题';
    return;
  }
  if (!form.value.slug) {
    error.value = '请输入 URL 标识';
    return;
  }
  if (!/^[a-z0-9\-_]+$/i.test(form.value.slug)) {
    error.value = 'URL 标识只能包含字母、数字、横线和下划线';
    return;
  }
  if (!form.value.content) {
    error.value = '请输入文档内容';
    return;
  }
  saving.value = true;
  try {
    if (isEdit.value) {
      await adminApi.updateDoc(route.params.id, form.value);
    } else {
      await adminApi.createDoc(form.value);
    }
    router.push('/admin/documents');
  } catch (err) {
    error.value = errorMessage(err, '保存失败');
  } finally {
    saving.value = false;
  }
}

function handleCancel() {
  if (confirm('确定放弃当前编辑并返回吗？未保存的内容将丢失。')) {
    router.push('/admin/documents');
  }
}
</script>

<template>
  <div class="container page-wrap">
    <div class="page-head">
      <div>
        <h1 class="page-title">{{ isEdit ? '编辑文档' : '新建文档' }}</h1>
        <p class="page-subtitle">{{ isEdit ? '修改文档内容与配置' : '创建新的帮助文档' }}</p>
      </div>
      <button class="btn btn-secondary" @click="handleCancel">返回列表</button>
    </div>

    <AdminNav>
      <div v-if="loading" class="card"><div class="loading"><span class="loading-spinner"></span><div class="mt-8">加载中...</div></div></div>

      <template v-else>
        <div v-if="error" class="alert alert-error">{{ error }}</div>

        <div class="card">
          <div class="form-row">
            <div class="form-group" style="flex:2">
              <label class="form-label">标题<span class="required">*</span></label>
              <input v-model="form.title" class="form-input" placeholder="文档标题" />
            </div>
            <div class="form-group">
              <label class="form-label">分类</label>
              <input v-model="form.category" class="form-input" placeholder="如：入门指南" />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group" style="flex:2">
              <label class="form-label">URL 标识<span class="required">*</span></label>
              <input v-model="form.slug" class="form-input" placeholder="如：quickstart（仅字母、数字、横线、下划线）" />
              <div class="form-hint">访问路径为 /help/{{ form.slug || '...' }}</div>
            </div>
            <div class="form-group">
              <label class="form-label">排序</label>
              <input v-model.number="form.sort_order" class="form-input" type="number" placeholder="0" />
            </div>
            <div class="form-group">
              <label class="form-label">状态</label>
              <select v-model.number="form.status" class="form-select">
                <option :value="1">已发布</option>
                <option :value="0">草稿</option>
              </select>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="editor-head">
            <h3 class="card-title" style="margin:0;border:0;padding:0">内容（Markdown）</h3>
            <label class="preview-toggle">
              <input type="checkbox" v-model="showPreview" /> 实时预览
            </label>
          </div>

          <div class="editor-body" :class="{ 'with-preview': showPreview }">
            <textarea
              v-model="form.content"
              class="form-textarea editor-textarea"
              placeholder="在此输入 Markdown 内容..."
            ></textarea>
            <div v-if="showPreview" class="editor-preview">
              <div class="markdown-body" v-html="previewHtml || '<p class=\'text-muted\'>预览区</p>'"></div>
            </div>
          </div>

          <div class="editor-actions">
            <button class="btn btn-primary" :disabled="saving" @click="handleSave">
              {{ saving ? '保存中...' : (isEdit ? '保存修改' : '创建文档') }}
            </button>
            <button class="btn btn-secondary" @click="handleCancel">取消</button>
          </div>
        </div>
      </template>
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
.editor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.preview-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-light);
  cursor: pointer;
}
.editor-body {
  display: flex;
  gap: 16px;
  align-items: stretch;
}
.editor-body.with-preview {
  height: 480px;
}
.editor-textarea {
  flex: 1;
  min-height: 400px;
  height: 100%;
  font-family: 'SF Mono', Monaco, Consolas, monospace;
  font-size: 13px;
  line-height: 1.7;
}
.editor-preview {
  flex: 1;
  border: 1px solid var(--border-dark);
  border-radius: var(--radius-sm);
  padding: 16px;
  overflow-y: auto;
  background: var(--bg);
  height: 100%;
}
.editor-preview .markdown-body {
  font-size: 14px;
  line-height: 1.8;
}
.editor-preview .markdown-body :deep(h1) {
  font-size: 22px;
  margin: 16px 0 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border);
}
.editor-preview .markdown-body :deep(h2) {
  font-size: 18px;
  margin: 14px 0 8px;
}
.editor-preview .markdown-body :deep(h3) {
  font-size: 16px;
  margin: 12px 0 6px;
}
.editor-preview .markdown-body :deep(p) {
  margin-bottom: 10px;
}
.editor-preview .markdown-body :deep(ul),
.editor-preview .markdown-body :deep(ol) {
  margin: 8px 0 12px;
  padding-left: 22px;
}
.editor-preview .markdown-body :deep(li) {
  margin-bottom: 4px;
}
.editor-preview .markdown-body :deep(code) {
  font-family: 'SF Mono', Monaco, Consolas, monospace;
  background: var(--bg-white);
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 12px;
  color: var(--primary-dark);
}
.editor-preview .markdown-body :deep(pre.code-block) {
  background: #1e293b;
  color: #e2e8f0;
  padding: 12px;
  border-radius: var(--radius-sm);
  overflow-x: auto;
  margin: 10px 0;
  font-size: 12px;
}
.editor-preview .markdown-body :deep(pre.code-block code) {
  background: transparent;
  color: inherit;
  padding: 0;
}
.editor-preview .markdown-body :deep(blockquote) {
  border-left: 3px solid var(--primary);
  background: var(--primary-light);
  padding: 8px 12px;
  margin: 10px 0;
  border-radius: 0 4px 4px 0;
}
.editor-actions {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}

@media (max-width: 768px) {
  .editor-body {
    flex-direction: column;
  }
  .editor-body.with-preview {
    height: auto;
  }
  .editor-textarea {
    min-height: 300px;
  }
  .editor-preview {
    height: 300px;
  }
}
</style>
