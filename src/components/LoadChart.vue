<script setup lang="ts">
import type { MessageKey } from '@/i18n'
import type { ChartDashboardCardKey } from '@/stores/app'
import type { NormalizedMetricSeries } from '@/utils/metricSeries'
import type { RecordFormat } from '@/utils/recordHelper'
import type { MetricQueryParams, MetricSeries, PingTaskInfo, StatusRecord } from '@/utils/rpc'
import { Icon } from '@iconify/vue'
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import dayjs from 'dayjs'
import { computed, onMounted, reactive, ref, shallowRef, watch, watchEffect } from 'vue'
import VChart from 'vue-echarts'
import MetricChartHeader from '@/components/MetricChartHeader.vue'
import MetricSeriesChartCard from '@/components/MetricSeriesChartCard.vue'
import { Button } from '@/components/ui/button'
import { CardX } from '@/components/ui/card-x'
import { Empty } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useChartTimeRange } from '@/composables/useChartTimeRange'
import { loadNodeLoadRecords, useNodeLoadStats } from '@/composables/useNodeLoadStats'
import { METRIC_CHART_GRID, METRIC_CHART_LEGEND } from '@/constants/chart'
import { LOAD_RECORD_MAX_COUNT } from '@/constants/load'
import { formatChartTime, t } from '@/i18n'
import { loadMetricDefinitions, loadPublicPingTasks, queryMetrics } from '@/services/metrics.service'
import { useAppStore } from '@/stores/app'
import { useNodesStore } from '@/stores/nodes'
import { getChartSeriesPalette, getLoadChartPalette, getMetricChartTheme } from '@/utils/chartPalette'
import { gpuUsageFromStatus } from '@/utils/gpuHelper'
import { formatBytes, formatBytesSplit } from '@/utils/helper'
import { comparePingTaskOrder, createPingTaskOrderMap, metricTags, normalizeMetricSeriesList } from '@/utils/metricSeries'
import { escapePingTooltip, pingChartTaskLabels } from '@/utils/pingChartPresentation'
import { fillMissingTimePoints } from '@/utils/recordHelper'
import { getSharedRpc } from '@/utils/rpc'
import '@/utils/echarts' // 共享 ECharts 配置

const props = defineProps<{
  uuid: string
}>()

const appStore = useAppStore()
const nodesStore = useNodesStore()

// 从 publicSettings 获取记录保留时间
const maxRecordPreserveTime = computed(() => appStore.publicSettings?.record_preserve_time || 720)

const dataUpdateInterval = computed(() => appStore.dataUpdateInterval * 1000)
const detailLoadStatsHours = computed(() => appStore.publicSettings?.record_preserve_time || 720)

// 使用 store 中的 isDark computed
const isDark = computed(() => appStore.isDark)

const chartColors = reactive(getLoadChartPalette(appStore.colorVisionFriendly))

watchEffect(() => {
  Object.assign(chartColors, getLoadChartPalette(appStore.colorVisionFriendly))
})

const LOAD_METRIC_KEYS = [
  'cpu.usage',
  'load.average',
  'memory.used',
  'memory.total',
  'swap.used',
  'swap.total',
  'temperature',
  'disk.used',
  'disk.total',
  'net.in.rate',
  'net.out.rate',
  'net.total.down',
  'net.total.up',
  'traffic.down',
  'traffic.up',
  'process.count',
  'connections.tcp',
  'connections.udp',
  'gpu.usage',
  'gpu.device.usage',
  'gpu.memory.used',
  'gpu.memory.total',
  'gpu.temperature',
  'ping.latency_ms',
  'ping.loss',
] as const

const CUSTOM_VIEW_LABEL = 'charts.custom'
const PING_METRIC_KEYS = ['ping.latency_ms', 'ping.loss'] as const
const METRIC_HISTORY_MAX_POINTS = 700
const REALTIME_METRIC_REFRESH_MS = 30_000

interface MetricChartSeriesData {
  name: string
  color: string
  kind: 'bytes' | 'bytesPerSecond' | 'count' | 'milliseconds' | 'percent' | 'temperature'
  data: Array<[string, number | null]>
  dashed?: boolean
}

type LoadMetricKey = typeof LOAD_METRIC_KEYS[number]

// 图表主题相关颜色
const chartThemeColors = computed(() => getMetricChartTheme(isDark.value))

// 通用 Tooltip 配置
const baseTooltipConfig = computed(() => ({
  trigger: 'axis' as const,
  confine: false,
  backgroundColor: chartThemeColors.value.tooltipBg,
  borderColor: 'transparent',
  borderWidth: 0,
  borderRadius: 6,
  textStyle: {
    color: chartThemeColors.value.text,
    fontSize: 12,
    lineHeight: 20,
  },
  extraCssText: `backdrop-filter: blur(5px);z-index:9;box-shadow:0 0 0 1px ${chartThemeColors.value.tooltipShadow}, 0 0 16px ${chartThemeColors.value.tooltipShadow}`,
  axisPointer: {
    type: 'cross' as const,
    crossStyle: {
      color: chartThemeColors.value.textTertiary,
    },
    lineStyle: {
      color: chartThemeColors.value.crosshairColor,
      width: 1,
      type: 'dashed' as const,
    },
    shadowStyle: {
      color: chartThemeColors.value.crosshairColor,
    },
  },
}))

const baseLegendConfig = computed(() => ({
  ...METRIC_CHART_LEGEND,
  textStyle: { ...METRIC_CHART_LEGEND.textStyle, color: chartThemeColors.value.textSecondary },
  pageTextStyle: { color: chartThemeColors.value.textSecondary },
}))

// 视图选项
const presetViews = [
  { label: 'charts.fourHours', hours: 4 },
  { label: 'charts.day', hours: 24 },
  { label: 'charts.week', hours: 168 },
  { label: 'charts.month', hours: 720 },
] as const

const {
  availableViews,
  selectedView,
  customStartInput,
  customEndInput,
  isCustomRange,
  customRange,
  customRangeError,
} = useChartTimeRange({
  presetViews,
  maxPreserveHours: maxRecordPreserveTime,
  includeRealtime: true,
  realtimeLabel: 'charts.live',
  customLabel: CUSTOM_VIEW_LABEL,
  minExtraHours: 4,
})
const selectedHours = computed(() => {
  const view = availableViews.value.find(v => v.value === selectedView.value)
  return view?.hours
})
const isRealtime = computed(() => selectedView.value === 'charts.live')
const effectiveHistoryHours = computed(() => isCustomRange.value ? customRange.value?.hours ?? 4 : selectedHours.value ?? 4)

// 数据状态
const remoteData = shallowRef<StatusRecord[]>([])
const metricData = shallowRef<RecordFormat[] | null>(null)
const rawMetricSeries = shallowRef<NormalizedMetricSeries[]>([])
const availableMetricKeys = shallowRef<Set<string>>(new Set())
const pingTasks = shallowRef<PingTaskInfo[]>([])
const loading = ref(false)
const isInitialLoad = ref(true) // 是否为首次加载（用于控制实时模式下的 NSpin 显示）
const error = shallowRef<MessageKey | null>(null)
const errorMessage = computed(() => error.value ? t(error.value) : '')
let lastRealtimeMetricFetchAt = 0

// 节点信息
const nodeInfo = computed(() => nodesStore.nodesByUuid.get(props.uuid))
const { diskPrediction, diskPredictionState } = useNodeLoadStats(
  () => props.uuid,
  {
    hours: () => detailLoadStatsHours.value,
    enabled: () => appStore.diskPredictionEnabled && appStore.privateFeaturesAllowed,
    diskTotal: () => nodeInfo.value?.disk_total ?? 0,
    online: () => nodeInfo.value?.online ?? false,
    permission: 'diskPrediction',
  },
)
const diskPredictionSummary = computed(() => {
  if (!appStore.diskPredictionEnabled || !appStore.privateFeaturesAllowed)
    return ''

  const prediction = diskPrediction.value
  if (prediction) {
    const days = Math.max(0, Math.ceil(prediction.daysUntilFull))
    return days <= 0
      ? t('charts.full')
      : t('charts.daysToFull', { days })
  }

  const state = diskPredictionState.value
  if (state.reason === 'no_samples')
    return t('charts.noTrend')
  if (state.reason === 'insufficient_samples')
    return t('charts.fewSamples')
  if (state.reason === 'insufficient_duration')
    return t('charts.collecting')
  return ''
})

