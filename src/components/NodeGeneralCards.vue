<script setup lang="ts">
import type { GeneralCardKey } from '@/stores/app'
import type { NodeData } from '@/stores/nodes'
import type { CurrencyCode, ExchangeRateSource } from '@/utils/financeHelper'
import type { TopNodeMetric } from '@/utils/nodeMetricsHelper'
import { Icon } from '@iconify/vue'
import { useDocumentVisibility, useNow } from '@vueuse/core'
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import NodeEarthGlobe from '@/components/NodeEarthGlobe.vue'
import { CardX } from '@/components/ui/card-x'
import { DataTooltip } from '@/components/ui/data-tooltip'
import { ensureNodeGeoLookup, resetNodeGeoLookup } from '@/composables/useNodeGeoLookup'
import { UI_CONFIG } from '@/constants/ui'
import { languageMeta, locale, t } from '@/i18n'
import { useAppStore } from '@/stores/app'
import { useNodesStore } from '@/stores/nodes'
import * as financeHelper from '@/utils/financeHelper'
import { gpuUsageFromStatus } from '@/utils/gpuHelper'
import { formatBytesPerSecondSplit, formatBytesSplit } from '@/utils/helper'
import {
  getConnectionCount,
  getExpiryDays,
  getHighLoadMetrics,
  getRealtimeTotalSpeed,
  getTrafficUsed,
  getTrafficUsedPercentage,
  isExpiringNode,
  isHighLoadNode,
  isTrafficWarningNode,
} from '@/utils/nodeMetricsHelper'
import { getRegionDisplayName } from '@/utils/regionHelper'
import { isFreeNode } from '@/utils/tagHelper'

interface GeneralMetricCard {
  key: GeneralCardKey
  label: string
  icon: string
  value: string
  unit?: string
  tooltip?: string
  action?: 'financeDetails'
}

interface OnlineStats {
  count: number
  totalSpeed: { up: number, down: number }
  avgCpu: number
  totalGpu: number
  gpuNodeCount: number
  avgLoad: number
  avgLoad5: number
  avgLoad15: number
  totalProcesses: number
  totalConnectionsTcp: number
  totalConnectionsUdp: number
  trafficPeak: TopNodeMetric | null
  uploadPeakNode: TopNodeMetric | null
  downloadPeakNode: TopNodeMetric | null
  gpuPeakNode: TopNodeMetric | null
  connectionPeakNode: TopNodeMetric | null
  highLoadNodes: NodeData[]
}

const props = defineProps<{
  nodes?: NodeData[]
  globeNodes?: NodeData[]
  transitionKey?: string
}>()
const appStore = useAppStore()
const nodesStore = useNodesStore()
const FinanceDetailsDialog = defineAsyncComponent(() => import('@/components/FinanceDetailsDialog.vue'))
// 未登录且开启「未登录隐藏价格」时，屏蔽金额类信息
const showPrice = computed(() => appStore.privateFeaturesAllowed || !appStore.hidePriceWhenLoggedOut)
const exchangeRates = ref(financeHelper.DEFAULT_EXCHANGE_RATES)
const dailyExchangeRates = ref(financeHelper.DEFAULT_EXCHANGE_RATES)
const exchangeRateSource = ref<ExchangeRateSource | 'loading'>('loading')
const exchangeRateUpdatedAt = ref<number | null>(null)
const financeCurrency = ref<CurrencyCode>('CNY')
const excludeFreeNodes = ref(true)
const financeDetailsOpen = ref(false)
const documentVisibility = useDocumentVisibility()
const { now: currentTime, pause: pauseCurrentTime, resume: resumeCurrentTime } = useNow({
  interval: 1000,
  controls: true,
})
const currentTimeCardEnabled = computed(() => appStore.generalCardOrder.includes('currentTime'))
watch(
  [currentTimeCardEnabled, documentVisibility],
  ([enabled, visibility]) => {
    if (enabled && visibility === 'visible')
      resumeCurrentTime()
    else
      pauseCurrentTime()
  },
  { immediate: true },
)
const summaryNodes = computed(() => props.nodes ?? nodesStore.visibleNodes)
const summaryTransitionKey = computed(() => props.transitionKey ?? nodesStore.visibleNodes.length)
const metricSwitchTransitionProps = computed(() => ({
  ...(appStore.disablePageAnimation
    ? { css: false }
    : { name: 'metric-switch', mode: 'out-in' as const }),
}))

function getMetricSwitchStyle(index: number): Record<string, string> {
  return {
    '--metric-switch-delay': `${index * UI_CONFIG.motion.staggerMs}ms`,
  }
}

function formatBytesText(bytes: number): string {
  const formatted = formatBytesSplit(bytes, appStore.byteDecimals)
  return `${formatted.value} ${formatted.unit}`
}

function formatSpeedText(bytes: number): string {
  const formatted = formatBytesPerSecondSplit(bytes, appStore.byteDecimals)
  return `${formatted.value} ${formatted.unit}`
}

function formatCount(value: number): string {
  return Math.round(value).toLocaleString(locale.value)
}

function formatDecimal(value: number, digits = 1): string {
  if (!Number.isFinite(value))
    return '0'
  return value.toFixed(digits)
}

