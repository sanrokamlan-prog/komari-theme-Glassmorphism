<script setup lang="ts">
import type { MessageKey } from '@/i18n'
import type { NodeData } from '@/stores/nodes'
import type {
  CurrencyCode,
  ExchangeRates,
  ExchangeRateSource,
  MeteredEstimateSettings,
  MeteredTrafficMode,
} from '@/utils/financeHelper'
import { Icon } from '@iconify/vue'
import { computed, ref, watch } from 'vue'
import { AppDialog } from '@/components/ui/app-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { locale, t } from '@/i18n'
import * as financeHelper from '@/utils/financeHelper'
import { formatPriceWithCycle, getDaysUntilExpired, getExpireStatus, isFreeNode, isFreePrice } from '@/utils/tagHelper'

type FinanceTab = 'fixed' | 'metered' | 'rates'
interface UsageSnapshot {
  up: number | null
  down: number | null
  uptime: number | null
  online: boolean
  statusUpdatedAt: string
}

const props = defineProps<{
  open: boolean
  nodes: NodeData[]
  rates: ExchangeRates
  source: ExchangeRateSource | 'loading'
  ratesUpdatedAt: number | null
  currency: CurrencyCode
  excludeFree: boolean
  now: Date
}>()

const emit = defineEmits<{
  'update:open': [open: boolean]
  'update:currency': [currency: CurrencyCode]
  'update:excludeFree': [exclude: boolean]
  'update:rate': [currency: CurrencyCode, value: number]
  'resetRates': []
}>()

const activeTab = ref<FinanceTab>('fixed')
const visibleNodes = computed(() => props.nodes.filter(node => !props.excludeFree || !isFreeNode(node)))
const snapshotTakenAt = ref(Date.now())
const usageSnapshots = ref<Map<string, UsageSnapshot>>(new Map())
const selectedNodeUuid = ref(visibleNodes.value[0]?.uuid ?? '')
const meteredSettings = ref<MeteredEstimateSettings>(financeHelper.getStoredMeteredEstimateSettings(selectedNodeUuid.value))

const displayRate = computed<number | null>(() => {
  if (props.currency === 'CNY')
    return 1
  const rate = props.rates[props.currency]
  return Number.isFinite(rate) && rate > 0 ? rate : null
})
const selectedNode = computed(() => visibleNodes.value.find(node => node.uuid === selectedNodeUuid.value) ?? null)
const selectedSnapshot = computed(() => selectedNode.value ? usageSnapshots.value.get(selectedNode.value.uuid) ?? null : null)
const snapshotUptimeAvailable = computed(() => typeof selectedSnapshot.value?.uptime === 'number')
const usageAvailable = computed(() => Boolean(
  selectedSnapshot.value?.online
  && selectedSnapshot.value.up !== null
  && selectedSnapshot.value.down !== null,
))

const sourceLabels: Record<ExchangeRateSource | 'loading', MessageKey> = {
  'loading': 'detail.loading',
  'network': 'detail.networkRates',
  'cache': 'detail.cachedRates',
  'stale-cache': 'detail.staleRates',
  'default': 'detail.defaultRates',
}

const trafficModeLabels: Record<MeteredTrafficMode, MessageKey> = {
  sum: 'detail.combined',
  max: 'detail.maximum',
  up: 'detail.uploadOnly',
  down: 'detail.downloadOnly',
}

const currencyOptions = financeHelper.SUPPORTED_CURRENCIES.map(item => ({ value: item, label: item }))
const trafficModeOptions = computed(() => Object.entries(trafficModeLabels).map(([value, label]) => ({ value, label: t(label) })))
const visibleNodeOptions = computed(() => visibleNodes.value.map(node => ({ value: node.uuid, label: node.name })))

function toCNY(amount: number, currencyValue: string): number | null {
  const currency = financeHelper.normalizeCurrency(currencyValue)
  if (currency === 'CNY')
    return amount
  const rate = props.rates[currency]
  return Number.isFinite(rate) && rate > 0 ? amount / rate : null
}

function formatDisplayAmount(amountCNY: number): string {
  if (displayRate.value === null)
    return t('detail.rateUnavailable')
  const formatted = financeHelper.formatFinanceAmount(amountCNY * displayRate.value, props.currency)
  return `${formatted.symbol}${formatted.value}`
}

function formatRemainingValue(node: NodeData, amountCNY: number): string {
  return isFreePrice(node.price) ? t('common.unavailable') : formatDisplayAmount(amountCNY)
}