// RPC 客户端
const rpc = getSharedRpc()

// ==================== 数据获取 ====================

function gpuDetailsFromStatus(record: StatusRecord): RecordFormat['gpu_detailed'] {
  if (!record.gpu_detailed_info?.length)
    return undefined

  const details: NonNullable<RecordFormat['gpu_detailed']> = {}
  record.gpu_detailed_info.forEach((item, index) => {
    const deviceIndex = item.device_index ?? index
    const memUsed = metricValue(item.memory_used)
    const memTotal = metricValue(item.memory_total)
    details[deviceIndex] = {
      usage: metricValue(item.utilization ?? item.usage),
      memory: memUsed != null && memTotal && memTotal > 0 ? memUsed / memTotal * 100 : null,
      temperature: metricValue(item.temperature),
      device_index: deviceIndex,
      device_name: item.device_name || item.name,
      mem_total: memTotal ?? undefined,
      mem_used: memUsed ?? undefined,
    }
  })
  return details
}

function averageGpuMemoryPercent(details: NonNullable<RecordFormat['gpu_detailed']>): number | null {
  const percents = Object.values(details)
    .map(detail => detail.memory)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  if (!percents.length)
    return null
  return percents.reduce((sum, value) => sum + value, 0) / percents.length
}

function statusToRecordFormat(records: StatusRecord[]): RecordFormat[] {
  return records.map((r) => {
    const gpuDetailed = gpuDetailsFromStatus(r)
    const gpu = metricValue(gpuUsageFromStatus(r))
    return {
      client: r.client,
      time: r.time,
      cpu: metricValue(r.cpu),
      gpu,
      gpu_usage: gpu,
      gpu_memory: gpuDetailed
        ? averageGpuMemoryPercent(gpuDetailed)
        : null,
      gpu_detailed: gpuDetailed,
      ram: metricValue(r.ram),
      ram_total: metricValue(r.ram_total),
      swap: metricValue(r.swap),
      swap_total: metricValue(r.swap_total),
      load: metricValue(r.load),
      temp: metricValue(r.temp),
      disk: metricValue(r.disk),
      disk_total: metricValue(r.disk_total),
      net_in: metricValue(r.net_in),
      net_out: metricValue(r.net_out),
      net_total_up: metricValue(r.net_total_up),
      net_total_down: metricValue(r.net_total_down),
      traffic_up: metricValue(r.traffic_up),
      traffic_down: metricValue(r.traffic_down),
      process: metricValue(r.process),
      connections: metricValue(r.connections),
      connections_udp: metricValue(r.connections_udp),
    }
  })
}