function formatTopNodeSpeed(metric: TopNodeMetric | null, fallback = '-'): { value: string, unit?: string, tooltip?: string } {
  if (!metric || metric.value <= 0)
    return { value: fallback }

  const formatted = formatBytesPerSecondSplit(metric.value, appStore.byteDecimals)
  return {
    value: formatted.value,
    unit: formatted.unit,
    tooltip: `${metric.node.name}\n↑ ${formatSpeedText(metric.node.net_out || 0)}\n↓ ${formatSpeedText(metric.node.net_in || 0)}`,
  }
}

function formatTopNodePercentage(metric: TopNodeMetric | null): { value: string, unit?: string, tooltip?: string } {
  if (!metric)
    return { value: '-' }

  const gpuName = metric.node.gpu_name?.trim()
  return {
    value: formatDecimal(metric.value),
    unit: '%',
    tooltip: [metric.node.name, gpuName, `GPU ${formatDecimal(metric.value)}%`].filter(Boolean).join('\n'),
  }
}

function formatNodeNames(nodes: NodeData[], formatter?: (node: NodeData) => string, max = 8): string {
  if (nodes.length === 0)
    return t('common.emptyNodes')

  const lines = nodes.slice(0, max).map(node => formatter ? formatter(node) : node.name)
  if (nodes.length > max)
    lines.push(t('nodes.more', { count: nodes.length - max }))
  return lines.join('\n')
}

function getDistribution(nodes: NodeData[], selector: (node: NodeData) => string | null | undefined): Array<[string, number]> {
  const map = new Map<string, number>()
  for (const node of nodes) {
    const key = selector(node)?.trim() || t('nodes.unknown')
    map.set(key, (map.get(key) || 0) + 1)
  }

  return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
}

function getKnownDistribution(nodes: NodeData[], selector: (node: NodeData) => string | null | undefined): Array<[string, number]> {
  const map = new Map<string, number>()
  for (const node of nodes) {
    const key = selector(node)?.trim()
    if (!key)
      continue
    map.set(key, (map.get(key) || 0) + 1)
  }

  return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
}

function formatNodeCount(count: number): string {
  return t('common.nodeCount', { count })
}

function nodeUnit(count: number): string {
  return t('common.nodeUnit', { count })
}

function formatDistributionTooltip(entries: Array<[string, number]>): string {
  if (entries.length === 0)
    return t('common.emptyData')

  return entries.slice(0, 8).map(([key, count]) => `${key}: ${formatNodeCount(count)}`).join('\n')
}

function formatExpiryNode(node: NodeData): string {
  const days = getExpiryDays(node)
  if (days === null)
    return `${node.name}: ${t('nodes.unknown')}`
  if (days <= 0)
    return `${node.name}: ${t('common.expired')}`
  return `${node.name}: ${t('common.days', { days })}`
}

function getNodePeriodCostCNY(node: NodeData, periodDays: number): number {
  if (excludeFreeNodes.value && isFreeNode(node))
    return 0

  return financeHelper.calculatePeriodCostCNY(node, exchangeRates.value, periodDays)
}

function formatCostCard(amountCNY: number): { value: string, unit?: string } {
  if (!showPrice.value)
    return { value: '***' }

  const targetRate = exchangeRates.value[financeCurrency.value] || 1
  const formatted = financeHelper.formatFinanceAmount(amountCNY * targetRate, financeCurrency.value)
  return {
    value: `${formatted.symbol}${formatted.value}`,
  }
}

function updateTopMetric(current: TopNodeMetric | null, node: NodeData, value: number): TopNodeMetric | null {
  if (!Number.isFinite(value))
    return current

  if (!current || value > current.value)
    return { node, value: Math.max(0, value) }

  return current
}

const onlineStats = computed<OnlineStats>(() => {
  const stats: OnlineStats = {
    count: 0,
    totalSpeed: { up: 0, down: 0 },
    avgCpu: 0,
    totalGpu: 0,
    gpuNodeCount: 0,
    avgLoad: 0,
    avgLoad5: 0,
    avgLoad15: 0,
    totalProcesses: 0,
    totalConnectionsTcp: 0,
    totalConnectionsUdp: 0,
    trafficPeak: null,
    uploadPeakNode: null,
    downloadPeakNode: null,
    gpuPeakNode: null,
    connectionPeakNode: null,
    highLoadNodes: [],
  }

  for (const node of summaryNodes.value) {
    if (!node.online)
      continue

    stats.count += 1
    stats.totalSpeed.up += node.net_out || 0
    stats.totalSpeed.down += node.net_in || 0
    stats.avgCpu += node.cpu || 0
    stats.avgLoad += node.load || 0
    stats.avgLoad5 += node.load5 || 0
    stats.avgLoad15 += node.load15 || 0
    stats.totalProcesses += node.process || 0
    stats.totalConnectionsTcp += node.connections || 0
    stats.totalConnectionsUdp += node.connections_udp || 0
    stats.trafficPeak = updateTopMetric(stats.trafficPeak, node, getRealtimeTotalSpeed(node))
    stats.uploadPeakNode = updateTopMetric(stats.uploadPeakNode, node, node.net_out || 0)
    stats.downloadPeakNode = updateTopMetric(stats.downloadPeakNode, node, node.net_in || 0)
    stats.connectionPeakNode = updateTopMetric(stats.connectionPeakNode, node, getConnectionCount(node))
    const gpu = gpuUsageFromStatus(node)
    const hasGpu = Boolean(node.gpu_name?.trim()) || gpu > 0
    if (hasGpu) {
      stats.totalGpu += gpu
      stats.gpuNodeCount += 1
      stats.gpuPeakNode = updateTopMetric(stats.gpuPeakNode, node, gpu)
    }
    if (isHighLoadNode(node, appStore.homeHighLoadThreshold))
      stats.highLoadNodes.push(node)
  }

  if (stats.count > 0) {
    stats.avgCpu /= stats.count
    stats.avgLoad /= stats.count
    stats.avgLoad5 /= stats.count
    stats.avgLoad15 /= stats.count
  }

  return stats
})

