<script setup lang="ts">
import type { MessageKey } from '@/i18n'
import type { SnapshotCsvColumn } from '@/services/snapshot.service'
import type { AuditLogEntry } from '@/utils/rpc'
import type { ParsedVisitorAuditMessage, VisitorEventMeta } from '@/utils/visitorAudit'
import { Icon } from '@iconify/vue'
import { computed, onMounted, ref, watch } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardX } from '@/components/ui/card-x'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useVisitorAudit } from '@/composables/useVisitorAudit'
import { t } from '@/i18n'
import { loadAuditLogs, updateVisitorAuditEnabled } from '@/services/audit.service'
import { buildSnapshotCsvAsync, downloadText } from '@/services/snapshot.service'
import { useAppStore } from '@/stores/app'
import { formatDateTime } from '@/utils/helper'
import { formatVisitorDetail, getVisitorEventMeta, parseVisitorAuditMessage, summarizeUserAgent } from '@/utils/visitorAudit'

type AuditView = 'all' | 'visitor'

interface AuditLogRow {
  log: AuditLogEntry
  visitor: ParsedVisitorAuditMessage | null
  eventMeta: VisitorEventMeta | null
  userAgentSummary: string
  detailText: string
  sessionId: string
  fingerprintId: string
  webRtcFingerprintId: string
}

const appStore = useAppStore()
const { record: recordVisitorEvent } = useVisitorAudit()
const logs = ref<AuditLogEntry[]>([])
const total = ref(0)
const page = ref(1)
const limit = ref(50)
const logView = ref<AuditView>('all')
const loading = ref(false)
const exporting = ref<'json' | 'csv' | null>(null)
const updatingVisitorAudit = ref(false)
const error = ref<MessageKey | null>(null)
let requestId = 0

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
const pageStart = computed(() => total.value === 0 ? 0 : (page.value - 1) * limit.value + 1)
const pageEnd = computed(() => Math.min(total.value, page.value * limit.value))
const visitorAuditStatus = computed(() => {
  if (!appStore.visitorAuditSupported)
    return { icon: 'tabler:clock-pause', tone: 'text-warning', text: t('tools.auditUnavailable') }
  if (!appStore.visitorAuditEnabled)
    return { icon: 'tabler:shield-off', tone: 'text-warning', text: t('tools.auditPaused') }
  return { icon: 'tabler:shield-check', tone: 'text-success', text: t('tools.auditEnabled') }
})

function buildAuditLogRow(log: AuditLogEntry, localize = true): AuditLogRow {
  const visitor = parseVisitorAuditMessage(log)
  const detail = visitor?.detail ?? {}
  const webRtc = detail.webrtc && typeof detail.webrtc === 'object' && !Array.isArray(detail.webrtc)
    ? detail.webrtc as Record<string, unknown>
    : {}
  return {
    log,
    visitor,
    eventMeta: visitor && localize ? getVisitorEventMeta(visitor.event) : null,
    userAgentSummary: visitor ? summarizeUserAgent(visitor.userAgent, localize) : '',
    detailText: visitor ? formatVisitorDetail(detail) : '',
    sessionId: typeof detail.session_id === 'string' ? detail.session_id : '',
    fingerprintId: typeof detail.fingerprint_id === 'string' ? detail.fingerprint_id : '',
    webRtcFingerprintId: typeof webRtc.fingerprint_id === 'string' ? webRtc.fingerprint_id : '',
  }
}

const rows = computed<AuditLogRow[]>(() => logs.value.map(log => buildAuditLogRow(log)))

const auditCsvColumns = computed<Array<SnapshotCsvColumn<AuditLogRow>>>(() => [
  { label: t('exports.logId'), value: row => row.log.id },
  { label: t('exports.time'), value: row => row.log.time },
  { label: t('exports.sourceIp'), value: row => row.log.ip || '-' },
  { label: t('exports.userId'), value: row => row.log.uuid || '-' },
  { label: t('exports.sessionId'), value: row => row.sessionId || '-' },
  { label: t('exports.logType'), value: row => row.log.msg_type || '-' },
  { label: t('exports.visitorEvent'), value: row => row.visitor?.event || '-' },
  { label: t('exports.path'), value: row => row.visitor?.path || '-' },
  { label: t('exports.route'), value: row => row.visitor?.route || '-' },
  { label: t('exports.target'), value: row => row.visitor?.target || '-' },
  { label: t('exports.userAgent'), value: row => row.visitor?.userAgent || '-' },
  { label: t('exports.client'), value: row => row.userAgentSummary || '-' },
  { label: t('exports.siteFingerprint'), value: row => row.fingerprintId || '-' },
  { label: t('exports.rtcFingerprint'), value: row => row.webRtcFingerprintId || '-' },
  { label: t('exports.visitorDetails'), value: row => row.visitor ? JSON.stringify(row.visitor.detail) : '-' },
  { label: t('exports.rawLog'), value: row => row.log.message || '-' },
])

