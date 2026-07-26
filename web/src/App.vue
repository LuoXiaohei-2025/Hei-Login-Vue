<script setup>
import { onMounted } from 'vue';
import { useUserStore } from '@/stores/user';
import { useDeveloperStore } from '@/stores/developer';

const userStore = useUserStore();
const developerStore = useDeveloperStore();

onMounted(() => {
  // 启动时尝试恢复登录态（不阻塞渲染）
  if (userStore.isLoggedIn) {
    userStore.fetchMe().catch(() => userStore.clearLocal());
  }
  if (developerStore.isLoggedIn) {
    developerStore.fetchMe().catch(() => developerStore.clearLocal());
  }
});
</script>

<template>
  <router-view />
</template>
