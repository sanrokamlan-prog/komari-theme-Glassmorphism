import type { MaybeRefOrGetter } from 'vue'
import type { MessageKey } from '@/i18n'
import dayjs from 'dayjs'
import { computed, ref, toValue } from 'vue'
import { t } from '@/i18n'

export interface ChartPresetView {
  label: MessageKey
  hours: number
}

export interface ChartViewOption {
  value: string
  label: string
  hours?: number
}

export interface CustomTimeRange {
  start: dayjs.Dayjs
  end: dayjs.Dayjs
  hours: number
}

export interface UseChartTimeRangeOptions {
  presetViews: readonly ChartPresetView[]
  maxPreserveHours: MaybeRefOrGetter<number>
  includeRealtime?: boolean
  realtimeLabel?: MessageKey
  customLabel?: MessageKey
  defaultCustomHours?: number
  minExtraHours?: number
}

export function useChartTimeRange(options: UseChartTimeRangeOptions) {
  const realtimeLabel = options.realtimeLabel ?? 'charts.live'
  const customLabel = options.customLabel ?? 'charts.custom'
  const defaultCustomHours = options.defaultCustomHours ?? 24
  const minExtraHours = options.minExtraHours ?? 1

  const availableViews = computed<ChartViewOption[]>(() => {
    // Keep tab values stable when the display language changes.
    const views: ChartViewOption[] = options.includeRealtime ? [{ value: realtimeLabel, label: t(realtimeLabel) }] : []
    const maxHours = toValue(options.maxPreserveHours)

    for (const v of options.presetViews) {
      if (maxHours >= v.hours) {
        views.push({ value: String(v.hours), label: t(v.label), hours: v.hours })
      }
    }

    const maxPreset = options.presetViews.at(-1)
    if ((maxPreset && maxHours > maxPreset.hours) || (maxHours > minExtraHours && !options.presetViews.some(v => v.hours === maxHours))) {
      const days = maxHours % 24 === 0
      const count = days ? maxHours / 24 : maxHours
      views.push({
        value: String(maxHours),
        label: days ? t('charts.days', { count }) : t('charts.hours', { count }),
        hours: maxHours,
      })
    }

    views.push({ value: customLabel, label: t(customLabel) })
    return views
  })

  const selectedView = ref<string>(options.includeRealtime ? realtimeLabel : '')
  const customStartInput = ref('')
  const customEndInput = ref('')

  const isCustomRange = computed(() => selectedView.value === customLabel)
  const customRange = computed<CustomTimeRange | null>(() => {
    if (!customStartInput.value || !customEndInput.value)
      return null

    const start = dayjs(customStartInput.value)
    const end = dayjs(customEndInput.value)
    if (!start.isValid() || !end.isValid() || !end.isAfter(start))
      return null

    return {
      start,
      end,
      hours: Math.max(1, Math.ceil(end.diff(start, 'hour', true))),
    }
  })

  const customRangeError = computed<MessageKey | ''>(() => {
    if (!isCustomRange.value || (!customStartInput.value && !customEndInput.value))
      return ''
    if (!customStartInput.value || !customEndInput.value)
      return 'charts.missingRange'
    return customRange.value ? '' : 'charts.reversedRange'
  })

  function ensureDefaultCustomRange(): void {
    if (customStartInput.value && customEndInput.value)
      return

    const end = dayjs()
    const hours = Math.max(1, Math.min(defaultCustomHours, toValue(options.maxPreserveHours)))
    customStartInput.value = end.subtract(hours, 'hour').format('YYYY-MM-DDTHH:mm')
    customEndInput.value = end.format('YYYY-MM-DDTHH:mm')
  }

  return {
    customLabel,
    availableViews,
    selectedView,
    customStartInput,
    customEndInput,
    isCustomRange,
    customRange,
    customRangeError,
    ensureDefaultCustomRange,
  }
}