function formatLogTime(time: string): string {
  return formatDateTime(time)
}

function normalizeLogLevel(type: string): string {
  return type?.trim() || '-'
}

function logLevelClass(type: string): string {
  const normalized = type.toLowerCase()
  if (normalized === 'visitor')
    return 'border-info/40 text-info'
  if (normalized.includes('error') || normalized.includes('fail') || normalized.includes('delete'))
    return 'border-destructive/40 text-destructive'
  if (normalized.includes('warn') || normalized.includes('update') || normalized.includes('edit'))
    return 'border-warning/40 text-warning'
  return 'border-success/40 text-success'
}

function shortId(value: string): string {
  if (!value)
    return '-'
  return value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      window.requestIdleCallback(() => resolve(), { timeout: 80 })
      return
    }
    setTimeout(resolve, 0)
  })
}

async function verifyAuditExportPermission(view: AuditView): Promise<boolean> {
  const granted = await appStore.requireLoginPermission('auditLog', { force: true })
  if (!granted) {
    window.$message?.warning(t('tools.auditExportExpired'))
    return false
  }
  if (view === 'visitor' && !appStore.visitorAuditSupported) {
    window.$message?.warning(t('tools.visitorUnsupported'))
    return false
  }
  return true
}

async function loadAllFilteredLogs(view: AuditView): Promise<AuditLogEntry[]> {
  const exportLimit = 200
  const collected: AuditLogEntry[] = []
  const seenIds = new Set<number>()
  let exportPage = 1

  while (true) {
    const result = await loadAuditLogs({
      page: exportPage,
      limit: exportLimit,
      msgType: view === 'visitor' ? 'visitor' : undefined,
    })
    const pageLogs = result.logs ?? []
    let added = 0
    for (const log of pageLogs) {
      if (seenIds.has(log.id))
        continue
      seenIds.add(log.id)
      collected.push(log)
      added++
    }

    const resultTotal = Number.isFinite(result.total) ? result.total : 0
    if (!pageLogs.length || !added || (resultTotal > 0 && collected.length >= resultTotal) || pageLogs.length < exportLimit)
      break

    exportPage++
    await yieldToBrowser()
  }

  return collected
}

function buildAuditJsonRecord(row: AuditLogRow): Record<string, unknown> {
  return {
    id: row.log.id,
    time: row.log.time,
    ip: row.log.ip || null,
    user_uuid: row.log.uuid || null,
    session_id: row.sessionId || null,
    msg_type: row.log.msg_type,
    visitor: row.visitor
      ? {
          event: row.visitor.event,
          path: row.visitor.path || null,
          route: row.visitor.route || null,
          target: row.visitor.target || null,
          user_agent: row.visitor.userAgent || null,
          user_agent_summary: row.userAgentSummary,
          fingerprint_id: row.fingerprintId || null,
          webrtc_fingerprint_id: row.webRtcFingerprintId || null,
          detail: row.visitor.detail,
        }
      : null,
    message: row.log.message,
  }
}