function metricValue(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function getMetricDeviceKey(series: MetricSeries): string {
  const tags = metricTags(series)
  const index = tags.device_index ?? tags.gpu_index ?? tags.index
  const name = tags.device_name ?? tags.gpu_name ?? tags.name
  return String(index ?? name ?? '0')
}

function getMetricDeviceIndex(series: MetricSeries): number {
  const tags = metricTags(series)
  const rawIndex = tags.device_index ?? tags.gpu_index ?? tags.index
  const numericIndex = Number(rawIndex)
  return Number.isFinite(numericIndex) ? numericIndex : Math.abs(getMetricDeviceKey(series).split('').reduce((sum, char) => sum + char.charCodeAt(0), 0))
}

function getMetricDeviceName(series: MetricSeries): string | undefined {
  const tags = metricTags(series)
  const name = tags.device_name ?? tags.gpu_name ?? tags.name
  return typeof name === 'string' && name.trim() ? name.trim() : undefined
}

function ensureMetricRow(rows: Map<string, RecordFormat>, time: string): RecordFormat {
  const existing = rows.get(time)
  if (existing)
    return existing

  const node = nodeInfo.value
  const row: RecordFormat = {
    client: props.uuid,
    time,
    cpu: null,
    gpu: null,
    gpu_usage: null,
    gpu_memory: null,
    ram: null,
    ram_total: node?.mem_total ?? null,
    swap: null,
    swap_total: node?.swap_total ?? null,
    load: null,
    temp: null,
    disk: null,
    disk_total: node?.disk_total ?? null,
    net_in: null,
    net_out: null,
    net_total_up: null,
    net_total_down: null,
    traffic_up: null,
    traffic_down: null,
    process: null,
    connections: null,
    connections_udp: null,
  }
  rows.set(time, row)
  return row
}

function applyMetricPoint(row: RecordFormat, key: LoadMetricKey, value: number | null, series: MetricSeries): void {
  switch (key) {
    case 'cpu.usage':
      row.cpu = value
      break
    case 'load.average':
      row.load = value
      break
    case 'memory.used':
      row.ram = value
      break
    case 'memory.total':
      row.ram_total = value
      break
    case 'swap.used':
      row.swap = value
      break
    case 'swap.total':
      row.swap_total = value
      break
    case 'temperature':
      row.temp = value
      break
    case 'disk.used':
      row.disk = value
      break
    case 'disk.total':
      row.disk_total = value
      break
    case 'net.in.rate':
      row.net_in = value
      break
    case 'net.out.rate':
      row.net_out = value
      break
    case 'net.total.down':
      row.net_total_down = value
      break
    case 'net.total.up':
      row.net_total_up = value
      break
    case 'traffic.down':
      row.traffic_down = value
      break
    case 'traffic.up':
      row.traffic_up = value
      break
    case 'process.count':
      row.process = value
      break
    case 'connections.tcp':
      row.connections = value
      break
    case 'connections.udp':
      row.connections_udp = value
      break
    case 'gpu.usage':
      row.gpu = value
      row.gpu_usage = value
      break
    case 'gpu.device.usage': {
      const deviceIndex = getMetricDeviceIndex(series)
      row.gpu_detailed ??= {}
      row.gpu_detailed[deviceIndex] ??= { usage: null, memory: null, temperature: null, device_index: deviceIndex, device_name: getMetricDeviceName(series) }
      row.gpu_detailed[deviceIndex].usage = value
      row.gpu_usage = row.gpu_usage ?? value
      row.gpu = row.gpu ?? value
      break
    }
    case 'gpu.memory.used': {
      const deviceIndex = getMetricDeviceIndex(series)
      row.gpu_detailed ??= {}
      row.gpu_detailed[deviceIndex] ??= { usage: null, memory: null, temperature: null, device_index: deviceIndex, device_name: getMetricDeviceName(series) }
      row.gpu_detailed[deviceIndex].mem_used = value ?? undefined
      break
    }
    case 'gpu.memory.total': {
      const deviceIndex = getMetricDeviceIndex(series)
      row.gpu_detailed ??= {}
      row.gpu_detailed[deviceIndex] ??= { usage: null, memory: null, temperature: null, device_index: deviceIndex, device_name: getMetricDeviceName(series) }
      row.gpu_detailed[deviceIndex].mem_total = value ?? undefined
      break
    }
    case 'gpu.temperature': {
      const deviceIndex = getMetricDeviceIndex(series)
      row.gpu_detailed ??= {}
      row.gpu_detailed[deviceIndex] ??= { usage: null, memory: null, temperature: null, device_index: deviceIndex, device_name: getMetricDeviceName(series) }
      row.gpu_detailed[deviceIndex].temperature = value
      break
    }
  }
}

function finalizeGpuRows(rows: RecordFormat[]): RecordFormat[] {
  for (const row of rows) {
    if (!row.gpu_detailed)
      continue

    const usages: number[] = []
    const memories: number[] = []
    for (const detail of Object.values(row.gpu_detailed)) {
      if (detail.mem_used != null && detail.mem_total && detail.mem_total > 0)
        detail.memory = detail.mem_used / detail.mem_total * 100
      if (typeof detail.usage === 'number' && Number.isFinite(detail.usage))
        usages.push(detail.usage)
      if (typeof detail.memory === 'number' && Number.isFinite(detail.memory))
        memories.push(detail.memory)
    }

    if (row.gpu_usage == null && usages.length)
      row.gpu_usage = usages.reduce((sum, value) => sum + value, 0) / usages.length
    row.gpu ??= row.gpu_usage
    if (row.gpu_memory == null && memories.length)
      row.gpu_memory = memories.reduce((sum, value) => sum + value, 0) / memories.length
  }
  return rows
}

function getGpuDeviceNames(record: RecordFormat | null): string {
  if (!record?.gpu_detailed)
    return nodeInfo.value?.gpu_name || ''
  return Object.values(record.gpu_detailed)
    .map(detail => detail.device_name || (detail.device_index === undefined ? '' : `GPU ${detail.device_index}`))
    .filter(Boolean)
    .join(' / ')
}

function metricSeriesToRecordFormat(seriesList: MetricSeries[]): RecordFormat[] {
  const rows = new Map<string, RecordFormat>()
  const normalizedSeriesList = normalizeMetricSeriesList(seriesList)

  for (const series of normalizedSeriesList) {
    if (!LOAD_METRIC_KEYS.includes(series.metric_key as LoadMetricKey))
      continue

    const key = series.metric_key as LoadMetricKey
    if (key === 'ping.latency_ms' || key === 'ping.loss')
      continue

    for (const point of series.points) {
      const row = ensureMetricRow(rows, point.time)
      applyMetricPoint(row, key, metricValue(point.value), series)
    }
  }

  return finalizeGpuRows([...rows.values()].sort((a, b) => dayjs(a.time).valueOf() - dayjs(b.time).valueOf()))
}

interface MetricHistoryData {
  records: RecordFormat[]
  series: NormalizedMetricSeries[]
}

async function loadMetricCatalog(): Promise<void> {
  const [definitions, tasks] = await Promise.all([
    loadMetricDefinitions().catch(() => []),
    loadPublicPingTasks().catch(() => []),
  ])
  availableMetricKeys.value = new Set(definitions.map(definition => definition.name))
  pingTasks.value = tasks
}

async function loadMetricHistoryRecords(params: Pick<MetricQueryParams, 'hours' | 'start' | 'end'>): Promise<MetricHistoryData | null> {
  const definitions = await loadMetricDefinitions()
  const availableKeys = new Set(definitions.map(definition => definition.name))
  availableMetricKeys.value = availableKeys
  const metricKeys = LOAD_METRIC_KEYS.filter(key => availableKeys.has(key))
  if (!metricKeys.length)
    return null

  const result = await queryMetrics({
    metric_keys: metricKeys,
    entity_id: props.uuid,
    ...params,
    downsample: true,
    fill_empty: true,
    max_points: METRIC_HISTORY_MAX_POINTS,
    aggregation: 'avg',
    aggregation_by_metric: {
      'net.in.rate': 'max',
      'net.out.rate': 'max',
      'net.total.up': 'last',
      'net.total.down': 'last',
    },
  })

  const series = normalizeMetricSeriesList(result.series)
  if (!series.some(item => item.points.length > 0))
    return null

  return {
    records: metricSeriesToRecordFormat(result.series),
    series,
  }
}

async function refreshRealtimeMetricSeries(force = false): Promise<void> {
  const cards = appStore.chartDashboardTemplate.cards
  if (!cards.includes('ping') && !cards.includes('pingLoss')) {
    rawMetricSeries.value = []
    return
  }

  const now = Date.now()
  if (!force && now - lastRealtimeMetricFetchAt < REALTIME_METRIC_REFRESH_MS)
    return
  lastRealtimeMetricFetchAt = now
  const requestedUuid = props.uuid

  try {
    if (!availableMetricKeys.value.size)
      await loadMetricCatalog()

    const metricKeys = PING_METRIC_KEYS.filter(key => availableMetricKeys.value.has(key))
    if (!metricKeys.length) {
      rawMetricSeries.value = []
      return
    }

    const result = await queryMetrics({
      metric_keys: [...metricKeys],
      entity_id: props.uuid,
      hours: 1,
      downsample: true,
      fill_empty: true,
      max_points: 150,
      aggregation: 'avg',
    })
    if (!isRealtime.value || props.uuid !== requestedUuid)
      return
    rawMetricSeries.value = normalizeMetricSeriesList(result.series)
  }
  catch {
    if (isRealtime.value && props.uuid === requestedUuid)
      rawMetricSeries.value = []
  }
}

async function fetchRecentData() {
  if (!props.uuid)
    return

  metricData.value = null
  void refreshRealtimeMetricSeries()

  // 只在首次加载时显示 loading
  if (isInitialLoad.value) {
    loading.value = true
  }
  error.value = null

  try {
    const result = await rpc.getNodeRecentStatus(props.uuid)
    const records = result?.records || []
    records.sort((a, b) => dayjs(a.time).valueOf() - dayjs(b.time).valueOf())
    const maxLength = 150
    remoteData.value = records.slice(-maxLength)
  }
  catch {
    error.value = 'charts.loadFailed'
    remoteData.value = []
  }
  finally {
    loading.value = false
    isInitialLoad.value = false
  }
}

async function fetchHistoryData() {
  if (!props.uuid)
    return

  if (isCustomRange.value && !customRange.value) {
    metricData.value = null
    rawMetricSeries.value = []
    remoteData.value = []
    error.value = customRangeError.value || 'charts.invalidRange'
    return
  }

  const range = customRange.value
  const hours = effectiveHistoryHours.value
  const metricParams: Pick<MetricQueryParams, 'hours' | 'start' | 'end'> = isCustomRange.value && range
    ? { start: range.start.toDate().toISOString(), end: range.end.toDate().toISOString() }
    : { hours }

  loading.value = true
  error.value = null

  try {
    const metricHistory = await loadMetricHistoryRecords(metricParams).catch(() => null)
    const hasCpuHistory = metricHistory?.records.some(record => record.cpu !== null && Number.isFinite(record.cpu)) ?? false
    if (metricHistory && hasCpuHistory) {
      metricData.value = metricHistory.records
      rawMetricSeries.value = metricHistory.series
      remoteData.value = []
    }
    else {
      metricData.value = null
      rawMetricSeries.value = metricHistory?.series ?? []
      remoteData.value = await loadNodeLoadRecords(props.uuid, hours, LOAD_RECORD_MAX_COUNT)
    }
  }
  catch {
    error.value = 'charts.loadFailed'
    remoteData.value = []
    metricData.value = null
    rawMetricSeries.value = []
  }
  finally {
    loading.value = false
  }
}

async function fetchData() {
  if (isRealtime.value) {
    await fetchRecentData()
  }
  else {
    await fetchHistoryData()
  }
}

// ==================== 数据处理 ====================

const chartData = computed(() => {
  // 后端 queryMetrics 已按 max_points (700) 完成降采样与 fill_empty，
  // 直接使用可避免被前端 15 分钟网格二次抽稀并丢失短时峰值。
  if (metricData.value)
    return metricData.value

  const data = statusToRecordFormat(remoteData.value)
  if (!data.length)
    return []

  if (isRealtime.value) {
    return data
  }

  const hours = effectiveHistoryHours.value
  const minute = 60
  const hour = minute * 60
  let intervalSec: number
  let maxGap: number

  if (hours <= 4) {
    intervalSec = minute
    maxGap = minute * 2
  }
  else if (hours > 120) {
    intervalSec = hour
    maxGap = hour * 2
  }
  else {
    intervalSec = minute * 15
    maxGap = minute * 30
  }

  return fillMissingTimePoints(data, intervalSec, hours * 3600, maxGap)
})

const latestStatus = computed(() => {
  const data = chartData.value
  if (!data.length)
    return null
  return data.at(-1) ?? null
})

const hasGpuData = computed(() => chartData.value.some(record => record.gpu != null || record.gpu_usage != null || record.gpu_memory != null || record.gpu_detailed))

const metricSeriesColors = reactive(getChartSeriesPalette(appStore.colorVisionFriendly))

watchEffect(() => {
  metricSeriesColors.splice(0, metricSeriesColors.length, ...getChartSeriesPalette(appStore.colorVisionFriendly))
})

const pingTaskMap = computed(() => new Map(pingTasks.value.map(task => [String(task.id), task])))
const pingTaskLabels = computed(() => pingChartTaskLabels(pingTasks.value))
const pingTaskOrder = computed(() => createPingTaskOrderMap(pingTasks.value))

function seriesHasData(series: MetricChartSeriesData): boolean {
  return series.data.some(([, value]) => value !== null && Number.isFinite(value))
}

function recordMetricSeries(
  name: string,
  color: string,
  kind: MetricChartSeriesData['kind'],
  getter: (record: RecordFormat) => number | null | undefined,
  dashed = false,
): MetricChartSeriesData {
  return {
    name,
    color,
    kind,
    dashed,
    data: chartData.value.map(record => [record.time, metricValue(getter(record))]),
  }
}

function gpuDeviceEntries(): Array<{ index: number, name: string }> {
  const devices = new Map<number, string>()
  for (const record of chartData.value) {
    for (const [rawIndex, detail] of Object.entries(record.gpu_detailed ?? {})) {
      const index = detail.device_index ?? Number(rawIndex)
      devices.set(index, detail.device_name || `GPU ${index + 1}`)
    }
  }
  return [...devices.entries()]
    .sort(([left], [right]) => left - right)
    .map(([index, name]) => ({ index, name }))
}

const trafficChartSeries = computed<MetricChartSeriesData[]>(() => [
  recordMetricSeries(t('charts.totalDownload'), chartColors.quinary, 'bytes', record => record.net_total_down),
  recordMetricSeries(t('charts.totalUpload'), chartColors.quaternary, 'bytes', record => record.net_total_up),
  recordMetricSeries(t('charts.cycleDownload'), chartColors.tertiary, 'bytes', record => record.traffic_down, true),
  recordMetricSeries(t('charts.cycleUpload'), chartColors.secondary, 'bytes', record => record.traffic_up, true),
].filter(seriesHasData))

const gpuMemoryChartSeries = computed<MetricChartSeriesData[]>(() => gpuDeviceEntries().flatMap((device, index) => {
  const used = recordMetricSeries(
    t('charts.used', { name: device.name }),
    metricSeriesColors[index * 2 % metricSeriesColors.length]!,
    'bytes',
    record => record.gpu_detailed?.[device.index]?.mem_used,
  )
  const total = recordMetricSeries(
    t('charts.totalCapacity', { name: device.name }),
    metricSeriesColors[(index * 2 + 1) % metricSeriesColors.length]!,
    'bytes',
    record => record.gpu_detailed?.[device.index]?.mem_total,
    true,
  )
  return [used, total].filter(seriesHasData)
}))

const temperatureChartSeries = computed<MetricChartSeriesData[]>(() => {
  const series = [recordMetricSeries(t('common.temperature'), chartColors.secondary, 'temperature', record => record.temp)]
  if (appStore.gpuChartEnabled) {
    series.push(...gpuDeviceEntries().map((device, index) => recordMetricSeries(
      t('charts.deviceTemperature', { name: device.name }),
      metricSeriesColors[index % metricSeriesColors.length]!,
      'temperature',
      record => record.gpu_detailed?.[device.index]?.temperature,
    )))
  }
  return series.filter(seriesHasData)
})

function pingSeries(metricKey: 'ping.latency_ms' | 'ping.loss'): MetricChartSeriesData[] {
  return rawMetricSeries.value
    .filter(series => series.metric_key === metricKey)
    .sort((left, right) => comparePingTaskOrder(metricTags(left), metricTags(right), pingTaskOrder.value))
    .map<MetricChartSeriesData>((series, index) => {
      const tags = metricTags(series)
      const taskId = String(tags.task_id ?? tags.task ?? '')
      const taskName = pingTaskLabels.value.get(Number(taskId)) || pingTaskMap.value.get(taskId)?.name || (taskId ? t('common.task', { id: taskId }) : `Ping ${index + 1}`)
      return {
        name: taskName,
        color: metricSeriesColors[index % metricSeriesColors.length]!,
        kind: metricKey === 'ping.loss' ? 'percent' : 'milliseconds',
        dashed: appStore.colorVisionFriendly && index % 2 === 1,
        data: series.points.map(point => [
          point.time,
          point.value === null || !Number.isFinite(point.value)
            ? null
            : metricKey === 'ping.loss' ? point.value * 100 : point.value,
        ] as [string, number | null]),
      }
    })
    .filter(seriesHasData)
}

const pingChartSeries = computed<MetricChartSeriesData[]>(() => pingSeries('ping.latency_ms'))
const pingLossChartSeries = computed<MetricChartSeriesData[]>(() => pingSeries('ping.loss'))

const hasTrafficData = computed(() => trafficChartSeries.value.length > 0)
const hasGpuMemoryData = computed(() => gpuMemoryChartSeries.value.length > 0)
const hasTemperatureData = computed(() => temperatureChartSeries.value.length > 0)
const hasPingData = computed(() => pingChartSeries.value.length > 0)
const hasPingLossData = computed(() => pingLossChartSeries.value.length > 0)

// ==================== 工具函数 ====================

function formatTime(time: string, showDate: boolean): string {
  const date = dayjs(time)
  if (showDate) {
    return formatChartTime(date.valueOf())
  }
  return date.format('HH:mm')
}

function formatTimeForTooltip(time: string, hours: number): string {
  const date = dayjs(time)
  if (hours < 24) {
    return date.format('HH:mm:ss')
  }
  return formatChartTime(date.valueOf())
}

const showDateInAxis = computed(() => (effectiveHistoryHours.value) >= 24)

// 通用 X 轴配置
const baseXAxisConfig = computed(() => ({
  type: 'category' as const,
  data: chartData.value.map(r => formatTime(r.time, showDateInAxis.value)),
  axisLabel: {
    fontSize: 11,
    color: chartThemeColors.value.textSecondary,
    margin: 12,
  },
  axisLine: {
    show: true,
    lineStyle: { color: chartThemeColors.value.borderColor, width: 1 },
  },
  axisTick: { show: false },
  boundaryGap: false,
}))

// 通用 Y 轴配置
const baseYAxisConfig = computed(() => ({
  type: 'value' as const,
  axisLabel: {
    fontSize: 11,
    color: chartThemeColors.value.textSecondary,
  },
  axisLine: { show: false },
  axisTick: { show: false },
  splitLine: {
    lineStyle: {
      color: chartThemeColors.value.splitLineColor,
      type: 'dashed' as const,
    },
  },
}))

// ==================== 图表配置 ====================

// CPU 图表
const cpuChartOption = computed(() => ({
  animation: false,
  // 全局颜色配置（确保 Tooltip 圆点颜色与线条一致）
  color: [chartColors.primary, chartColors.secondary],
  tooltip: {
    ...baseTooltipConfig.value,
    formatter: (params: unknown) => {
      const p = params as Array<{ dataIndex: number, seriesName: string, value: number, color: string }>
      if (!p.length)
        return ''
      const firstParam = p[0]
      if (!firstParam)
        return ''
      const record = chartData.value[firstParam.dataIndex]
      if (!record)
        return ''

      const timeStr = formatTimeForTooltip(record.time, effectiveHistoryHours.value)
      let html = `<div style="font-weight:600;margin-bottom:6px;color:${chartThemeColors.value.textSecondary}">${timeStr}</div>`
      html += '<div style="display:flex;flex-direction:column;gap:4px">'

      for (const item of p) {
        const colorDot = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${item.color};margin-right:8px;flex-shrink:0"></span>`
        if (item.seriesName === 'CPU') {
          html += `<div style="display:flex;align-items:center">${colorDot}<span>CPU</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${item.value?.toFixed(1) ?? '-'}%</span></div>`
        }
        else if (item.seriesName === t('common.load')) {
          html += `<div style="display:flex;align-items:center">${colorDot}<span>${t('common.systemLoad')}</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${item.value?.toFixed(2) ?? '-'}</span></div>`
        }
      }
      html += '</div>'
      return html
    },
  },
  legend: { ...baseLegendConfig.value, data: ['CPU', t('common.load')] },
  grid: METRIC_CHART_GRID,
  xAxis: baseXAxisConfig.value,
  yAxis: [
    {
      ...baseYAxisConfig.value,
      name: 'CPU %',
      nameTextStyle: { color: chartThemeColors.value.textSecondary, padding: [0, 40, 0, 0] },
      min: 0,
      max: 100,
      axisLabel: { ...baseYAxisConfig.value.axisLabel, formatter: '{value}%' },
    },
    {
      ...baseYAxisConfig.value,
      name: t('common.load'),
      nameTextStyle: { color: chartThemeColors.value.textSecondary, padding: [0, 0, 0, 40] },
      min: 0,
      splitLine: { show: false },
    },
  ],
  series: [
    {
      name: 'CPU',
      type: 'line',
      data: chartData.value.map(r => r.cpu),

      showSymbol: false,
      yAxisIndex: 0,
      lineStyle: { width: 1.5, color: chartColors.primary, cap: 'round' as const },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: chartColors.primaryAreaStrong },
            { offset: 1, color: chartColors.primaryAreaFaint },
          ],
        },
      },
    },
    {
      name: t('common.load'),
      type: 'line',
      data: chartData.value.map(r => r.load),

      showSymbol: false,
      yAxisIndex: 1,
      lineStyle: { width: 1.5, color: chartColors.secondary, cap: 'round' as const },
    },
  ],
}))

