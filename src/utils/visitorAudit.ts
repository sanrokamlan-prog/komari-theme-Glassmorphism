import type { MessageKey } from '@/i18n'
import type { AuditLogEntry } from '@/utils/rpc'
import { t } from '@/i18n'

export interface ParsedVisitorAuditMessage {
  event: string
  path: string
  route: string
  target: string
  userAgent: string
  detail: Record<string, unknown>
}

export interface VisitorEventMeta {
  label: string
  icon: string
}

const VISITOR_MESSAGE_PREFIX = 'visitor event: '
const EDGE_VERSION_REGEX = /Edg\/([\d.]+)/
const FIREFOX_VERSION_REGEX = /Firefox\/([\d.]+)/
const CHROME_VERSION_REGEX = /Chrome\/([\d.]+)/
const SAFARI_VERSION_REGEX = /Version\/([\d.]+)/
const SAFARI_MARKER_REGEX = /Safari\//
const ANDROID_REGEX = /Android/i
const IOS_REGEX = /iPhone|iPad|iPod/i
const WINDOWS_REGEX = /Windows/i
const MACOS_REGEX = /Macintosh|Mac OS X/i
const LINUX_REGEX = /Linux/i
const EVENT_META: Record<string, { label: MessageKey, icon: string }> = {
  page_view: { label: 'tools.pageView', icon: 'tabler:eye' },
  node_open: { label: 'tools.nodeOpen', icon: 'tabler:server' },
  search: { label: 'tools.search', icon: 'tabler:search' },
  search_clear: { label: 'common.clearSearch', icon: 'tabler:search-off' },
  group_change: { label: 'tools.groupChange', icon: 'tabler:category' },
  filter_change: { label: 'tools.quickFilter', icon: 'tabler:filter' },
  view_mode_change: { label: 'tools.viewChange', icon: 'tabler:layout-grid' },
  admin_entry_click: { label: 'tools.adminOpen', icon: 'tabler:settings' },
  home_tool_open: { label: 'tools.toolOpen', icon: 'tabler:tool' },
  audit_refresh: { label: 'tools.auditRefresh', icon: 'tabler:refresh' },
  audit_page_change: { label: 'tools.auditPage', icon: 'tabler:chevrons-right' },
  audit_export_json: { label: 'tools.auditJson', icon: 'tabler:braces' },
  audit_export_csv: { label: 'tools.auditCsv', icon: 'tabler:file-spreadsheet' },
  export_json: { label: 'tools.exportJson', icon: 'tabler:braces' },
  export_csv: { label: 'tools.exportCsv', icon: 'tabler:file-spreadsheet' },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key]
  return typeof value === 'string' ? value : ''
}

export function parseVisitorAuditMessage(log: AuditLogEntry): ParsedVisitorAuditMessage | null {
  if (log.msg_type !== 'visitor' || !log.message.startsWith(VISITOR_MESSAGE_PREFIX))
    return null

  try {
    const parsed = JSON.parse(log.message.slice(VISITOR_MESSAGE_PREFIX.length)) as unknown
    if (!isRecord(parsed))
      return null

    return {
      event: readString(parsed, 'event') || 'visitor',
      path: readString(parsed, 'path'),
      route: readString(parsed, 'route'),
      target: readString(parsed, 'target'),
      userAgent: readString(parsed, 'user_agent'),
      detail: isRecord(parsed.detail) ? parsed.detail : {},
    }
  }
  catch {
    return null
  }
}

export function getVisitorEventMeta(event: string): VisitorEventMeta {
  const meta = EVENT_META[event]
  return meta ? { label: t(meta.label), icon: meta.icon } : { label: event || t('tools.visitorEvent'), icon: 'tabler:activity' }
}

export function summarizeUserAgent(userAgent: string, localize = true): string {
  if (!userAgent)
    return localize ? t('tools.unknownClient') : 'tools.unknownClient'

  const edgeVersion = EDGE_VERSION_REGEX.exec(userAgent)?.[1]
  const firefoxVersion = FIREFOX_VERSION_REGEX.exec(userAgent)?.[1]
  const chromeVersion = CHROME_VERSION_REGEX.exec(userAgent)?.[1]
  const safariVersion = SAFARI_MARKER_REGEX.test(userAgent) ? SAFARI_VERSION_REGEX.exec(userAgent)?.[1] : undefined
  const browser = edgeVersion
    ? `Edge ${edgeVersion}`
    : firefoxVersion
      ? `Firefox ${firefoxVersion}`
      : chromeVersion
        ? `Chrome ${chromeVersion}`
        : safariVersion ? `Safari ${safariVersion}` : localize ? t('tools.otherBrowser') : 'tools.otherBrowser'
  const system = ANDROID_REGEX.test(userAgent)
    ? 'Android'
    : IOS_REGEX.test(userAgent)
      ? 'iOS'
      : WINDOWS_REGEX.test(userAgent)
        ? 'Windows'
        : MACOS_REGEX.test(userAgent)
          ? 'macOS'
          : LINUX_REGEX.test(userAgent) ? 'Linux' : localize ? t('tools.unknownOs') : 'tools.unknownOs'
  return `${browser} · ${system}`
}

export function formatVisitorDetail(detail: Record<string, unknown>): string {
  const entries = Object.entries(detail)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .slice(0, 12)
  if (!entries.length)
    return '-'

  return entries.map(([key, value]) => {
    const encoded = typeof value === 'string' ? value : JSON.stringify(value)
    return `${key}: ${encoded}`
  }).join('\n')
}