async function exportAudit(format: 'json' | 'csv'): Promise<void> {
  if (exporting.value)
    return

  const exportView = logView.value
  if (!await verifyAuditExportPermission(exportView) || exporting.value)
    return

  exporting.value = format
  try {
    const exportLogs = await loadAllFilteredLogs(exportView)
    const exportRows = exportLogs.map(log => buildAuditLogRow(log, false))
    const timestamp = Date.now()
    const filterName = exportView === 'visitor' ? 'visitor' : 'all'

    if (format === 'json') {
      const content = JSON.stringify({
        generated_at: new Date().toISOString(),
        filter: filterName,
        total: exportRows.length,
        logs: exportRows.map(buildAuditJsonRecord),
      }, null, 2)
      downloadText(`komari-audit-${filterName}-${timestamp}.json`, content, 'application/json;charset=utf-8')
    }
    else {
      const content = await buildSnapshotCsvAsync(auditCsvColumns.value, exportRows, yieldToBrowser)
      downloadText(`komari-audit-${filterName}-${timestamp}.csv`, content, 'text/csv;charset=utf-8', { bom: true })
    }

    void recordVisitorEvent({
      event: format === 'json' ? 'audit_export_json' : 'audit_export_csv',
      path: '/',
      route: 'home',
      target: exportView,
      detail: { record_count: exportRows.length, filter: filterName },
    })
    window.$message?.success(t('tools.auditExported', { count: exportRows.length }))
  }
  catch {
    window.$message?.error(t('tools.auditExportFailed'))
  }
  finally {
    exporting.value = null
  }
}

async function fetchLogs(): Promise<void> {
  const granted = await appStore.requireLoginPermission('auditLog', { force: false })
  if (!granted) {
    error.value = 'tools.auditExpired'
    logs.value = []
    total.value = 0
    return
  }

  if (logView.value === 'visitor' && !appStore.visitorAuditSupported) {
    logs.value = []
    total.value = 0
    error.value = null
    return
  }

  const currentRequestId = ++requestId
  loading.value = true
  error.value = null

  try {
    const result = await loadAuditLogs({
      page: page.value,
      limit: limit.value,
      msgType: logView.value === 'visitor' ? 'visitor' : undefined,
    })
    if (currentRequestId !== requestId)
      return
    logs.value = result.logs ?? []
    total.value = Number.isFinite(result.total) ? result.total : logs.value.length
    if (page.value > totalPages.value)
      page.value = totalPages.value
  }
  catch {
    if (currentRequestId !== requestId)
      return
    error.value = 'tools.auditFailed'
    logs.value = []
    total.value = 0
  }
  finally {
    if (currentRequestId === requestId)
      loading.value = false
  }
}

async function setVisitorAuditEnabled(enabled: boolean): Promise<void> {
  if (!appStore.visitorAuditSupported || updatingVisitorAudit.value)
    return

  const granted = await appStore.requireLoginPermission('auditLog', { force: true })
  if (!granted) {
    window.$message?.warning(t('tools.auditUpdateExpired'))
    return
  }

  updatingVisitorAudit.value = true
  try {
    await updateVisitorAuditEnabled(enabled)
    if (appStore.publicSettings) {
      appStore.publicSettings = {
        ...appStore.publicSettings,
        visitor_audit_enabled: enabled,
      }
    }
    window.$message?.success(enabled ? t('tools.loggingEnabled') : t('tools.loggingPaused'))
  }
  catch {
    window.$message?.error(t('tools.auditUpdateFailed'))
  }
  finally {
    updatingVisitorAudit.value = false
  }
}

function refreshLogs(): void {
  void recordVisitorEvent({
    event: 'audit_refresh',
    path: '/',
    route: 'home',
    target: logView.value,
  })
  void fetchLogs()
}

function setPage(nextPage: number): void {
  const normalized = Math.min(Math.max(1, nextPage), totalPages.value)
  if (normalized === page.value)
    return
  page.value = normalized
  void recordVisitorEvent({
    event: 'audit_page_change',
    path: '/',
    route: 'home',
    target: logView.value,
    detail: { page: normalized },
  })
}

watch([page, limit], () => {
  void fetchLogs()
})

watch(logView, () => {
  if (page.value !== 1)
    page.value = 1
  else
    void fetchLogs()
})

onMounted(() => {
  void fetchLogs()
})
</script>

