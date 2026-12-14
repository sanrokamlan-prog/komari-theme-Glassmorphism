<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { AppDialog } from '@/components/ui/app-dialog'
import { t } from '@/i18n'

defineProps<{
  open: boolean
  uuid: string
  nodeName: string
}>()

const emit = defineEmits<{
  'update:open': [open: boolean]
}>()

const PingChart = defineAsyncComponent(() => import('@/components/PingChart.vue'))
</script>

<template>
  <AppDialog
    :open="open"
    :title="t('charts.monitorTitle', { nodeName })"
    :description="t('charts.monitorHint')"
    content-class="max-w-6xl"
    @update:open="emit('update:open', $event)"
  >
    <PingChart v-if="open && uuid" :uuid="uuid" />
  </AppDialog>
</template>