const totalSpeed = computed(() => onlineStats.value.totalSpeed)

const totalTraffic = computed(() => {
  const up = summaryNodes.value.reduce((sum, node) => sum + (node.net_total_up || 0), 0)
  const down = summaryNodes.value.reduce((sum, node) => sum + (node.net_total_down || 0), 0)
  return { up, down }
})

const formattedTrafficUp = computed(() => formatBytesSplit(totalTraffic.value.up, appStore.byteDecimals))
const formattedTrafficDown = computed(() => formatBytesSplit(totalTraffic.value.down, appStore.byteDecimals))
const totalTrafficTooltip = computed(() => formatBytesSplit(totalTraffic.value.up + totalTraffic.value.down, appStore.byteDecimals))

const formattedSpeedUp = computed(() => formatBytesPerSecondSplit(totalSpeed.value.up, appStore.byteDecimals))
const formattedSpeedDown = computed(() => formatBytesPerSecondSplit(totalSpeed.value.down, appStore.byteDecimals))

// ==================== 内存 / 硬盘 / 交换内存 汇总 ====================
// 离线节点的 ram / disk / swap 为 0，不影响 used 求和；total 是静态库存信息，按全量统计
const totalMemory = computed(() => {
  let used = 0
  let total = 0
  for (const node of summaryNodes.value) {
    used += node.ram || 0
    total += node.mem_total || 0
  }
  return { used, total }
})

const totalDisk = computed(() => {
  let used = 0
  let total = 0
  for (const node of summaryNodes.value) {
    used += node.disk || 0
    total += node.disk_total || 0
  }
  return { used, total }
})

const totalSwap = computed(() => {
  let used = 0
  let total = 0
  for (const node of summaryNodes.value) {
    used += node.swap || 0
    total += node.swap_total || 0
  }
  return { used, total }
})

const formattedMemoryUsed = computed(() => formatBytesSplit(totalMemory.value.used, appStore.byteDecimals))
const formattedMemoryTotal = computed(() => formatBytesSplit(totalMemory.value.total, appStore.byteDecimals))
const formattedDiskUsed = computed(() => formatBytesSplit(totalDisk.value.used, appStore.byteDecimals))
const formattedDiskTotal = computed(() => formatBytesSplit(totalDisk.value.total, appStore.byteDecimals))
const formattedSwapUsed = computed(() => formatBytesSplit(totalSwap.value.used, appStore.byteDecimals))
const formattedSwapTotal = computed(() => formatBytesSplit(totalSwap.value.total, appStore.byteDecimals))

const onlineNodeCount = computed(() => onlineStats.value.count)
const totalNodeCount = computed(() => summaryNodes.value.length)
const avgCpu = computed(() => onlineStats.value.avgCpu)
const avgGpu = computed(() => onlineStats.value.gpuNodeCount > 0
  ? onlineStats.value.totalGpu / onlineStats.value.gpuNodeCount
  : null)
const gpuNodes = computed(() => summaryNodes.value.filter(node => Boolean(node.gpu_name?.trim()) || (node.gpu || 0) > 0))
const onlineGpuNodes = computed(() => gpuNodes.value.filter(node => node.online))
const gpuPeakNode = computed(() => onlineStats.value.gpuPeakNode)
const avgLoad = computed(() => onlineStats.value.avgLoad)
const avgLoad5 = computed(() => onlineStats.value.avgLoad5)
const avgLoad15 = computed(() => onlineStats.value.avgLoad15)
const totalProcesses = computed(() => onlineStats.value.totalProcesses)
const totalConnectionsTcp = computed(() => onlineStats.value.totalConnectionsTcp)
const totalConnectionsUdp = computed(() => onlineStats.value.totalConnectionsUdp)
const totalCpuCores = computed(() => summaryNodes.value.reduce((sum, node) => sum + (node.cpu_cores || 0), 0))
const trafficQuota = computed(() => {
  let used = 0
  let limit = 0

  for (const node of summaryNodes.value) {
    if ((node.traffic_limit || 0) <= 0)
      continue
    used += getTrafficUsed(node)
    limit += node.traffic_limit || 0
  }

  return { used, limit }
})
const trafficQuotaPercentage = computed(() => {
  if (trafficQuota.value.limit <= 0)
    return 0
  return trafficQuota.value.used / trafficQuota.value.limit * 100
})