function formatOptionalDisplayAmount(amountCNY: number | null): string {
  return amountCNY === null ? t('detail.unavailableTime') : formatDisplayAmount(amountCNY)
}

function formatPricingAmount(amount: number): string {
  const formatted = financeHelper.formatFinanceAmount(amount, meteredSettings.value.currency)
  return `${formatted.symbol}${formatted.value}`
}

const fixedRows = computed(() => visibleNodes.value.map((node) => {
  const remainingCNY = financeHelper.calculateRemainingValueCNY(node, props.rates, props.now)
  const monthlyCNY = financeHelper.calculateMonthlyCostCNY(node, props.rates)
  const expireStatus = getExpireStatus(node.expired_at)
  const days = getDaysUntilExpired(node.expired_at)
  const expiryLabel = expireStatus === 'unknown'
    ? t('detail.unset')
    : expireStatus === 'expired'
      ? t('common.expired')
      : expireStatus === 'long_term'
        ? t('common.longTerm')
        : days === 0
          ? t('detail.today')
          : t('common.days', { days })

  return { node, remainingCNY, monthlyCNY, expiryLabel }
}))

const selectedEstimate = computed(() => {
  const node = selectedNode.value
  const snapshot = selectedSnapshot.value
  if (!node || !snapshot || !usageAvailable.value)
    return null

  return financeHelper.calculateMeteredEstimate({
    ...node,
    net_total_up: snapshot.up ?? 0,
    net_total_down: snapshot.down ?? 0,
  }, meteredSettings.value)
})

const totalRemainingCNY = computed(() => fixedRows.value.reduce((sum, row) => sum + row.remainingCNY, 0))
const totalMonthlyCNY = computed(() => fixedRows.value.reduce((sum, row) => sum + row.monthlyCNY, 0))
const totalMeteredCNY = computed(() => selectedEstimate.value
  ? toCNY(selectedEstimate.value.totalCost, meteredSettings.value.currency)
  : null)

watch(visibleNodes, (nodes) => {
  if (nodes.some(node => node.uuid === selectedNodeUuid.value))
    return
  selectedNodeUuid.value = nodes[0]?.uuid ?? ''
  meteredSettings.value = financeHelper.getStoredMeteredEstimateSettings(selectedNodeUuid.value)
})

watch(() => props.open, (open) => {
  if (!open)
    return

  snapshotTakenAt.value = Date.now()
  usageSnapshots.value = new Map(props.nodes.map(node => [node.uuid, {
    up: typeof node.net_total_up === 'number' && Number.isFinite(node.net_total_up) && node.net_total_up >= 0 ? node.net_total_up : null,
    down: typeof node.net_total_down === 'number' && Number.isFinite(node.net_total_down) && node.net_total_down >= 0 ? node.net_total_down : null,
    uptime: typeof node.uptime === 'number' && Number.isFinite(node.uptime) && node.uptime >= 0 ? node.uptime : null,
    online: node.online,
    statusUpdatedAt: node.status_updated_at || node.time || '',
  }]))
}, { immediate: true })

function handleCurrencyChange(value: string) {
  emit('update:currency', value as CurrencyCode)
}

function handleRateChange(currency: CurrencyCode, rawValue: string | number) {
  const value = Number(rawValue)
  if (currency !== 'CNY' && Number.isFinite(value) && value > 0)
    emit('update:rate', currency, value)
}

function handleMeteredCurrencyChange(value: string) {
  meteredSettings.value.currency = value as CurrencyCode
  persistMeteredSettings()
}

function handleTrafficModeChange(value: string) {
  meteredSettings.value.trafficMode = value as MeteredTrafficMode
  persistMeteredSettings()
}

function handleMeteredNumberUpdate(key: 'trafficRate' | 'timeRate' | 'manualHours' | 'oneTimeFee', rawValue: string | number) {
  const value = String(rawValue).trim() === '' ? 0 : Number(rawValue)
  if (!Number.isFinite(value) || value < 0 || value > financeHelper.MAX_ESTIMATE_INPUT) {
    window.$message?.warning(t('detail.invalidNumber', { max: financeHelper.MAX_ESTIMATE_INPUT.toLocaleString(locale.value) }))
    return
  }
  meteredSettings.value[key] = value
  persistMeteredSettings()
}

function handleSelectedNodeChange(value: string) {
  selectedNodeUuid.value = value
  meteredSettings.value = financeHelper.getStoredMeteredEstimateSettings(selectedNodeUuid.value)
}