// 内存图表
const memoryChartOption = computed(() => ({
  animation: false,
  color: [chartColors.primary, chartColors.quinary, chartColors.secondary, chartColors.quaternary],
  tooltip: {
    ...baseTooltipConfig.value,
    formatter: (params: unknown) => {
      const p = params as Array<{ dataIndex: number, seriesName: string, value: number, color: string }>
      if (!p.length)
        return ''
      const firstParam = p[0]
      if (!firstParam)
        return ''
      const record = chartData.value[firstParam.dataIndex]
      if (!record)
        return ''

      const ramUsed = record.ram ?? 0
      const ramTotal = record.ram_total ?? nodeInfo.value?.mem_total ?? 0
      const swapUsed = record.swap ?? 0
      const swapTotal = record.swap_total ?? nodeInfo.value?.swap_total ?? 0
      const ramPercent = ramTotal > 0 ? ((ramUsed / ramTotal) * 100).toFixed(1) : '0'
      const swapPercent = swapTotal > 0 ? ((swapUsed / swapTotal) * 100).toFixed(1) : '0'

      const timeStr = formatTimeForTooltip(record.time, effectiveHistoryHours.value)
      let html = `<div style="font-weight:600;margin-bottom:6px;color:${chartThemeColors.value.textSecondary}">${timeStr}</div>`
      html += '<div style="display:flex;flex-direction:column;gap:4px">'

      for (const item of p) {
        const colorDot = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${item.color};margin-right:8px;flex-shrink:0"></span>`
        if (item.seriesName === 'RAM') {
          html += `<div style="display:flex;align-items:center">${colorDot}<span>RAM</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${formatBytes(ramUsed)} (${ramPercent}%)</span></div>`
        }
        else if (item.seriesName === 'Swap') {
          html += `<div style="display:flex;align-items:center">${colorDot}<span>Swap</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${formatBytes(swapUsed)} (${swapPercent}%)</span></div>`
        }
        else if (item.seriesName === t('charts.totalRam')) {
          html += `<div style="display:flex;align-items:center">${colorDot}<span>${t('charts.totalRam')}</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${formatBytes(ramTotal)}</span></div>`
        }
        else if (item.seriesName === t('charts.totalSwap')) {
          html += `<div style="display:flex;align-items:center">${colorDot}<span>${t('charts.totalSwap')}</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${formatBytes(swapTotal)}</span></div>`
        }
      }
      html += '</div>'
      return html
    },
  },
  legend: {
    ...baseLegendConfig.value,
    data: ['RAM', t('charts.totalRam'), 'Swap', t('charts.totalSwap')],
  },
  grid: METRIC_CHART_GRID,
  xAxis: baseXAxisConfig.value,
  yAxis: {
    ...baseYAxisConfig.value,
    name: t('common.memory'),
    nameTextStyle: { color: chartThemeColors.value.textSecondary, padding: [0, 40, 0, 0] },
    axisLabel: {
      ...baseYAxisConfig.value.axisLabel,
      formatter: (val: number) => formatBytes(val),
    },
  },
  series: [
    {
      name: 'RAM',
      type: 'line',
      data: chartData.value.map(r => r.ram),

      showSymbol: false,
      lineStyle: { width: 1.5, color: chartColors.primary, cap: 'round' as const },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: chartColors.primaryAreaStrong },
            { offset: 1, color: chartColors.primaryAreaFaint },
          ],
        },
      },
    },
    {
      name: t('charts.totalRam'),
      type: 'line',
      data: chartData.value.map(r => r.ram_total ?? nodeInfo.value?.mem_total ?? null),
      showSymbol: false,
      lineStyle: { width: 1.2, type: 'dashed' as const, color: chartColors.quinary, cap: 'round' as const },
    },
    {
      name: 'Swap',
      type: 'line',
      data: chartData.value.map(r => r.swap),

      showSymbol: false,
      lineStyle: { width: 1.5, color: chartColors.secondary, cap: 'round' as const },
    },
    {
      name: t('charts.totalSwap'),
      type: 'line',
      data: chartData.value.map(r => r.swap_total ?? nodeInfo.value?.swap_total ?? null),
      showSymbol: false,
      lineStyle: { width: 1.2, type: 'dashed' as const, color: chartColors.quaternary, cap: 'round' as const },
    },
  ],
}))

