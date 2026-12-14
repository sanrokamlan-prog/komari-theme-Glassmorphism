<script setup lang="ts">
import type { NodeData } from '@/stores/nodes'
import { Icon } from '@iconify/vue'
import { computed, onMounted, ref } from 'vue'
import { Badge } from '@/components/ui/badge'
import { CardX } from '@/components/ui/card-x'
import { useNodeProviderMetadata } from '@/composables/useNodeProviderMetadata'
import { locale, t } from '@/i18n'
import { useAppStore } from '@/stores/app'
import * as financeHelper from '@/utils/financeHelper'
import { formatBytesWithConfig } from '@/utils/helper'
import { hasFreeNodeTag } from '@/utils/tagHelper'

interface NodeValueRow {
  key: string
  node: NodeData
  provider: string
  monthlyCostCNY: number
  cpuName: string
  cpuCores: number
  cpuCoreLabel: string
  logicalCpuCores: number
  memoryBytes: number
  trafficBytes: number
  costPerCore: number | null
  costPerMemoryGb: number | null
  costPerTrafficGb: number | null
}

type SortKey = 'name' | 'provider' | 'monthlyCostCNY' | 'costPerCore' | 'costPerMemoryGb' | 'costPerTrafficGb'

const props = defineProps<{
  nodes: NodeData[]
}>()

const appStore = useAppStore()
const exchangeRates = ref(financeHelper.DEFAULT_EXCHANGE_RATES)
const financeCurrency = ref<financeHelper.CurrencyCode>('CNY')
const excludeFreeNodes = ref(true)
const sortKey = ref<SortKey>('costPerCore')
const sortDir = ref<1 | -1>(1)

const { getNodeProviderMetadata } = useNodeProviderMetadata({
  nodes: () => props.nodes,
  customAliases: () => appStore.providerAliases,
  enabled: () => appStore.privateFeaturesAllowed,
  allowGeoLookup: () => appStore.privateFeaturesAllowed,
  geoPermission: 'providerValue',
})

onMounted(async () => {
  financeCurrency.value = financeHelper.getStoredFinanceCurrency()
  excludeFreeNodes.value = financeHelper.shouldExcludeFreeNodes()
  const { rates } = await financeHelper.getDailyExchangeRates()
  exchangeRates.value = rates
})

function shouldExcludeNode(node: NodeData): boolean {
  if (Number(node.price) <= 0)
    return true
  return excludeFreeNodes.value && hasFreeNodeTag(node.tags)
}

function getProviderName(node: NodeData): string {
  return getNodeProviderMetadata(node)?.provider?.displayName || ''
}

function getTrafficComparableBytes(node: NodeData): number {
  const limit = Number(node.traffic_limit)
  return Number.isFinite(limit) && limit > 0 ? limit : 0
}

function getValidCoreCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

function getEffectiveCpuCores(node: NodeData): { cores: number, label: string, logicalCores: number } {
  const physicalCores = getValidCoreCount(node.cpu_physical_cores)
  const logicalCores = getValidCoreCount(node.cpu_cores)

  if (physicalCores > 0)
    return { cores: physicalCores, label: t('tools.physicalCores'), logicalCores }

  return { cores: logicalCores, label: logicalCores > 0 ? t('tools.logicalCores') : t('tools.cores'), logicalCores }
}

function formatMoneyCNY(amountCNY: number): string {
  if (!Number.isFinite(amountCNY))
    return '-'
  const targetRate = exchangeRates.value[financeCurrency.value] || 1
  const formatted = financeHelper.formatFinanceAmount(amountCNY * targetRate, financeCurrency.value)
  return `${formatted.symbol}${formatted.value}`
}

function formatCost(value: number | null): string {
  if (value === null || !Number.isFinite(value))
    return '-'
  return formatMoneyCNY(value)
}

function formatBytes(bytes: number): string {
  return formatBytesWithConfig(bytes, appStore.byteDecimals)
}

function formatRankValue(row: NodeValueRow, key: SortKey): string {
  switch (key) {
    case 'monthlyCostCNY': return formatMoneyCNY(row.monthlyCostCNY)
    case 'costPerMemoryGb': return t('tools.ramCost', { cost: formatCost(row.costPerMemoryGb) })
    case 'costPerTrafficGb': return t('tools.trafficCost', { cost: formatCost(row.costPerTrafficGb) })
    case 'costPerCore': return t('tools.coreCost', { cost: formatCost(row.costPerCore) })
    case 'provider': return row.provider || t('tools.unknownProvider')
    case 'name':
    default: return row.node.name
  }
}