const trafficPeak = computed(() => onlineStats.value.trafficPeak)
const uploadPeakNode = computed(() => onlineStats.value.uploadPeakNode)
const downloadPeakNode = computed(() => onlineStats.value.downloadPeakNode)
const connectionPeakNode = computed(() => onlineStats.value.connectionPeakNode)
const offlineNodes = computed(() => summaryNodes.value.filter(node => !node.online))
const highLoadNodes = computed(() => onlineStats.value.highLoadNodes)
const expiringNodes = computed(() => summaryNodes.value.filter(node => isExpiringNode(node, appStore.homeExpiringDays)))
const trafficWarningNodes = computed(() => summaryNodes.value.filter(node => isTrafficWarningNode(node, appStore.homeTrafficWarningThreshold)))
const regionDistribution = computed(() => getKnownDistribution(summaryNodes.value, node => getRegionDisplayName(node.region)))
const systemDistribution = computed(() => getDistribution(summaryNodes.value, node => node.os))
const virtualizationDistribution = computed(() => getDistribution(summaryNodes.value, node => node.virtualization))
const monthlyCostCNY = computed(() => summaryNodes.value.reduce((sum, node) => sum + getNodePeriodCostCNY(node, 30), 0))
const yearlyCostCNY = computed(() => summaryNodes.value.reduce((sum, node) => sum + getNodePeriodCostCNY(node, 365), 0))

const remainingValueCNY = computed(() => {
  return financeHelper.calculateTotalRemainingValueCNY(summaryNodes.value, exchangeRates.value, excludeFreeNodes.value)
})
const remainingValue = computed(() => {
  const targetRate = exchangeRates.value[financeCurrency.value] || 1
  return remainingValueCNY.value * targetRate
})
const formattedRemainingValue = computed(() => {
  return financeHelper.formatFinanceAmount(remainingValue.value, financeCurrency.value)
})
const totalValueCNY = computed(() => {
  return financeHelper.calculateTotalValueCNY(summaryNodes.value, exchangeRates.value, excludeFreeNodes.value)
})
const totalValue = computed(() => {
  const targetRate = exchangeRates.value[financeCurrency.value] || 1
  return totalValueCNY.value * targetRate
})
const formattedTotalValue = computed(() => {
  return financeHelper.formatFinanceAmount(totalValue.value, financeCurrency.value)
})
const totalValueTooltip = computed(() => {
  const amount = showPrice.value ? `${formattedTotalValue.value.symbol}${formattedTotalValue.value.value}` : '***'
  return `${t('nodes.totalValue')}\n${amount}`
})

const trafficPeakCard = computed(() => formatTopNodeSpeed(trafficPeak.value))
const uploadPeakCard = computed(() => formatTopNodeSpeed(uploadPeakNode.value))
const downloadPeakCard = computed(() => formatTopNodeSpeed(downloadPeakNode.value))
const gpuPeakCard = computed(() => formatTopNodePercentage(gpuPeakNode.value))
const currentTimeText = computed(() => currentTime.value.toLocaleTimeString(locale.value, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
}))
const currentDateText = computed(() => currentTime.value.toLocaleDateString(locale.value, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
}))
const connectionPeakTooltip = computed(() => {
  const metric = connectionPeakNode.value
  if (!metric)
    return t('common.emptyData')
  return `${metric.node.name}\nTCP ${formatCount(metric.node.connections || 0)}\nUDP ${formatCount(metric.node.connections_udp || 0)}`
})
const monthlyCostCard = computed(() => formatCostCard(monthlyCostCNY.value))
const yearlyCostCard = computed(() => formatCostCard(yearlyCostCNY.value))