<template>
  <div class="space-y-4">
    <CardX class="border-none bg-background/50">
      <template #header>
        <div>
          <div class="font-semibold">
            {{ t('tools.auditTitle') }}
          </div>
          <div class="text-xs text-muted-foreground">
            {{ t('tools.auditHint', { limit }) }}
          </div>
        </div>
      </template>
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs v-model="logView">
            <TabsList class="h-8 rounded-md bg-background/60">
              <TabsTrigger value="all" class="h-6.5 rounded-sm px-3 text-xs">
                {{ t('tools.allLogs') }}
              </TabsTrigger>
              <TabsTrigger value="visitor" class="h-6.5 rounded-sm px-3 text-xs" :disabled="!appStore.visitorAuditSupported">
                {{ t('tools.visitorSecurity') }}
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <div class="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            <div class="text-sm text-muted-foreground">
              <template v-if="total > 0">
                {{ t('tools.pagination', { start: pageStart, end: pageEnd, total }) }}
              </template>
              <template v-else>
                {{ t('tools.noRecords') }}
              </template>
            </div>
            <Button size="sm" variant="outline" class="bg-background/60" :disabled="loading || Boolean(exporting) || total === 0" @click="exportAudit('json')">
              <Icon :icon="exporting === 'json' ? 'tabler:loader-2' : 'tabler:braces'" width="14" height="14" :class="exporting === 'json' && 'animate-spin'" />
              JSON
            </Button>
            <Button size="sm" variant="outline" class="bg-background/60" :disabled="loading || Boolean(exporting) || total === 0" @click="exportAudit('csv')">
              <Icon :icon="exporting === 'csv' ? 'tabler:loader-2' : 'tabler:file-spreadsheet'" width="14" height="14" :class="exporting === 'csv' && 'animate-spin'" />
              CSV
            </Button>
            <Button size="sm" variant="outline" class="bg-background/60" :disabled="loading || Boolean(exporting)" @click="refreshLogs">
              <Icon :icon="loading ? 'tabler:loader-2' : 'tabler:refresh'" width="14" height="14" :class="loading && 'animate-spin'" />
              {{ loading ? t('tools.refreshing') : t('tools.refresh') }}
            </Button>
          </div>
        </div>
        <div class="flex flex-col gap-2 rounded-md bg-background/45 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex items-start gap-2 text-xs text-muted-foreground">
            <Icon :icon="visitorAuditStatus.icon" width="15" height="15" class="mt-0.5 shrink-0" :class="visitorAuditStatus.tone" />
            <span>{{ visitorAuditStatus.text }}</span>
          </div>
          <Button
            v-if="appStore.visitorAuditSupported"
            size="sm"
            :variant="appStore.visitorAuditEnabled ? 'outline' : 'default'"
            class="h-7 shrink-0 self-end sm:self-auto"
            :disabled="updatingVisitorAudit"
            @click="setVisitorAuditEnabled(!appStore.visitorAuditEnabled)"
          >
            <Icon :icon="updatingVisitorAudit ? 'tabler:loader-2' : appStore.visitorAuditEnabled ? 'tabler:shield-pause' : 'tabler:shield-check'" width="14" height="14" :class="updatingVisitorAudit && 'animate-spin'" />
            {{ updatingVisitorAudit ? t('tools.updating') : appStore.visitorAuditEnabled ? t('tools.pause') : t('tools.enable') }}
          </Button>
        </div>
      </div>
    </CardX>

    <CardX class="border-none bg-background/50" content-class="overflow-x-auto">
      <template #header>
        <div class="font-semibold">
          {{ logView === 'visitor' ? t('tools.visitorEvents') : t('tools.logEntries') }}
        </div>
      </template>
      <Spinner :show="loading">
        <div v-if="error" class="py-8 text-center text-sm text-destructive">
          {{ t(error) }}
        </div>
        <table v-else-if="rows.length" class="min-w-[1120px] w-full table-fixed text-left text-sm">
          <thead class="text-xs text-muted-foreground">
            <tr class="border-b border-border/60">
              <th class="w-36 px-2 py-2 font-medium">
                {{ t('tools.time') }}
              </th>
              <th class="w-36 px-2 py-2 font-medium">
                {{ t('tools.sourceIp') }}
              </th>
              <th class="w-44 px-2 py-2 font-medium">
                {{ t('tools.session') }}
              </th>
              <th class="w-40 px-2 py-2 font-medium">
                {{ t('tools.event') }}
              </th>
              <th class="w-56 px-2 py-2 font-medium">
                {{ t('tools.path') }}
              </th>
              <th class="px-2 py-2 font-medium">
                {{ t('tools.client') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.log.id" class="border-b border-border/40 align-top last:border-0">
              <td class="whitespace-nowrap px-2 py-3 text-xs tabular-nums text-muted-foreground">
                {{ formatLogTime(row.log.time) }}
              </td>
              <td class="px-2 py-3 text-xs tabular-nums">
                <span class="break-all">{{ row.log.ip || '-' }}</span>
              </td>
              <td class="px-2 py-3 text-xs">
                <div class="flex items-center gap-1.5">
                  <Icon :icon="row.log.uuid ? 'tabler:user-shield' : 'tabler:user-question'" width="14" height="14" class="shrink-0 text-muted-foreground" />
                  <span>{{ row.log.uuid ? t('tools.signedIn') : row.visitor ? t('tools.anonymous') : '-' }}</span>
                </div>
                <div v-if="row.log.uuid" class="mt-1 truncate font-mono text-[10px] text-muted-foreground" :title="row.log.uuid">
                  {{ shortId(row.log.uuid) }}
                </div>
                <div v-if="row.sessionId" class="mt-1 truncate font-mono text-[10px] text-muted-foreground" :title="row.sessionId">
                  session {{ shortId(row.sessionId) }}
                </div>
              </td>
              <td class="px-2 py-3">
                <Badge v-if="row.visitor && row.eventMeta" variant="outline" class="max-w-full gap-1 rounded-md border-info/40 text-[11px] text-info">
                  <Icon :icon="row.eventMeta.icon" width="13" height="13" class="shrink-0" />
                  <span class="truncate">{{ row.eventMeta.label }}</span>
                </Badge>
                <Badge v-else variant="outline" class="max-w-full rounded-md text-[11px]" :class="logLevelClass(row.log.msg_type)">
                  <span class="truncate">{{ normalizeLogLevel(row.log.msg_type) }}</span>
                </Badge>
                <div v-if="row.visitor" class="mt-1 truncate font-mono text-[10px] text-muted-foreground" :title="row.visitor.event">
                  {{ row.visitor.event }}
                </div>
              </td>
              <td class="px-2 py-3 text-xs">
                <template v-if="row.visitor">
                  <div class="break-all font-mono text-[11px]">
                    {{ row.visitor.path || '-' }}
                  </div>
                  <div v-if="row.visitor.target" class="mt-1 break-all text-muted-foreground">
                    {{ t('tools.target', { target: row.visitor.target }) }}
                  </div>
                  <div v-if="row.visitor.route" class="mt-1 text-[10px] text-muted-foreground">
                    {{ t('tools.route', { route: row.visitor.route }) }}
                  </div>
                </template>
                <span v-else class="whitespace-pre-wrap break-words">{{ row.log.message || '-' }}</span>
              </td>
              <td class="px-2 py-3 text-xs">
                <template v-if="row.visitor">
                  <div class="flex items-center gap-1.5" :title="row.visitor.userAgent">
                    <Icon icon="tabler:device-desktop" width="14" height="14" class="shrink-0 text-muted-foreground" />
                    <span class="truncate">{{ row.userAgentSummary }}</span>
                  </div>
                  <div v-if="row.fingerprintId" class="mt-1 truncate font-mono text-[10px] text-muted-foreground" :title="row.fingerprintId">
                    fp {{ shortId(row.fingerprintId) }}
                  </div>
                  <div v-if="row.webRtcFingerprintId" class="mt-1 truncate font-mono text-[10px] text-muted-foreground" :title="row.webRtcFingerprintId">
                    webrtc {{ shortId(row.webRtcFingerprintId) }}
                  </div>
                  <div class="mt-1 max-h-20 overflow-hidden whitespace-pre-wrap break-all text-[10px] leading-4 text-muted-foreground" :title="row.detailText">
                    {{ row.detailText }}
                  </div>
                </template>
                <span v-else class="text-muted-foreground">{{ t('tools.seePath') }}</span>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-else class="py-10 text-center text-sm text-muted-foreground">
          {{ logView === 'visitor' && !appStore.visitorAuditSupported ? t('tools.waitingCore') : t('tools.emptyLogs') }}
        </div>
      </Spinner>
    </CardX>

    <div class="flex items-center justify-end gap-2">
      <Button size="sm" variant="outline" class="bg-background/50" :disabled="loading || page <= 1" @click="setPage(page - 1)">
        <Icon icon="tabler:chevron-left" width="14" height="14" />
        {{ t('tools.previous') }}
      </Button>
      <span class="text-xs text-muted-foreground tabular-nums">{{ page }} / {{ totalPages }}</span>
      <Button size="sm" variant="outline" class="bg-background/50" :disabled="loading || page >= totalPages" @click="setPage(page + 1)">
        {{ t('tools.next') }}
        <Icon icon="tabler:chevron-right" width="14" height="14" />
      </Button>
    </div>
  </div>
</template>