function useSnapshotUptime() {
  const uptime = selectedSnapshot.value?.uptime
  if (typeof uptime !== 'number' || !Number.isFinite(uptime) || uptime < 0)
    return
  meteredSettings.value.manualHours = uptime / 3600
  persistMeteredSettings()
}

function clearMeteredSettings() {
  financeHelper.clearStoredMeteredEstimateSettings(selectedNodeUuid.value)
  meteredSettings.value = financeHelper.getStoredMeteredEstimateSettings(selectedNodeUuid.value)
  window.$message?.success(t('detail.estimateCleared'))
}

function persistMeteredSettings() {
  financeHelper.setStoredMeteredEstimateSettings(selectedNodeUuid.value, meteredSettings.value)
}

function formatSnapshotTime(): string {
  return new Date(snapshotTakenAt.value).toLocaleString(locale.value, { hour12: false })
}

function formatRateUpdatedAt(): string {
  if (!props.ratesUpdatedAt)
    return t('detail.noUpdate')
  return new Date(props.ratesUpdatedAt).toLocaleString(locale.value, { hour12: false })
}

function formatHours(hours: number): string {
  if (hours < 24)
    return `${hours.toFixed(1)} h`
  return `${(hours / 24).toFixed(1)} d`
}

function formatTraffic(tib: number): string {
  if (tib < 0.001)
    return `${(tib * 1024).toFixed(2)} GiB`
  return `${tib.toFixed(3)} TiB`
}
</script>