// 磁盘图表
const diskChartOption = computed(() => ({
  animation: false,
  color: [chartColors.tertiary, chartColors.quinary],
  tooltip: {
    ...baseTooltipConfig.value,
    formatter: (params: unknown) => {
      const p = params as Array<{ dataIndex: number, seriesName: string, value: number, color: string }>
      if (!p.length)
        return ''
      const firstParam = p[0]
      if (!firstParam)
        return ''
      const record = chartData.value[firstParam.dataIndex]
      if (!record)
        return ''

      const diskUsed = record.disk ?? 0
      const diskTotal = record.disk_total ?? nodeInfo.value?.disk_total ?? 0
      const diskPercent = diskTotal > 0 ? ((diskUsed / diskTotal) * 100).toFixed(1) : '0'

      const timeStr = formatTimeForTooltip(record.time, effectiveHistoryHours.value)
      let html = `<div style="font-weight:600;margin-bottom:6px;color:${chartThemeColors.value.textSecondary}">${timeStr}</div>`
      html += '<div style="display:flex;flex-direction:column;gap:4px">'
      for (const item of p) {
        const colorDot = `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${item.color};margin-right:8px;flex-shrink:0"></span>`
        const text = item.seriesName === t('charts.diskCapacity') ? formatBytes(diskTotal) : `${formatBytes(diskUsed)} (${diskPercent}%)`
        html += `<div style="display:flex;align-items:center">${colorDot}<span>${escapePingTooltip(item.seriesName)}</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${text}</span></div>`
      }
      html += '</div>'
      return html
    },
  },
  legend: {
    ...baseLegendConfig.value,
    data: [t('charts.diskUsed'), t('charts.diskCapacity')],
  },
  grid: METRIC_CHART_GRID,
  xAxis: baseXAxisConfig.value,
  yAxis: {
    ...baseYAxisConfig.value,
    name: t('common.storage'),
    nameTextStyle: { color: chartThemeColors.value.textSecondary, padding: [0, 40, 0, 0] },
    axisLabel: {
      ...baseYAxisConfig.value.axisLabel,
      formatter: (val: number) => formatBytes(val),
    },
  },
  series: [
    {
      name: t('charts.diskUsed'),
      type: 'line',
      data: chartData.value.map(r => r.disk),

      showSymbol: false,
      lineStyle: { width: 1.5, color: chartColors.tertiary, cap: 'round' as const },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: chartColors.tertiaryAreaStrong },
            { offset: 1, color: chartColors.tertiaryAreaFaint },
          ],
        },
      },
    },
    {
      name: t('charts.diskCapacity'),
      type: 'line',
      data: chartData.value.map(r => r.disk_total ?? nodeInfo.value?.disk_total ?? null),
      showSymbol: false,
      lineStyle: { width: 1.2, type: 'dashed' as const, color: chartColors.quinary, cap: 'round' as const },
    },
  ],
}))

