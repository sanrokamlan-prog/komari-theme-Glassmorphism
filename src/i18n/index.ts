import { computed } from 'vue'
import { createI18n } from 'vue-i18n'
import { messages, metadata } from './registry'

type Catalog = typeof messages['en-US']
export type MessageKey = {
  [Domain in keyof Catalog]: `${Domain}.${keyof Catalog[Domain] & string}`
}[keyof Catalog]

type Locale = keyof typeof messages
export const defaultLocale: Locale = 'zh-CN'
export const i18n = createI18n({
  legacy: false,
  globalInjection: false,
  locale: defaultLocale,
  fallbackLocale: defaultLocale,
  messages,
})

export const locale = computed(() => i18n.global.locale.value as Locale)
export const languageMeta = computed(() => metadata[locale.value])

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && Object.hasOwn(messages, value)
}

export function setStatusPageLanguage(code: Locale): void {
  i18n.global.locale.value = code
  document.documentElement.lang = code
  document.documentElement.dir = metadata[code].direction
}

export function t(key: MessageKey, values?: Record<string, unknown>): string {
  if (!values)
    return i18n.global.t(key)
  const count = values.count ?? values.days
  return typeof count === 'number' ? i18n.global.t(key, values, count) : i18n.global.t(key, values)
}

const axisTime = computed(() => new Intl.DateTimeFormat(locale.value, {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
}))
const fullTime = computed(() => new Intl.DateTimeFormat(locale.value, {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
}))

export function formatChartTime(value: number | string, full = false): string {
  const timestamp = typeof value === 'number' ? value : Date.parse(value)
  return Number.isFinite(timestamp) ? (full ? fullTime : axisTime).value.format(timestamp) : '-'
}