<template>
  <AppDialog
    :open="open"
    :title="t('detail.finance')"
    :description="t('detail.financeHelp')"
    @update:open="emit('update:open', $event)"
  >
    <div class="space-y-4">
      <div class="grid grid-cols-3 divide-x divide-border/60 border-y border-border/60 py-3 text-center">
        <div class="min-w-0 px-2">
          <div class="text-xs text-muted-foreground">
            {{ t('common.remainingValue') }}
          </div>
          <div class="mt-1 truncate text-lg font-semibold tabular-nums">
            {{ formatDisplayAmount(totalRemainingCNY) }}
          </div>
        </div>
        <div class="min-w-0 px-2">
          <div class="text-xs text-muted-foreground">
            {{ t('detail.monthlyFixedCost') }}
          </div>
          <div class="mt-1 truncate text-lg font-semibold tabular-nums">
            {{ formatDisplayAmount(totalMonthlyCNY) }}
          </div>
        </div>
        <div class="min-w-0 px-2">
          <div class="text-xs text-muted-foreground">
            {{ t('detail.selectedEstimate') }}
          </div>
          <div class="mt-1 truncate text-lg font-semibold tabular-nums">
            {{ formatOptionalDisplayAmount(totalMeteredCNY) }}
          </div>
        </div>
      </div>

      <Tabs v-model="activeTab" class="gap-4">
        <div class="flex flex-wrap items-center gap-2">
          <TabsList class="h-9 w-full sm:w-auto">
            <TabsTrigger value="fixed">
              <Icon icon="tabler:calendar-dollar" />{{ t('detail.fixed') }}
            </TabsTrigger>
            <TabsTrigger value="metered">
              <Icon icon="tabler:calculator" />{{ t('detail.estimate') }}
            </TabsTrigger>
            <TabsTrigger value="rates">
              <Icon icon="tabler:currency-yuan" />{{ t('detail.rates') }}
            </TabsTrigger>
          </TabsList>
          <label class="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              class="size-4 accent-primary"
              :checked="excludeFree"
              @change="emit('update:excludeFree', ($event.target as HTMLInputElement).checked)"
            >
            {{ t('detail.excludeFree') }}
          </label>
        </div>

        <TabsContent value="fixed" class="space-y-2">
          <div class="flex items-end justify-between gap-3">
            <div>
              <h3 class="text-sm font-semibold">
                {{ t('detail.fixedCosts') }}
              </h3>
              <p class="text-xs text-muted-foreground">
                {{ t('detail.fixedCostsHint') }}
              </p>
            </div>
            <Select
              :model-value="currency"
              :options="currencyOptions"
              :aria-label="t('detail.currency')"
              class="h-8 w-24 px-2 text-xs"
              @update:model-value="handleCurrencyChange"
            />
          </div>

          <div class="overflow-x-auto rounded-md border border-border/60">
            <table class="w-full min-w-[620px] text-left text-xs">
              <thead class="bg-muted/45 text-muted-foreground">
                <tr>
                  <th class="px-3 py-2 font-medium">
                    {{ t('common.node') }}
                  </th>
                  <th class="px-3 py-2 font-medium">
                    {{ t('detail.fixedPrice') }}
                  </th>
                  <th class="px-3 py-2 font-medium">
                    {{ t('detail.expires') }}
                  </th>
                  <th class="px-3 py-2 font-medium">
                    {{ t('common.remainingValue') }}
                  </th>
                  <th class="px-3 py-2 text-right font-medium">
                    {{ t('detail.monthlyCost') }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-border/50">
                <tr v-for="row in fixedRows" :key="row.node.uuid" class="hover:bg-muted/25">
                  <td class="max-w-48 px-3 py-2.5">
                    <div class="truncate font-medium">
                      {{ row.node.name }}
                    </div>
                  </td>
                  <td class="whitespace-nowrap px-3 py-2.5">
                    {{ formatPriceWithCycle(row.node.price, row.node.billing_cycle, row.node.currency) }}
                  </td>
                  <td class="whitespace-nowrap px-3 py-2.5">
                    {{ row.expiryLabel }}
                  </td>
                  <td class="whitespace-nowrap px-3 py-2.5">
                    {{ formatRemainingValue(row.node, row.remainingCNY) }}
                  </td>
                  <td class="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums">
                    {{ formatDisplayAmount(row.monthlyCNY) }}
                  </td>
                </tr>
                <tr v-if="fixedRows.length === 0">
                  <td colspan="5" class="px-3 py-8 text-center text-muted-foreground">
                    {{ t('detail.emptyBilling') }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="metered" class="space-y-3">
          <div class="rounded-md border border-sky-500/20 bg-sky-500/7 px-3 py-2 text-xs text-muted-foreground">
            {{ t('detail.localCalculation') }}
          </div>

          <div class="flex flex-wrap items-end gap-3">
            <label class="min-w-44 flex-1 space-y-1 text-xs">
              <span class="font-medium">{{ t('detail.estimateNode') }}</span>
              <Select
                :model-value="selectedNodeUuid"
                :options="visibleNodeOptions"
                :aria-label="t('detail.estimateNode')"
                class="w-full"
                content-class="max-w-80"
                @update:model-value="handleSelectedNodeChange"
              />
            </label>
            <label class="space-y-1 text-xs">
              <span class="font-medium">{{ t('detail.trafficMode') }}</span>
              <Select
                :model-value="meteredSettings.trafficMode"
                :options="trafficModeOptions"
                class="w-full"
                @update:model-value="handleTrafficModeChange"
              />
            </label>
            <label class="space-y-1 text-xs">
              <span class="font-medium">{{ t('detail.billingCurrency') }}</span>
              <Select
                :model-value="meteredSettings.currency"
                :options="currencyOptions"
                class="w-full"
                @update:model-value="handleMeteredCurrencyChange"
              />
            </label>
            <label class="space-y-1 text-xs">
              <span class="font-medium">{{ t('detail.currency') }}</span>
              <Select
                :model-value="currency"
                :options="currencyOptions"
                :aria-label="t('detail.estimateCurrency')"
                class="w-full"
                @update:model-value="handleCurrencyChange"
              />
            </label>
          </div>

          <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
            <label class="space-y-1 text-xs">
              <span class="font-medium">{{ t('detail.trafficPrice') }}</span>
              <Input type="number" min="0" :max="financeHelper.MAX_ESTIMATE_INPUT" step="any" :model-value="meteredSettings.trafficRate" class="h-9" @update:model-value="handleMeteredNumberUpdate('trafficRate', $event)" />
            </label>
            <label class="space-y-1 text-xs">
              <span class="font-medium">{{ t('detail.hourlyRate') }}</span>
              <Input type="number" min="0" :max="financeHelper.MAX_ESTIMATE_INPUT" step="any" :model-value="meteredSettings.timeRate" class="h-9" @update:model-value="handleMeteredNumberUpdate('timeRate', $event)" />
            </label>
            <label class="space-y-1 text-xs">
              <span class="font-medium">{{ t('detail.billableHours') }}</span>
              <Input type="number" min="0" :max="financeHelper.MAX_ESTIMATE_INPUT" step="any" :model-value="meteredSettings.manualHours" class="h-9" @update:model-value="handleMeteredNumberUpdate('manualHours', $event)" />
            </label>
            <label class="space-y-1 text-xs">
              <span class="font-medium">{{ t('detail.initialFee') }}</span>
              <Input type="number" min="0" :max="financeHelper.MAX_ESTIMATE_INPUT" step="any" :model-value="meteredSettings.oneTimeFee" class="h-9" @update:model-value="handleMeteredNumberUpdate('oneTimeFee', $event)" />
            </label>
          </div>

          <div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{{ t('detail.snapshot', { time: formatSnapshotTime() }) }}</span>
            <span v-if="selectedSnapshot?.statusUpdatedAt">· {{ t('detail.report', { time: selectedSnapshot.statusUpdatedAt }) }}</span>
            <Button type="button" size="sm" variant="outline" class="ml-auto h-8 gap-1.5" :disabled="!snapshotUptimeAvailable" @click="useSnapshotUptime">
              <Icon icon="tabler:clock-down" width="14" height="14" />{{ t('detail.useUptime') }}
            </Button>
            <Button type="button" size="sm" variant="ghost" class="h-8 gap-1.5" @click="clearMeteredSettings">
              <Icon icon="tabler:trash" width="14" height="14" />{{ t('detail.resetEstimate') }}
            </Button>
          </div>

          <div v-if="!usageAvailable" class="rounded-md border border-amber-500/25 bg-amber-500/8 px-3 py-5 text-center text-sm text-amber-700 dark:text-amber-300">
            {{ t('detail.noEstimate') }}
          </div>
          <div v-else-if="selectedEstimate" class="grid grid-cols-2 divide-x divide-y divide-border/60 overflow-hidden rounded-md border border-border/60 md:grid-cols-4 md:divide-y-0">
            <div class="p-3">
              <div class="text-xs text-muted-foreground">
                {{ t('detail.trafficAmount') }}
              </div>
              <div class="mt-1 font-semibold tabular-nums">
                {{ formatTraffic(selectedEstimate.trafficTiB) }}
              </div>
              <div class="mt-1 text-[11px] text-muted-foreground">
                {{ t(trafficModeLabels[meteredSettings.trafficMode]) }}
              </div>
            </div>
            <div class="p-3">
              <div class="text-xs text-muted-foreground">
                {{ t('detail.trafficCost') }}
              </div>
              <div class="mt-1 font-semibold tabular-nums">
                {{ formatPricingAmount(selectedEstimate.trafficCost) }}
              </div>
            </div>
            <div class="p-3">
              <div class="text-xs text-muted-foreground">
                {{ t('detail.otherCost') }}
              </div>
              <div class="mt-1 font-semibold tabular-nums">
                {{ formatPricingAmount(selectedEstimate.timeCost) }} / {{ formatPricingAmount(selectedEstimate.oneTimeCost) }}
              </div>
              <div class="mt-1 text-[11px] text-muted-foreground">
                {{ t('detail.manualHours', { hours: formatHours(selectedEstimate.runtimeHours) }) }}
              </div>
            </div>
            <div class="p-3">
              <div class="text-xs text-muted-foreground">
                {{ t('detail.total') }}
              </div>
              <div class="mt-1 text-lg font-semibold tabular-nums">
                {{ formatOptionalDisplayAmount(totalMeteredCNY) }}
              </div>
              <div class="mt-1 text-[11px] text-muted-foreground">
                {{ t('detail.originalSubtotal', { amount: formatPricingAmount(selectedEstimate.totalCost) }) }}
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="rates" class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <div class="mr-auto">
              <h3 class="text-sm font-semibold">
                {{ t('detail.exchangeRates') }}
              </h3>
              <p class="text-xs text-muted-foreground">
                {{ t(sourceLabels[source]) }} · {{ formatRateUpdatedAt() }} · {{ t('detail.perYuan') }}
              </p>
            </div>
            <Select
              :model-value="currency"
              :options="currencyOptions"
              :aria-label="t('detail.currency')"
              class="h-8 w-24 px-2 text-xs"
              @update:model-value="handleCurrencyChange"
            />
            <Button type="button" size="sm" variant="outline" class="h-8 gap-1.5" @click="emit('resetRates')">
              <Icon icon="tabler:refresh" width="14" height="14" />{{ t('detail.resetRates') }}
            </Button>
          </div>

          <div class="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3 lg:grid-cols-4">
            <label v-for="item in financeHelper.SUPPORTED_CURRENCIES" :key="item" class="grid grid-cols-[2.5rem_1fr] items-center gap-2 text-xs">
              <span class="font-medium">{{ item }}</span>
              <Input
                type="number"
                min="0"
                step="any"
                :disabled="item === 'CNY'"
                :model-value="rates[item]"
                class="h-8 px-2 text-xs tabular-nums"
                @update:model-value="handleRateChange(item, $event)"
              />
            </label>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  </AppDialog>
</template>