function getCardDefinition(key: GeneralCardKey): GeneralMetricCard {
  switch (key) {
    case 'currentTime':
      return {
        key: 'currentTime',
        label: t('nodes.localTime'),
        icon: 'tabler:clock',
        value: currentTimeText.value,
        tooltip: currentDateText.value,
      }
    case 'memory':
      return {
        key: 'memory',
        label: t('nodes.memoryUsed'),
        icon: 'icon-park-outline:memory',
        value: formattedMemoryUsed.value.value,
        unit: `${formattedMemoryUsed.value.unit} / ${formattedMemoryTotal.value.value} ${formattedMemoryTotal.value.unit}`,
      }
    case 'disk':
      return {
        key: 'disk',
        label: t('nodes.diskUsed'),
        icon: 'tabler:server-2',
        value: formattedDiskUsed.value.value,
        unit: `${formattedDiskUsed.value.unit} / ${formattedDiskTotal.value.value} ${formattedDiskTotal.value.unit}`,
      }
    case 'remainingValue':
      return {
        key: 'remainingValue',
        label: t('common.remainingValue'),
        icon: 'tabler:cash',
        value: showPrice.value ? `${formattedRemainingValue.value.symbol}${formattedRemainingValue.value.value}` : '***',
        tooltip: totalValueTooltip.value,
        action: showPrice.value ? 'financeDetails' : undefined,
      }
    case 'totalTraffic':
      return {
        key: 'totalTraffic',
        label: t('common.cumulativeTraffic'),
        icon: 'tabler:download',
        value: totalTrafficTooltip.value.value,
        unit: totalTrafficTooltip.value.unit,
        tooltip: `↑ ${formattedTrafficUp.value.value} ${formattedTrafficUp.value.unit}\n↓ ${formattedTrafficDown.value.value} ${formattedTrafficDown.value.unit}`,
      }
    case 'uploadSpeed':
      return {
        key: 'uploadSpeed',
        label: t('common.upload'),
        icon: 'tabler:chevrons-up',
        value: formattedSpeedUp.value.value,
        unit: formattedSpeedUp.value.unit,
      }
    case 'downloadSpeed':
      return {
        key: 'downloadSpeed',
        label: t('common.download'),
        icon: 'tabler:chevrons-down',
        value: formattedSpeedDown.value.value,
        unit: formattedSpeedDown.value.unit,
      }
    case 'onlineNodes':
      return {
        key: 'onlineNodes',
        label: t('nodes.online'),
        icon: 'tabler:activity-heartbeat',
        value: formatCount(onlineNodeCount.value),
        unit: `/ ${formatCount(totalNodeCount.value)}`,
      }
    case 'avgCpu':
      return {
        key: 'avgCpu',
        label: t('nodes.avgCpu'),
        icon: 'tabler:cpu',
        value: formatDecimal(avgCpu.value),
        unit: '%',
      }
    case 'avgGpu':
      return {
        key: 'avgGpu',
        label: t('nodes.avgGpu'),
        icon: 'tabler:device-desktop-analytics',
        value: avgGpu.value === null ? '-' : formatDecimal(avgGpu.value),
        unit: avgGpu.value === null ? undefined : '%',
        tooltip: formatNodeNames(onlineGpuNodes.value, node => `${node.name}: ${formatDecimal(node.gpu || 0)}%`),
      }
    case 'avgLoad':
      return {
        key: 'avgLoad',
        label: t('nodes.avgLoad'),
        icon: 'tabler:chart-line',
        value: formatDecimal(avgLoad.value, 2),
        tooltip: `1m ${formatDecimal(avgLoad.value, 2)}\n5m ${formatDecimal(avgLoad5.value, 2)}\n15m ${formatDecimal(avgLoad15.value, 2)}`,
      }
    case 'swap':
      return {
        key: 'swap',
        label: t('common.swap'),
        icon: 'icon-park-outline:switch',
        value: formattedSwapUsed.value.value,
        unit: `${formattedSwapUsed.value.unit} / ${formattedSwapTotal.value.value} ${formattedSwapTotal.value.unit}`,
      }
    case 'processes':
      return {
        key: 'processes',
        label: t('nodes.processes'),
        icon: 'tabler:list-numbers',
        value: formatCount(totalProcesses.value),
      }
    case 'connections':
      return {
        key: 'connections',
        label: t('common.connections'),
        icon: 'tabler:plug-connected',
        value: formatCount(totalConnectionsTcp.value + totalConnectionsUdp.value),
        tooltip: `TCP ${formatCount(totalConnectionsTcp.value)}\nUDP ${formatCount(totalConnectionsUdp.value)}`,
      }
    case 'cpuCores':
      return {
        key: 'cpuCores',
        label: t('nodes.cpuCores'),
        icon: 'tabler:chip',
        value: formatCount(totalCpuCores.value),
        unit: languageMeta.value.coreUnit,
      }
    case 'gpuNodes':
      return {
        key: 'gpuNodes',
        label: t('nodes.gpuNodes'),
        icon: 'tabler:device-imac',
        value: formatCount(gpuNodes.value.length),
        unit: `/ ${formatCount(totalNodeCount.value)}`,
        tooltip: formatNodeNames(gpuNodes.value, node => `${node.name}: ${node.gpu_name?.trim() || 'GPU'}`),
      }
    case 'gpuPeakNode':
      return {
        key: 'gpuPeakNode',
        label: t('nodes.gpuPeak'),
        icon: 'tabler:chart-histogram',
        value: gpuPeakCard.value.value,
        unit: gpuPeakCard.value.unit,
        tooltip: gpuPeakCard.value.tooltip,
      }
    case 'trafficQuota':
      return {
        key: 'trafficQuota',
        label: t('common.trafficQuota'),
        icon: 'tabler:gauge',
        value: trafficQuota.value.limit > 0 ? formatDecimal(trafficQuotaPercentage.value) : '-',
        unit: trafficQuota.value.limit > 0 ? '%' : undefined,
        tooltip: trafficQuota.value.limit > 0
          ? `${formatBytesText(trafficQuota.value.used)} / ${formatBytesText(trafficQuota.value.limit)}`
          : t('common.unlimitedTraffic'),
      }
    case 'trafficPeak':
      return {
        key: 'trafficPeak',
        label: t('nodes.speedPeak'),
        icon: 'tabler:activity',
        value: trafficPeakCard.value.value,
        unit: trafficPeakCard.value.unit,
        tooltip: trafficPeakCard.value.tooltip,
      }
    case 'uploadPeakNode':
      return {
        key: 'uploadPeakNode',
        label: t('nodes.uploadPeak'),
        icon: 'tabler:arrow-big-up-lines',
        value: uploadPeakCard.value.value,
        unit: uploadPeakCard.value.unit,
        tooltip: uploadPeakCard.value.tooltip,
      }
    case 'downloadPeakNode':
      return {
        key: 'downloadPeakNode',
        label: t('nodes.downloadPeak'),
        icon: 'tabler:arrow-big-down-lines',
        value: downloadPeakCard.value.value,
        unit: downloadPeakCard.value.unit,
        tooltip: downloadPeakCard.value.tooltip,
      }
    case 'offlineNodes':
      return {
        key: 'offlineNodes',
        label: t('nodes.offline'),
        icon: 'tabler:plug-connected-x',
        value: formatCount(offlineNodes.value.length),
        unit: `/ ${formatCount(totalNodeCount.value)}`,
        tooltip: formatNodeNames(offlineNodes.value),
      }
    case 'highLoadNodes':
      return {
        key: 'highLoadNodes',
        label: t('nodes.highLoad'),
        icon: 'tabler:alert-triangle',
        value: formatCount(highLoadNodes.value.length),
        unit: `/ ${formatCount(onlineNodeCount.value)}`,
        tooltip: formatNodeNames(highLoadNodes.value, (node) => {
          const metrics = getHighLoadMetrics(node, appStore.homeHighLoadThreshold)
          return `${node.name}: ${metrics.map(metric => `${metric.label} ${formatDecimal(metric.percentage)}%`).join(' / ')}`
        }),
      }
    case 'expiringNodes':
      return {
        key: 'expiringNodes',
        label: t('common.expiring'),
        icon: 'tabler:calendar-exclamation',
        value: formatCount(expiringNodes.value.length),
        unit: nodeUnit(expiringNodes.value.length),
        tooltip: formatNodeNames(expiringNodes.value, formatExpiryNode),
      }
    case 'trafficWarnings':
      return {
        key: 'trafficWarnings',
        label: t('common.trafficAlerts'),
        icon: 'tabler:traffic-cone',
        value: formatCount(trafficWarningNodes.value.length),
        unit: nodeUnit(trafficWarningNodes.value.length),
        tooltip: formatNodeNames(trafficWarningNodes.value, node => `${node.name}: ${formatDecimal(getTrafficUsedPercentage(node))}%`),
      }
    case 'connectionPeakNode':
      return {
        key: 'connectionPeakNode',
        label: t('nodes.connectionPeak'),
        icon: 'tabler:plug-connected',
        value: connectionPeakNode.value ? formatCount(connectionPeakNode.value.value) : '-',
        tooltip: connectionPeakTooltip.value,
      }
    case 'regionDistribution':
      return {
        key: 'regionDistribution',
        label: t('nodes.regions'),
        icon: 'tabler:map-pin',
        value: formatCount(regionDistribution.value.length),
        unit: languageMeta.value.regionUnit,
        tooltip: formatDistributionTooltip(regionDistribution.value),
      }
    case 'systemDistribution':
      return {
        key: 'systemDistribution',
        label: t('nodes.topOs'),
        icon: 'tabler:device-desktop',
        value: systemDistribution.value[0]?.[0] ?? '-',
        unit: systemDistribution.value[0] ? formatNodeCount(systemDistribution.value[0][1]) : undefined,
        tooltip: formatDistributionTooltip(systemDistribution.value),
      }
    case 'virtualizationDistribution':
      return {
        key: 'virtualizationDistribution',
        label: t('common.virtualization'),
        icon: 'tabler:box-multiple',
        value: virtualizationDistribution.value[0]?.[0] ?? '-',
        unit: virtualizationDistribution.value[0] ? formatNodeCount(virtualizationDistribution.value[0][1]) : undefined,
        tooltip: formatDistributionTooltip(virtualizationDistribution.value),
      }
    case 'monthlyCost':
      return {
        key: 'monthlyCost',
        label: t('nodes.monthlyCost'),
        icon: 'tabler:calendar-dollar',
        value: monthlyCostCard.value.value,
        unit: monthlyCostCard.value.unit,
      }
    case 'yearlyCost':
      return {
        key: 'yearlyCost',
        label: t('nodes.yearlyCost'),
        icon: 'tabler:receipt-2',
        value: yearlyCostCard.value.value,
        unit: yearlyCostCard.value.unit,
      }
    default:
      return getCardDefinition('memory')
  }
}