// 网络图表
const networkChartOption = computed(() => ({
  animation: false,
  color: [chartColors.quinary, chartColors.quaternary],
  tooltip: {
    ...baseTooltipConfig.value,
    formatter: (params: unknown) => {
      const p = params as Array<{ dataIndex: number, seriesName: string, value: number, color: string }>
      if (!p.length)
        return ''
      const firstParam = p[0]
      if (!firstParam)
        return ''
      const record = chartData.value[firstParam.dataIndex]
      if (!record)
        return ''

      const timeStr = formatTimeForTooltip(record.time, effectiveHistoryHours.value)
      let html = `<div style="font-weight:600;margin-bottom:6px;color:${chartThemeColors.value.textSecondary}">${timeStr}</div>`
      html += '<div style="display:flex;flex-direction:column;gap:4px">'

      for (const item of p) {
        const colorDot = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${item.color};margin-right:8px;flex-shrink:0"></span>`
        const label = item.seriesName === t('charts.download') ? `↓ ${t('charts.download')}` : `↑ ${t('charts.upload')}`
        html += `<div style="display:flex;align-items:center">${colorDot}<span>${label}</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${formatBytes(item.value)}/s</span></div>`
      }
      html += '</div>'
      return html
    },
  },
  legend: {
    ...baseLegendConfig.value,
    data: [t('charts.download'), t('charts.upload')],
  },
  grid: METRIC_CHART_GRID,
  xAxis: baseXAxisConfig.value,
  yAxis: {
    ...baseYAxisConfig.value,
    name: t('charts.speed'),
    nameTextStyle: { color: chartThemeColors.value.textSecondary, padding: [0, 40, 0, 0] },
    axisLabel: {
      ...baseYAxisConfig.value.axisLabel,
      formatter: (val: number) => `${formatBytes(val)}/s`,
    },
  },
  series: [
    {
      name: t('charts.download'),
      type: 'line',
      data: chartData.value.map(r => r.net_in ?? 0),

      showSymbol: false,
      lineStyle: { width: 1.5, color: chartColors.quinary, cap: 'round' as const },
    },
    {
      name: t('charts.upload'),
      type: 'line',
      data: chartData.value.map(r => r.net_out ?? 0),

      showSymbol: false,
      lineStyle: { width: 1.5, color: chartColors.quaternary, cap: 'round' as const },
    },
  ],
}))

const gpuDeviceUsageEChartSeries = computed(() => gpuDeviceEntries().map((device, index) => ({
  name: device.name,
  type: 'line',
  data: chartData.value.map(record => record.gpu_detailed?.[device.index]?.usage ?? null),
  showSymbol: false,
  lineStyle: {
    width: 1.2,
    type: 'dashed' as const,
    color: metricSeriesColors[index % metricSeriesColors.length]!,
    cap: 'round' as const,
  },
})).filter(series => series.data.some(value => value !== null)))

// GPU 图表
const gpuChartOption = computed(() => ({
  animation: false,
  color: [chartColors.senary, chartColors.quaternary],
  tooltip: {
    ...baseTooltipConfig.value,
    formatter: (params: unknown) => {
      const p = params as Array<{ dataIndex: number, seriesName: string, value: number, color: string }>
      if (!p.length)
        return ''
      const firstParam = p[0]
      if (!firstParam)
        return ''
      const record = chartData.value[firstParam.dataIndex]
      if (!record)
        return ''

      const timeStr = formatTimeForTooltip(record.time, effectiveHistoryHours.value)
      let html = `<div style="font-weight:600;margin-bottom:6px;color:${chartThemeColors.value.textSecondary}">${timeStr}</div>`
      html += '<div style="display:flex;flex-direction:column;gap:4px">'

      for (const item of p) {
        const colorDot = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${item.color};margin-right:8px;flex-shrink:0"></span>`
        html += `<div style="display:flex;align-items:center">${colorDot}<span>${escapePingTooltip(item.seriesName)}</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${item.value?.toFixed(1) ?? '-'}%</span></div>`
      }

      if (record.gpu_detailed) {
        html += `<div style="margin-top:4px;padding-top:4px;border-top:1px solid ${chartThemeColors.value.splitLineColor}">`
        for (const detail of Object.values(record.gpu_detailed)) {
          const name = detail.device_name || (detail.device_index === undefined ? 'GPU' : `GPU ${detail.device_index}`)
          const usage = detail.usage == null ? '-' : `${detail.usage.toFixed(1)}%`
          const memory = detail.memory == null ? '-' : `${detail.memory.toFixed(1)}%`
          const temp = detail.temperature == null ? '' : ` · ${Math.round(detail.temperature)}℃`
          html += `<div style="display:flex;align-items:center;gap:8px;color:${chartThemeColors.value.textSecondary}"><span>${escapePingTooltip(name)}</span><span style="margin-left:auto">${usage} / ${memory}${temp}</span></div>`
        }
        html += '</div>'
      }

      html += '</div>'
      return html
    },
  },
  legend: {
    ...baseLegendConfig.value,
    data: [t('common.gpuUsage'), t('charts.vramUsage'), ...gpuDeviceUsageEChartSeries.value.map(series => series.name)],
  },
  grid: METRIC_CHART_GRID,
  xAxis: baseXAxisConfig.value,
  yAxis: {
    ...baseYAxisConfig.value,
    name: 'GPU %',
    nameTextStyle: { color: chartThemeColors.value.textSecondary, padding: [0, 40, 0, 0] },
    min: 0,
    max: 100,
    axisLabel: { ...baseYAxisConfig.value.axisLabel, formatter: '{value}%' },
  },
  series: [
    {
      name: t('common.gpuUsage'),
      type: 'line',
      data: chartData.value.map(r => r.gpu_usage ?? r.gpu),
      showSymbol: false,
      lineStyle: { width: 1.5, color: chartColors.senary, cap: 'round' as const },
    },
    {
      name: t('charts.vramUsage'),
      type: 'line',
      data: chartData.value.map(r => r.gpu_memory),
      showSymbol: false,
      lineStyle: { width: 1.5, color: chartColors.quaternary, cap: 'round' as const },
    },
    ...gpuDeviceUsageEChartSeries.value,
  ],
}))

const chartDashboardCards = computed(() => appStore.chartDashboardTemplate.cards)

function isChartCardEnabled(key: ChartDashboardCardKey): boolean {
  if (!chartDashboardCards.value.includes(key))
    return false

  switch (key) {
    case 'gpu':
      return appStore.gpuChartEnabled && hasGpuData.value
    case 'gpuMemory':
      return appStore.gpuChartEnabled && hasGpuMemoryData.value
    case 'traffic':
      return hasTrafficData.value
    case 'temperature':
      return hasTemperatureData.value
    case 'ping':
      return hasPingData.value
    case 'pingLoss':
      return hasPingLossData.value
    default:
      return true
  }
}

function getChartCardOrder(key: ChartDashboardCardKey): number {
  const index = chartDashboardCards.value.indexOf(key)
  return index < 0 ? 99 : index
}

function getChartCardStyle(key: ChartDashboardCardKey): Record<string, string> {
  return { order: String(getChartCardOrder(key)) }
}