function compareNullableCost(left: number | null, right: number | null, dir: 1 | -1): number {
  if (left === null && right === null)
    return 0
  if (left === null)
    return 1
  if (right === null)
    return -1
  return dir * (left - right)
}

const nodeRows = computed<NodeValueRow[]>(() => props.nodes
  .filter(node => !shouldExcludeNode(node))
  .map((node) => {
    const monthlyCostCNY = financeHelper.calculateMonthlyCostCNY(node, exchangeRates.value)
    const effectiveCpuCores = getEffectiveCpuCores(node)
    const cpuCores = effectiveCpuCores.cores
    const memoryBytes = Math.max(0, node.mem_total || 0)
    const trafficBytes = getTrafficComparableBytes(node)
    const memoryGb = memoryBytes / 1024 ** 3
    const trafficGb = trafficBytes / 1024 ** 3

    return {
      key: node.uuid,
      node,
      provider: getProviderName(node),
      monthlyCostCNY,
      cpuName: node.cpu_name || '-',
      cpuCores,
      cpuCoreLabel: effectiveCpuCores.label,
      logicalCpuCores: effectiveCpuCores.logicalCores,
      memoryBytes,
      trafficBytes,
      costPerCore: cpuCores > 0 ? monthlyCostCNY / cpuCores : null,
      costPerMemoryGb: memoryGb > 0 ? monthlyCostCNY / memoryGb : null,
      costPerTrafficGb: trafficGb > 0 ? monthlyCostCNY / trafficGb : null,
    }
  }))

const sortedRows = computed(() => {
  const key = sortKey.value
  const dir = sortDir.value
  return [...nodeRows.value].sort((left, right) => {
    if (key === 'name')
      return dir * left.node.name.localeCompare(right.node.name, locale.value)
    if (key === 'provider')
      return dir * (left.provider || t('tools.unknownProvider')).localeCompare(right.provider || t('tools.unknownProvider'), locale.value)
    if (key === 'monthlyCostCNY')
      return dir * (left.monthlyCostCNY - right.monthlyCostCNY)
    return compareNullableCost(left[key], right[key], dir)
  })
})

const bestRows = computed(() => sortedRows.value.slice(0, 3))
const totalComparableNodes = computed(() => nodeRows.value.length)
const totalMonthlyCost = computed(() => nodeRows.value.reduce((sum, row) => sum + row.monthlyCostCNY, 0))
const providerCount = computed(() => new Set(nodeRows.value.map(row => row.provider)).size)

function setSort(key: SortKey): void {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 1 ? -1 : 1
    return
  }

  sortKey.value = key
  sortDir.value = 1
}