const visibleCards = computed(() => appStore.generalCardOrder.map(getCardDefinition))
const showEarth = computed(() => !appStore.hideEarth)

// 无论地球是否显示都补齐IP 地理位置，保证节点卡片国旗与地球落点始终同源。
// 仅监听与地理位置相关的静态字段，避免每轮实时指标轮询触发 deep traverse。
const nodeGeoLookupKey = computed(() =>
  nodesStore.visibleNodes
    .map(node => `${node.uuid}:${node.ipv4 ?? ''}:${node.ipv6 ?? ''}:${node.region ?? ''}`)
    .join('|'),
)
watch(
  [nodeGeoLookupKey, () => (appStore.ipGeoProviderUrls ?? []).join('|'), () => appStore.privateFeaturesAllowed],
  () => {
    if (appStore.privateFeaturesAllowed)
      void ensureNodeGeoLookup(appStore, nodesStore.visibleNodes)
    else
      resetNodeGeoLookup()
  },
  { immediate: true },
)
const activeEarthRenderer = ref(appStore.earthRenderer)
const isTiledEarth = computed(() => showEarth.value && activeEarthRenderer.value === 'tiled')
const shouldRenderHeader = computed(() => showEarth.value || visibleCards.value.length > 0)
const hasExtraCards = computed(() => visibleCards.value.length > 6)
const wrapperClass = computed(() => {
  if (!showEarth.value)
    return 'p-4 grid grid-cols-1 gap-2 h-auto'

  if (isTiledEarth.value)
    return 'p-3 sm:p-4 grid grid-cols-12 gap-2 sm:gap-3 h-auto min-h-[40rem] sm:min-h-[30rem] md:min-h-[36rem] lg:min-h-[40rem]'

  return hasExtraCards.value
    ? 'p-4 grid grid-cols-12 gap-2 h-auto md:min-h-58'
    : 'p-4 grid grid-cols-12 grid-rows-1 gap-2 h-auto md:h-58'
})
const earthClass = computed(() => {
  if (isTiledEarth.value)
    return 'col-span-12 row-start-2 min-h-[18rem] h-[18rem] sm:h-[20rem] md:h-[24rem] lg:h-[28rem]'

  return 'col-span-12 col-start-1 md:col-span-6 md:col-start-7 md:row-start-1'
})
const cardGridClass = computed(() => {
  if (!showEarth.value)
    return 'col-span-1 grid grid-cols-3 md:grid-cols-6 gap-2'

  if (isTiledEarth.value)
    return 'col-span-12 row-start-1 z-9 grid grid-cols-12 auto-rows-[4.75rem] sm:auto-rows-[5rem] md:auto-rows-[5.8rem] gap-2 sm:gap-3'

  return hasExtraCards.value
    ? 'h-auto -mt-42 md:mt-0 col-span-12 row-start-3 z-9 md:h-auto md:col-span-6 md:row-start-1 grid grid-cols-12 auto-rows-[5rem] md:auto-rows-[7rem] gap-2'
    : 'h-42 -mt-42 md:mt-0 col-span-12 row-start-3 z-9 md:h-auto md:col-span-6 md:row-start-1 grid grid-cols-12 grid-rows-2 gap-2'
})
const cardClass = 'home-overview-card group relative z-10 h-full bg-background/50 border-none hover:bg-background backdrop-blur-sm md:backdrop-blur-none transition-all'
const cardPositionClasses = [
  'col-span-4 row-span-1 col-start-1 row-start-1',
  'col-span-4 row-span-1 col-start-1 row-start-2',
  'col-span-4 row-span-1 col-start-5 row-start-1',
  'col-span-4 row-span-1 col-start-5 row-start-2',
  'col-span-4 row-span-1 col-start-9 row-start-1',
  'col-span-4 row-span-1 col-start-9 row-start-2',
]
const tiledCardPositionClasses = [
  'col-span-6 sm:col-span-3 row-span-1 sm:col-start-1 row-start-1',
  'col-span-6 sm:col-span-3 row-span-1 sm:col-start-4 row-start-1',
  'col-span-6 sm:col-span-3 row-span-1 sm:col-start-7 row-start-2 sm:row-start-1',
  'col-span-6 sm:col-span-3 row-span-1 sm:col-start-10 row-start-2 sm:row-start-1',
  'col-span-6 sm:col-span-3 row-span-1 sm:col-start-1 row-start-3 sm:row-start-2',
  'col-span-6 sm:col-span-3 row-span-1 sm:col-start-4 row-start-3 sm:row-start-2',
  'col-span-6 sm:col-span-3 row-span-1 sm:col-start-7 row-start-4 sm:row-start-2',
  'col-span-6 sm:col-span-3 row-span-1 sm:col-start-10 row-start-4 sm:row-start-2',
]
const unitClass = 'text-[11px] md:text-xs font-medium text-muted-foreground truncate'