// 连接数图表
const connectionsChartOption = computed(() => ({
  animation: false,
  color: [chartColors.primary, chartColors.tertiary],
  tooltip: {
    ...baseTooltipConfig.value,
    formatter: (params: unknown) => {
      const p = params as Array<{ dataIndex: number, seriesName: string, value: number, color: string }>
      if (!p.length)
        return ''
      const firstParam = p[0]
      if (!firstParam)
        return ''
      const record = chartData.value[firstParam.dataIndex]
      if (!record)
        return ''

      const timeStr = formatTimeForTooltip(record.time, effectiveHistoryHours.value)
      let html = `<div style="font-weight:600;margin-bottom:6px;color:${chartThemeColors.value.textSecondary}">${timeStr}</div>`
      html += '<div style="display:flex;flex-direction:column;gap:4px">'

      for (const item of p) {
        const colorDot = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${item.color};margin-right:8px;flex-shrink:0"></span>`
        const displayValue = item.value != null ? Math.round(item.value) : '-'
        html += `<div style="display:flex;align-items:center">${colorDot}<span>${escapePingTooltip(item.seriesName)}</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${displayValue}</span></div>`
      }
      html += '</div>'
      return html
    },
  },
  legend: {
    ...baseLegendConfig.value,
    data: ['TCP', 'UDP'],
  },
  grid: METRIC_CHART_GRID,
  xAxis: baseXAxisConfig.value,
  yAxis: {
    ...baseYAxisConfig.value,
    name: t('common.connections'),
    nameTextStyle: { color: chartThemeColors.value.textSecondary, padding: [0, 40, 0, 0] },
    min: 0,
    axisLabel: {
      ...baseYAxisConfig.value.axisLabel,
      formatter: (val: number) => Math.round(val).toString(),
    },
  },
  series: [
    {
      name: 'TCP',
      type: 'line',
      data: chartData.value.map(r => r.connections ?? 0),

      showSymbol: false,
      lineStyle: { width: 1.5, color: chartColors.primary, cap: 'round' as const },
    },
    {
      name: 'UDP',
      type: 'line',
      data: chartData.value.map(r => r.connections_udp ?? 0),

      showSymbol: false,
      lineStyle: { width: 1.5, color: chartColors.tertiary, cap: 'round' as const },
    },
  ],
}))

// 进程数图表
const processChartOption = computed(() => ({
  animation: false,
  color: [chartColors.quaternary],
  tooltip: {
    ...baseTooltipConfig.value,
    formatter: (params: unknown) => {
      const p = params as Array<{ dataIndex: number, value: number, color: string }>
      if (!p.length)
        return ''
      const firstParam = p[0]
      if (!firstParam)
        return ''
      const record = chartData.value[firstParam.dataIndex]
      if (!record)
        return ''

      const timeStr = formatTimeForTooltip(record.time, effectiveHistoryHours.value)
      const colorDot = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${firstParam.color};margin-right:8px;flex-shrink:0"></span>`
      const displayValue = firstParam.value != null ? Math.round(firstParam.value) : '-'

      let html = `<div style="font-weight:600;margin-bottom:6px;color:${chartThemeColors.value.textSecondary}">${timeStr}</div>`
      html += '<div style="display:flex;flex-direction:column;gap:4px">'
      html += `<div style="display:flex;align-items:center">${colorDot}<span>${t('common.processes')}</span><span style="margin-left:auto;font-weight:600;margin-left:16px">${displayValue}</span></div>`
      html += '</div>'
      return html
    },
  },
  legend: { ...baseLegendConfig.value, data: [t('common.processes')] },
  grid: METRIC_CHART_GRID,
  xAxis: baseXAxisConfig.value,
  yAxis: {
    ...baseYAxisConfig.value,
    name: t('charts.processes'),
    nameTextStyle: { color: chartThemeColors.value.textSecondary, padding: [0, 40, 0, 0] },
    min: 0,
    axisLabel: {
      ...baseYAxisConfig.value.axisLabel,
      formatter: (val: number) => Math.round(val).toString(),
    },
  },
  series: [
    {
      name: t('common.processes'),
      type: 'line',
      data: chartData.value.map(r => r.process ?? 0),

      showSymbol: false,
      lineStyle: { width: 1.5, color: chartColors.quaternary, cap: 'round' as const },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(167, 139, 250, 0.25)' },
            { offset: 1, color: 'rgba(167, 139, 250, 0.02)' },
          ],
        },
      },
    },
  ],
}))

// ==================== 实时更新 ====================

const documentVisibility = useDocumentVisibility()

// 使用 VueUse 的 useIntervalFn 自动管理定时器
const { pause: pauseRealtimeUpdate, resume: resumeRealtimeUpdate } = useIntervalFn(
  () => fetchData(),
  dataUpdateInterval,
  { immediate: false },
)

// 根据是否为实时模式及标签页可见性控制定时器，避免切到后台后继续轮询重绘
watch([isRealtime, documentVisibility], ([realtime, visibility], previous) => {
  if (realtime && visibility === 'visible') {
    if (previous && previous[1] === 'hidden')
      void fetchData()
    resumeRealtimeUpdate()
  }
  else {
    pauseRealtimeUpdate()
  }
}, { immediate: true })

// 生命周期 ====================

watch(selectedView, () => {
  isInitialLoad.value = true // 切换视图时重置首次加载状态
  if (!isCustomRange.value || customRange.value)
    fetchData()
})

watch(() => props.uuid, () => {
  remoteData.value = []
  metricData.value = null
  rawMetricSeries.value = []
  lastRealtimeMetricFetchAt = 0
  isInitialLoad.value = true // 切换节点时重置首次加载状态
  fetchData()
})

watch(chartDashboardCards, () => {
  if (isRealtime.value) {
    lastRealtimeMetricFetchAt = 0
    void refreshRealtimeMetricSeries(true)
  }
})

onMounted(() => {
  void loadMetricCatalog()
  fetchData()
})
</script>

