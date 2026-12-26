<template>
  <UApp>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <ui-clock-tamper-lock />
  </UApp>
</template>

<script setup>
const authStore = useAuthStore()

onMounted(() => {
  authStore.checkAuth()
})
</script>