function getCardPositionClass(index: number): string {
  if (!showEarth.value)
    return 'col-span-1 min-h-18 md:min-h-28'

  if (isTiledEarth.value)
    return tiledCardPositionClasses[index] ?? 'col-span-6 sm:col-span-3 row-span-1'

  return cardPositionClasses[index] ?? 'col-span-4 row-span-1'
}

function activateCard(card: GeneralMetricCard) {
  if (card.action === 'financeDetails')
    financeDetailsOpen.value = true
}

function handleCardKeydown(event: KeyboardEvent, card: GeneralMetricCard) {
  if (!card.action || (event.key !== 'Enter' && event.key !== ' '))
    return
  event.preventDefault()
  activateCard(card)
}

function updateFinanceCurrency(currency: CurrencyCode) {
  financeCurrency.value = currency
  financeHelper.setStoredFinanceCurrency(currency)
}

function updateExcludeFreeNodes(exclude: boolean) {
  excludeFreeNodes.value = exclude
  financeHelper.setExcludeFreeNodes(exclude)
}

function updateExchangeRate(currency: CurrencyCode, value: number) {
  financeHelper.setExchangeRateOverride(currency, value)
  exchangeRates.value = { ...exchangeRates.value, [currency]: value, CNY: 1 }
}

function resetExchangeRates() {
  financeHelper.clearExchangeRateOverrides()
  exchangeRates.value = { ...dailyExchangeRates.value }
}