<template>
  <div data-load-chart-dashboard class="flex flex-col gap-4">
    <!-- 时间选择器 -->
    <div class="flex flex-col items-center gap-2">
      <Tabs v-model="selectedView" class="w-full items-center">
        <TabsList class="h-8 bg-background/50 backdrop-blur-xl pointer-events-auto rounded-md" data-load-chart-range>
          <TabsTrigger
            v-for="view in availableViews" :key="view.value" :value="view.value"
            class="h-6.5 text-xs border-none data-[state=active]:text-green-600 shadow-none rounded-sm"
          >
            {{ view.label }}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div v-if="isCustomRange" class="flex w-full flex-col items-center gap-2 sm:flex-row sm:justify-center">
        <div class="grid w-full gap-2 sm:w-auto sm:grid-cols-[minmax(0,13rem)_minmax(0,13rem)_auto]">
          <Input
            v-model="customStartInput"
            type="datetime-local"
            :aria-label="t('charts.loadStart')"
            class="h-8 bg-background/50 text-xs"
          />
          <Input
            v-model="customEndInput"
            type="datetime-local"
            :aria-label="t('charts.loadEnd')"
            class="h-8 bg-background/50 text-xs"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            :disabled="!customRange"
            class="h-8 text-xs"
            @click="fetchData"
          >
            {{ t('charts.apply') }}
          </Button>
        </div>
        <div v-if="customRangeError" class="text-[11px] text-orange-500">
          {{ t(customRangeError) }}
        </div>
      </div>
    </div>

    <!-- 内容区域 -->
    <Spinner :show="loading">
      <div v-if="errorMessage" class="text-red-500 py-8 text-center">
        {{ errorMessage }}
      </div>
      <div v-else-if="chartData.length === 0 && !loading" class="py-8">
        <Empty :description="t('charts.emptyLoad')" />
      </div>

      <!-- 图表网格 -->
      <div v-else class="gap-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
        <!-- CPU 卡片 -->
        <CardX v-if="isChartCardEnabled('cpu')" size="small" class="bg-background/50 border-none hover:bg-background transition-all rounded-md" data-load-chart-card="cpu" :style="getChartCardStyle('cpu')">
          <template #header>
            <MetricChartHeader :title="t('charts.cpuLoad')" icon="tabler:cpu" tone="rose">
              <div v-if="latestStatus?.cpu != null" class="text-xs flex gap-0.5 items-baseline">
                <span data-latest-cpu>{{ latestStatus.cpu.toFixed(1) }}</span>
                <span>%</span>
              </div>
              <span v-else>-</span>
            </MetricChartHeader>
          </template>
          <div class="h-48">
            <VChart :option="cpuChartOption" autoresize />
          </div>
        </CardX>

        <!-- 内存卡片 -->
        <CardX v-if="isChartCardEnabled('memory')" size="small" class="bg-background/50 border-none hover:bg-background transition-all rounded-md" :style="getChartCardStyle('memory')">
          <template #header>
            <MetricChartHeader :title="t('charts.memorySwap')" icon="tabler:database" tone="violet">
              <div class="text-xs flex gap-1 items-baseline">
                <template v-if="latestStatus?.ram != null">
                  <span>{{ formatBytesSplit(latestStatus.ram).value }}</span>
                  <span>{{ formatBytesSplit(latestStatus.ram).unit }}</span>
                </template>
                <span v-else>-</span>
                <span>·</span>
                <template v-if="nodeInfo?.mem_total">
                  <span>{{
                    formatBytesSplit(nodeInfo.mem_total).value }}</span>
                  <span>{{ formatBytesSplit(nodeInfo.mem_total).unit }}</span>
                </template>
                <span v-else>-</span>
              </div>
            </MetricChartHeader>
          </template>
          <div class="h-48">
            <VChart :option="memoryChartOption" autoresize />
          </div>
        </CardX>

        <!-- 磁盘卡片 -->
        <CardX v-if="isChartCardEnabled('disk')" size="small" class="bg-background/50 border-none hover:bg-background transition-all rounded-md" :style="getChartCardStyle('disk')">
          <template #header>
            <MetricChartHeader :title="t('common.storage')" icon="tabler:device-floppy" tone="emerald" :subtitle="diskPredictionSummary">
              <div class="text-xs flex gap-1 items-baseline shrink-0">
                <template v-if="latestStatus?.disk != null">
                  <span>{{ formatBytesSplit(latestStatus.disk).value }}</span>
                  <span>{{ formatBytesSplit(latestStatus.disk).unit }}</span>
                </template>
                <span v-else>-</span>
                <span>·</span>
                <template v-if="nodeInfo?.disk_total">
                  <span>{{ formatBytesSplit(nodeInfo.disk_total).value }}</span>
                  <span>{{ formatBytesSplit(nodeInfo.disk_total).unit }}</span>
                </template>
                <span v-else>-</span>
              </div>
            </MetricChartHeader>
          </template>
          <div class="h-48">
            <VChart :option="diskChartOption" autoresize />
          </div>
        </CardX>

        <!-- 网络卡片 -->
        <CardX v-if="isChartCardEnabled('network')" size="small" class="bg-background/50 border-none hover:bg-background transition-all rounded-md" :style="getChartCardStyle('network')">
          <template #header>
            <MetricChartHeader :title="isRealtime ? t('common.networkSpeed') : t('charts.peakSpeed')" icon="tabler:network" tone="sky">
              <div class="text-xs flex gap-2 items-baseline">
                <span class="flex flex-row items-center justify-center gap-0.5">
                  <Icon icon="tabler:chevron-up" width="12" height="12" />
                  <template v-if="latestStatus?.net_out != null">
                    {{ formatBytesSplit(latestStatus.net_out).value }}
                    {{ formatBytesSplit(latestStatus.net_out).unit }}/s
                  </template>
                  <template v-else>-</template>
                </span>
                <span class="flex flex-row items-center justify-center gap-0.5">
                  <Icon icon="tabler:chevron-down" width="12" height="12" />
                  <template v-if="latestStatus?.net_in != null">
                    {{ formatBytesSplit(latestStatus.net_in).value }}
                    {{ formatBytesSplit(latestStatus.net_in).unit }}/s
                  </template>
                  <template v-else>-</template>
                </span>
              </div>
            </MetricChartHeader>
          </template>
          <div class="h-48">
            <VChart :option="networkChartOption" autoresize />
          </div>
        </CardX>

        <MetricSeriesChartCard
          v-if="isChartCardEnabled('traffic')"
          :title="t('charts.traffic')"
          icon="tabler:arrows-transfer-up-down"
          tone="sky"
          :series="trafficChartSeries"
          :order="getChartCardOrder('traffic')"
        />

        <!-- GPU 卡片 -->
        <CardX v-if="isChartCardEnabled('gpu')" size="small" class="bg-background/50 border-none hover:bg-background transition-all rounded-md" :style="getChartCardStyle('gpu')">
          <template #header>
            <MetricChartHeader :title="t('charts.gpuUsage')" icon="tabler:device-desktop-analytics" tone="cyan" :subtitle="getGpuDeviceNames(latestStatus)">
              <div class="text-xs flex gap-1 items-baseline shrink-0">
                <template v-if="latestStatus?.gpu_usage != null || latestStatus?.gpu != null">
                  <span>{{ (latestStatus.gpu_usage ?? latestStatus.gpu ?? 0).toFixed(1) }}</span>
                  <span>%</span>
                </template>
                <span v-else>-</span>
              </div>
            </MetricChartHeader>
          </template>
          <div class="h-48">
            <VChart :option="gpuChartOption" autoresize />
          </div>
        </CardX>

        <MetricSeriesChartCard
          v-if="isChartCardEnabled('gpuMemory')"
          :title="t('charts.gpuMemory')"
          icon="tabler:stack-2"
          tone="violet"
          :series="gpuMemoryChartSeries"
          :order="getChartCardOrder('gpuMemory')"
        />

        <MetricSeriesChartCard
          v-if="isChartCardEnabled('temperature')"
          :title="t('charts.temperature')"
          icon="tabler:temperature"
          tone="orange"
          :series="temperatureChartSeries"
          :order="getChartCardOrder('temperature')"
        />

        <!-- 连接数卡片 -->
        <CardX v-if="isChartCardEnabled('connections')" size="small" class="bg-background/50 border-none hover:bg-background transition-all rounded-md" :style="getChartCardStyle('connections')">
          <template #header>
            <MetricChartHeader :title="t('charts.connections')" icon="tabler:binary-tree" tone="amber">
              <div class="text-xs flex gap-1 items-baseline">
                <span>TCP: {{ latestStatus?.connections != null ? Math.round(latestStatus.connections) : '-' }}</span>
                <span>·</span>
                <span>UDP: {{ latestStatus?.connections_udp != null ? Math.round(latestStatus.connections_udp) : '-' }}</span>
              </div>
            </MetricChartHeader>
          </template>
          <div class="h-48">
            <VChart :option="connectionsChartOption" autoresize />
          </div>
        </CardX>

        <!-- 进程卡片 -->
        <CardX v-if="isChartCardEnabled('process')" size="small" class="bg-background/50 border-none hover:bg-background transition-all rounded-md" :style="getChartCardStyle('process')">
          <template #header>
            <MetricChartHeader :title="t('charts.processes')" icon="tabler:activity" tone="slate">
              <span class="text-xs">
                {{ latestStatus?.process != null ? Math.round(latestStatus.process) : '-' }}
              </span>
            </MetricChartHeader>
          </template>
          <div class="h-48">
            <VChart :option="processChartOption" autoresize />
          </div>
        </CardX>

        <MetricSeriesChartCard
          v-if="isChartCardEnabled('ping')"
          :title="t('charts.latency')"
          icon="tabler:radar"
          tone="cyan"
          :series="pingChartSeries"
          :order="getChartCardOrder('ping')"
        />

        <MetricSeriesChartCard
          v-if="isChartCardEnabled('pingLoss')"
          :title="t('charts.loss')"
          icon="tabler:cloud-exclamation"
          tone="rose"
          :series="pingLossChartSeries"
          :order="getChartCardOrder('pingLoss')"
          percent-scale
        />
      </div>
    </Spinner>
  </div>
</template>
