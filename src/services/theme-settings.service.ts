import type { PresetLabelChange } from '@/constants/themePresets'
import { presetLabelChanges } from '@/constants/themePresets'
import { t } from '@/i18n'
import { requirePermission } from '@/services/auth.service'
import { requestManager } from '@/services/request.service'
import { getSharedApi } from '@/utils/api'
import { parseNodePingBindings, parsePingTaskIds } from '@/utils/threeNetSettings'

export interface ThreeNetDisplaySettings {
  threeNetPingEnabled?: boolean
  threeNetPingSparkline?: boolean
}

export class ThemeSettingsError extends Error {
  readonly translate: () => string

  constructor(translate: () => string) {
    super(translate())
    this.translate = translate
  }
}

// Komari replaces the entire settings object. Re-read it at confirmation time
// and require another review if any of the proposed changes have moved.
export async function reviewPresetLabels(confirmed?: readonly PresetLabelChange[]) {
  const permission = await requirePermission('advancedTools', { force: true })
  if (!permission.granted)
    throw new ThemeSettingsError(() => t('ping.sessionExpired'))
  return requestManager.run(confirmed ? 'theme-settings:label-save' : 'theme-settings:label-preview', async (signal) => {
    const api = getSharedApi()
    const current = await api.getPublicSettings(signal)
    if (current.theme !== 'Glassmorphism')
      throw new ThemeSettingsError(() => t('ping.missingTheme'))
    const settings = readSettings(current.theme_settings)
    const changes = presetLabelChanges(settings)
    if (!confirmed || !changes.length || changes.length !== confirmed.length
      || changes.some(({ key, from }, i) => key !== confirmed[i]?.key || from !== confirmed[i]?.from)) {
      return changes
    }
    for (const { key, to } of changes)
      settings[key] = to
    await api.saveThemeSettings(current.theme, settings, signal)
    return []
  }, { retryAttempts: 0 })
}

function readSettings(value: unknown): Record<string, unknown> {
  const raw = typeof value === 'string' ? JSON.parse(value) as unknown : value
  if (raw !== undefined && raw !== null && (typeof raw !== 'object' || Array.isArray(raw)))
    throw new ThemeSettingsError(() => t('ping.invalidSettings'))
  return raw ? { ...raw as Record<string, unknown> } : {}
}

// Adapted from towersip. Patch only edited nodes into freshly fetched settings,
// retaining hidden nodes and settings changed elsewhere since the editor opened.
export async function saveThreeNetPingBindings(changes: Record<string, number[]>, globalIds?: number[], display: ThreeNetDisplaySettings = {}) {
  const permission = await requirePermission('advancedTools', { force: true })
  if (!permission.granted)
    throw new ThemeSettingsError(() => t('ping.sessionExpired'))
  return requestManager.run('theme-settings:three-net-save', async (signal) => {
    const api = getSharedApi()
    const current = await api.getPublicSettings(signal)
    const settings = readSettings(current.theme_settings)
    const bindings = parseNodePingBindings(settings.threeNetPingNodeTaskBindings)
    for (const [uuid, ids] of Object.entries(parseNodePingBindings(changes))) {
      if (ids.length)
        bindings[uuid] = ids
      else
        delete bindings[uuid]
    }
    // Komari's pingtasks storage contract is a JSON string, not a number array.
    settings.threeNetPingTaskIds = JSON.stringify(parsePingTaskIds(globalIds ?? settings.threeNetPingTaskIds))
    settings.threeNetPingNodeTaskBindings = JSON.stringify(bindings)
    if (typeof display.threeNetPingEnabled === 'boolean')
      settings.threeNetPingEnabled = display.threeNetPingEnabled
    if (typeof display.threeNetPingSparkline === 'boolean')
      settings.threeNetPingSparkline = display.threeNetPingSparkline
    if (!current.theme)
      throw new ThemeSettingsError(() => t('ping.missingTheme'))
    await api.saveThemeSettings(current.theme, settings, signal)
    return { ...current, theme_settings: settings }
  }, { retryAttempts: 0 })
}
