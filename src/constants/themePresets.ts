// Komari stores the text shown in managed dropdowns. Keep the internal key,
// current option and original saved value together, in menu order.
type Choice = readonly [id: string, option: string, legacy: string, alias?: string]

function preset<const T extends readonly Choice[]>(choices: T, fallback: T[number][0]) {
  type Id = T[number][0]
  function match(value: unknown): T[number] | undefined {
    if (typeof value !== 'string')
      return
    const input = value.trim()
    return choices.find(choice => choice.includes(input))
  }
  function parse(value: unknown): Id {
    return match(value)?.[0] ?? fallback
  }
  return { choices, fallback, match, parse }
}

export const themePresets = {
  glassColorPreset: preset([
    ['emerald', 'Emerald', '翡翠'],
    ['soft', 'Soft', '柔和'],
    ['contrast', 'High Contrast', '高对比'],
    ['midnight', 'Midnight', '午夜'],
    ['custom', 'Custom', '自定义'],
  ], 'emerald'),
  colorVisionMode: preset([
    ['default', 'Standard', '标准'],
    ['accessible', 'Color Vision Friendly', '色觉友好', 'colorblind'],
  ], 'default'),
  mobileHomeCardPreset: preset([
    ['default', 'Default', 'Default'],
    ['detail', 'Detail', 'Detail'],
    ['lightGlass', 'Light Glass', 'Light Glass'],
    ['custom', 'Custom', 'Custom'],
  ], 'default'),
  generalCardPreset: preset([
    ['official', 'Original', '官方'],
    ['basic', 'Basic', '基础'],
    ['ops', 'Operations', '运维'],
    ['resource', 'Resources', '资源'],
    ['finance', 'Finance', '财务'],
    ['traffic', 'Traffic', '流量'],
    ['gpu', 'GPU', 'GPU'],
    ['asset', 'Inventory', '资产'],
    ['full', 'Full', '完整'],
    ['custom', 'Custom', '自定义'],
  ], 'basic'),
  homeQuickControlPreset: preset([
    ['basic', 'Basic', '基础'],
    ['traffic', 'Traffic', '流量'],
    ['ops', 'Operations', '运维'],
    ['full', 'Full', '完整'],
    ['custom', 'Custom', '自定义'],
  ], 'full'),
  detailMetricCardPreset: preset([
    ['finance', 'Finance', '财务'],
    ['status', 'Status', '状态'],
    ['resource', 'Resources', '资源'],
    ['network', 'Network', '网络'],
    ['gpu', 'GPU', 'GPU'],
    ['full', 'Combined', '综合'],
    ['custom', 'Custom', '自定义'],
  ], 'finance'),
  chartDashboardPreset: preset([
    ['all', 'Default', '默认'],
    ['compact', 'Compact', '精简'],
    ['resource', 'Resources', '资源'],
    ['network', 'Network', '网络'],
    ['gpu', 'GPU', 'GPU'],
    ['latency', 'Latency', '延迟'],
    ['ops', 'Operations', '运维'],
    ['full', 'Full', '完整'],
    ['custom', 'Custom', '自定义'],
    ['advanced', 'Advanced JSON', '高级JSON'],
  ], 'all'),
}

export interface PresetLabelChange {
  key: keyof typeof themePresets
  from: string
  to: string
}

// Never persist a display fallback over an absent or unrecognized preset.
export function presetLabelChanges(settings: Record<string, unknown>) {
  const changes: PresetLabelChange[] = []
  for (const key of Object.keys(themePresets) as Array<keyof typeof themePresets>) {
    const from = settings[key]
    const to = themePresets[key].match(from)?.[1]
    if (typeof from === 'string' && to && from !== to)
      changes.push({ key, from, to })
  }
  return changes
}