function sortMark(key: SortKey): string {
  if (sortKey.value !== key)
    return ''
  return sortDir.value === 1 ? ' ↑' : ' ↓'
}
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <CardX size="small" class="border-none bg-background/50">
        <div class="text-xs text-muted-foreground">
          {{ t('tools.compared') }}
        </div>
        <div class="mt-1 text-2xl font-bold">
          {{ totalComparableNodes }}
        </div>
        <div class="mt-1 text-[11px] text-muted-foreground">
          {{ t('tools.excluded') }}
        </div>
      </CardX>
      <CardX size="small" class="border-none bg-background/50">
        <div class="text-xs text-muted-foreground">
          {{ t('tools.providers') }}
        </div>
        <div class="mt-1 text-2xl font-bold">
          {{ providerCount }}
        </div>
        <div class="mt-1 text-[11px] text-muted-foreground">
          {{ t('tools.rankingHint') }}
        </div>
      </CardX>
      <CardX size="small" class="border-none bg-background/50 sm:col-span-2 lg:col-span-1">
        <div class="text-xs text-muted-foreground">
          {{ t('tools.monthlyCost') }}
        </div>
        <div class="mt-1 text-2xl font-bold">
          {{ formatMoneyCNY(totalMonthlyCost) }}
        </div>
        <div class="mt-1 text-[11px] text-muted-foreground">
          {{ t('tools.exchangeHint') }}
        </div>
      </CardX>
    </div>

    <div v-if="bestRows.length" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <CardX v-for="row in bestRows" :key="row.key" size="small" class="border-none bg-background/50">
        <div class="flex items-start gap-2">
          <Icon icon="tabler:trophy" width="18" height="18" class="mt-0.5 text-amber-500" />
          <div class="min-w-0 flex-1">
            <div class="truncate text-sm font-semibold">
              {{ row.node.name }}
            </div>
            <div class="mt-1 truncate text-xs text-muted-foreground">
              {{ row.provider || t('tools.unknownProvider') }} · {{ formatRankValue(row, sortKey) }}
            </div>
          </div>
          <Badge v-if="row.trafficBytes <= 0" variant="outline" class="rounded-md text-[11px] text-orange-500 border-orange-500/30">
            {{ t('tools.noQuota') }}
          </Badge>
        </div>
      </CardX>
    </div>

    <CardX class="border-none bg-background/50" content-class="overflow-x-auto">
      <template #header>
        <div>
          <div class="font-semibold">
            {{ t('tools.nodeValue') }}
          </div>
          <div class="text-xs text-muted-foreground">
            {{ t('tools.valueHint') }}
          </div>
        </div>
      </template>
      <table class="min-w-[960px] w-full text-left text-sm">
        <thead class="text-xs text-muted-foreground">
          <tr class="border-b border-border/60">
            <th class="cursor-pointer px-2 py-2 font-medium" @click="setSort('name')">
              {{ t('tools.node') }}{{ sortMark('name') }}
            </th>
            <th class="cursor-pointer px-2 py-2 font-medium" @click="setSort('provider')">
              {{ t('tools.provider') }}{{ sortMark('provider') }}
            </th>
            <th class="px-2 py-2 font-medium">
              CPU
            </th>
            <th class="cursor-pointer px-2 py-2 font-medium" @click="setSort('monthlyCostCNY')">
              {{ t('common.monthlyCost') }}{{ sortMark('monthlyCostCNY') }}
            </th>
            <th class="cursor-pointer px-2 py-2 font-medium" @click="setSort('costPerCore')">
              {{ t('tools.perCore') }}{{ sortMark('costPerCore') }}
            </th>
            <th class="cursor-pointer px-2 py-2 font-medium" @click="setSort('costPerMemoryGb')">
              {{ t('tools.perRam') }}{{ sortMark('costPerMemoryGb') }}
            </th>
            <th class="cursor-pointer px-2 py-2 font-medium" @click="setSort('costPerTrafficGb')">
              {{ t('tools.perTraffic') }}{{ sortMark('costPerTrafficGb') }}
            </th>
            <th class="px-2 py-2 font-medium">
              {{ t('tools.usage') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in sortedRows" :key="row.key" class="border-b border-border/40 last:border-0">
            <td class="px-2 py-3">
              <div class="font-medium">
                {{ row.node.name }}
              </div>
              <div class="mt-1 flex flex-wrap gap-1">
                <Badge v-if="row.trafficBytes <= 0" variant="outline" class="rounded-md text-[11px] text-orange-500 border-orange-500/30">
                  {{ t('tools.noQuota') }}
                </Badge>
              </div>
            </td>
            <td class="px-2 py-3 text-xs text-muted-foreground">
              {{ row.provider || t('tools.unknownProvider') }}
            </td>
            <td class="px-2 py-3 text-xs text-muted-foreground">
              <div class="font-medium text-foreground">
                {{ row.cpuCores }} {{ row.cpuCoreLabel }}
              </div>
              <div v-if="row.logicalCpuCores > 0 && row.logicalCpuCores !== row.cpuCores" class="text-[11px]">
                {{ row.logicalCpuCores }} {{ t('tools.logicalCores') }}
              </div>
              <div class="max-w-[15rem] truncate" :title="row.cpuName">
                {{ row.cpuName }}
              </div>
            </td>
            <td class="px-2 py-3 tabular-nums">
              {{ formatMoneyCNY(row.monthlyCostCNY) }}
            </td>
            <td class="px-2 py-3 tabular-nums">
              {{ formatCost(row.costPerCore) }}
            </td>
            <td class="px-2 py-3 tabular-nums">
              {{ formatCost(row.costPerMemoryGb) }}
            </td>
            <td class="px-2 py-3 tabular-nums">
              {{ formatCost(row.costPerTrafficGb) }}
            </td>
            <td class="px-2 py-3 text-xs text-muted-foreground">
              <div>{{ row.cpuCores }} {{ row.cpuCoreLabel }} · {{ formatBytes(row.memoryBytes) }} {{ t('common.memory') }}</div>
              <div>{{ t('common.trafficQuota') }} {{ row.trafficBytes > 0 ? formatBytes(row.trafficBytes) : t('tools.excludedFromTotal') }}</div>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="sortedRows.length === 0" class="py-10 text-center text-sm text-muted-foreground">
        {{ t('tools.noPaidNodes') }}
      </div>
    </CardX>
  </div>
</template>