onMounted(async () => {
  financeCurrency.value = financeHelper.getStoredFinanceCurrency()
  excludeFreeNodes.value = financeHelper.shouldExcludeFreeNodes()

  const { rates, source, updatedAt } = await financeHelper.getDailyExchangeRates()
  dailyExchangeRates.value = rates
  exchangeRates.value = financeHelper.applyExchangeRateOverrides(rates)
  exchangeRateSource.value = source
  exchangeRateUpdatedAt.value = updatedAt
})
</script>

<template>
  <div v-if="shouldRenderHeader" :class="wrapperClass">
    <NodeEarthGlobe
      v-if="showEarth"
      :nodes="globeNodes"
      :class="earthClass"
      @renderer-change="activeEarthRenderer = $event"
    />

    <div v-if="visibleCards.length > 0" :class="cardGridClass">
      <CardX
        v-for="(card, index) in visibleCards"
        :key="card.key"
        :data-general-card-key="card.key"
        hoverable
        :class="[cardClass, getCardPositionClass(index), card.action && 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring']"
        :content-class="languageMeta.wrapLabels ? 'h-full !p-2 sm:!p-3' : 'h-full !p-3'"
        :role="card.action ? 'button' : undefined"
        :tabindex="card.action ? 0 : undefined"
        :aria-label="card.action ? t('nodes.cardDetails', { label: card.label }) : undefined"
        @click="activateCard(card)"
        @keydown="handleCardKeydown($event, card)"
      >
        <div class="flex h-full flex-col justify-between gap-1">
          <div class="flex items-start justify-between gap-2" :class="languageMeta.wrapLabels && 'metric-heading-wrap'">
            <span class="text-xs font-medium text-muted-foreground" :class="!languageMeta.wrapLabels ? 'tracking-wider truncate' : 'leading-tight'">{{ card.label }}</span>
            <Icon
              :icon="card.icon" :width="20" :height="20"
              class="shrink-0 text-slate-500/20 group-hover:text-slate-500 transition-colors"
            />
          </div>
          <DataTooltip
            as="span"
            placement="top"
            :content="card.tooltip"
            class="min-w-0"
            content-class="whitespace-pre-wrap max-w-[min(18rem,calc(100vw-2rem))] break-words px-2 py-1 left-0 -translate-x-0 leading-normal"
          >
            <Transition v-bind="metricSwitchTransitionProps">
              <div
                :key="`${card.key}-${summaryTransitionKey}`"
                class="flex items-baseline gap-1 min-w-0"
                :class="languageMeta.wrapLabels && 'flex-wrap gap-y-0 leading-tight'"
                :style="getMetricSwitchStyle(index)"
              >
                <span class="text-md md:text-2xl font-bold leading-none tracking-tight truncate">
                  {{ card.value }}
                </span>
                <span v-if="card.unit" :class="unitClass">
                  {{ card.unit }}
                </span>
              </div>
            </Transition>
          </DataTooltip>
        </div>
      </CardX>
    </div>
  </div>

  <FinanceDetailsDialog
    v-if="financeDetailsOpen"
    v-model:open="financeDetailsOpen"
    :nodes="summaryNodes"
    :rates="exchangeRates"
    :source="exchangeRateSource"
    :rates-updated-at="exchangeRateUpdatedAt"
    :currency="financeCurrency"
    :exclude-free="excludeFreeNodes"
    :now="currentTime"
    @update:currency="updateFinanceCurrency"
    @update:exclude-free="updateExcludeFreeNodes"
    @update:rate="updateExchangeRate"
    @reset-rates="resetExchangeRates"
  />
</template>

<style scoped>
.metric-heading-wrap {
  container-type: inline-size;
}

@container (width < 8.5rem) {
  .metric-heading-wrap > svg {
    display: none;
  }
}

@container (width < 5rem) {
  .metric-heading-wrap > span {
    font-size: 11px;
    overflow-wrap: anywhere;
  }
}
.metric-switch-enter-active,
.metric-switch-leave-active {
  transition:
    opacity 160ms ease,
    transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
    filter 180ms ease;
}

.metric-switch-enter-active {
  transition-delay: var(--metric-switch-delay, 0ms);
}

.metric-switch-enter-from {
  opacity: 0;
  transform: translateY(6px);
  filter: blur(3px);
}

.metric-switch-leave-to {
  opacity: 0;
  transform: translateY(-4px);
  filter: blur(2px);
}

@media (prefers-reduced-motion: reduce) {
  .metric-switch-enter-active,
  .metric-switch-leave-active {
    transition: none;
    transition-delay: 0ms;
  }

  .metric-switch-enter-from,
  .metric-switch-leave-to {
    opacity: 1;
    transform: none;
    filter: none;
  }
}
</style>
