import type { Page } from '@playwright/test'
import type { VisualFixtureOptions } from './fixtures/komari'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { expect, test } from '@playwright/test'
import { presetLabelChanges, themePresets } from '../../src/constants/themePresets'
import { installKomariFixture } from './fixtures/komari'

const officialDist = process.env.KOMARI_WEB_DIST
const adminRoute = officialDist ? '/admin/theme_managed' : '/admin-app/index.html?__komari_route=/admin/theme_managed'
const { name, description, configuration } = JSON.parse(readFileSync('komari-theme.json', 'utf8')) as {
  name: Record<string, string>
  description: Record<string, string>
  configuration: {
    type: string
    name: unknown
    data: Array<{ key?: string, type: string, name: Record<string, string>, help?: Record<string, string>, default?: unknown, options?: string }>
  }
}

const legacyPresets = {
  glassColorPreset: '翡翠',
  colorVisionMode: '标准',
  generalCardPreset: '基础',
  homeQuickControlPreset: '完整',
  detailMetricCardPreset: '财务',
  chartDashboardPreset: '默认',
}
const englishAliases = {
  glassColorPreset: 'emerald',
  colorVisionMode: 'default',
  generalCardPreset: 'basic',
  homeQuickControlPreset: 'full',
  detailMetricCardPreset: 'finance',
  chartDashboardPreset: 'all',
}

test('managed theme settings expose bilingual labels, help and a single status page language select', () => {
  const bilingual = { 'zh-CN': expect.stringMatching(/\p{Script=Han}/u), 'en': expect.stringMatching(/[a-z]/i) }
  expect(name).toMatchObject(bilingual)
  expect(description).toMatchObject(bilingual)
  expect(configuration.type).toBe('managed')
  expect(configuration.name).toMatchObject(bilingual)
  for (const item of configuration.data) {
    expect(item.name, item.key ?? 'section').toMatchObject(bilingual)
    if (item.key)
      expect(item.help, item.key).toMatchObject(bilingual)
  }
  const languages = configuration.data.filter(item => item.key === 'statusPageLanguage')
  expect(languages).toHaveLength(1)
  expect(languages[0]).toMatchObject({ type: 'select', default: 'zh-CN' })
  expect(languages[0]?.options?.split(',').slice(0, 2)).toEqual(['zh-CN', 'en-US'])
  for (const [key, preset] of Object.entries(themePresets)) {
    const setting = configuration.data.find(item => item.key === key)!
    expect(setting.options).not.toMatch(/\p{Script=Han}/u)
    expect(setting.default).toBe(preset.choices.find(([id]) => id === preset.fallback)?.[1])
    for (const [id, option, legacy] of preset.choices) {
      expect(setting.options?.split(','), key).toContain(option)
      expect(setting.help?.['zh-CN'], key).toContain(option)
      expect(preset.parse(legacy), legacy).toBe(id)
      const updates = presetLabelChanges({ [key]: legacy })
      expect(updates).toEqual(legacy === option ? [] : [{ key, from: legacy, to: option }])
      expect(presetLabelChanges({ [key]: option })).toEqual([])
      expect(preset.parse(option), option).toBe(id)
      expect(preset.parse(id), id).toBe(id)
    }
  }
})

test.use({ serviceWorkers: 'block' })

async function openAdmin(page: Page, adminLanguage: string, presets: Record<string, unknown>) {
  const options: VisualFixtureOptions = { loggedIn: true, hideEarth: true, preserveStorage: true, themeSettingsOverrides: { ...presets } }
  await installKomariFixture(page, options)
  await page.addInitScript(code => localStorage.setItem('language', code), adminLanguage)
  await page.route('https://api.github.com/**', route => route.abort())
  // Model an existing installation so the first-run dialog does not cover the settings.
  await page.route('**/api/admin/settings', route => route.fulfill({ json: { status: 'success', data: { eula_accepted: true } } }))
  await page.routeWebSocket('**/*', socket => socket.close())
  await page.route('**/themes/Glassmorphism/komari-theme.json', route => route.fulfill({ path: 'komari-theme.json', contentType: 'application/json' }))
  await page.route('**/api/admin/theme/settings?theme=Glassmorphism', async (route) => {
    options.themeSettingsOverrides = route.request().postDataJSON()
    await route.fulfill({ json: { status: 'success' } })
  })
  if (officialDist) {
    await page.route('**/admin/theme_managed', route => route.fulfill({ path: join(officialDist, 'index.html') }))
    await page.route('**/assets/*', (route) => {
      const { pathname } = new URL(route.request().url())
      const path = join(officialDist, pathname)
      return existsSync(path) ? route.fulfill({ path }) : route.fallback()
    })
  }
  await page.goto(adminRoute)
  return options
}

for (const adminLanguage of ['zh-CN', 'en-US']) {
  test(`${adminLanguage} admin translates every section and saves new presets`, async ({ page }) => {
    const key = adminLanguage === 'zh-CN' ? 'zh-CN' : 'en'
    const defaults = Object.fromEntries(configuration.data.filter(item => item.type === 'select').map(item => [item.key, item.default]))
    const options = await openAdmin(page, adminLanguage, defaults)
    await expect(page.getByText(configuration.data.find(item => item.key === 'statusPageLanguage')!.name[key]!, { exact: true })).toBeVisible()
    const text = (await page.locator('#root').textContent())!.replace(/\s+/g, ' ')
    for (const item of configuration.data) {
      if (item.type === 'textbox')
        continue
      expect(text, item.key).toContain(item.name[key]!)
      if (item.help)
        expect(text, item.key).toContain(item.help[key]!.replace(/\s+/g, ' '))
    }
    if (key === 'en')
      expect(text).not.toMatch(/\p{Script=Han}/u)
    const selected: Record<string, string> = {}
    for (const item of configuration.data.filter(item => item.type === 'select')) {
      const choices = item.options!.split(',')
      const button = page.getByRole('button', { name: String(item.default), exact: true }).first()
      await button.click()
      const menu = page.getByRole('menuitem')
      await expect(menu).toHaveText(choices)
      if (item.key === 'glassColorPreset')
        await page.screenshot({ path: `test-results/admin-palette-${adminLanguage}.png`, animations: 'disabled' })
      const next = choices.find(choice => choice !== item.default)!
      await page.getByRole('menuitem', { name: next, exact: true }).click()
      await expect(menu).toHaveCount(0)
      selected[item.key!] = next
    }
    const saved = page.waitForResponse(response => response.url().includes('/api/admin/theme/settings?theme=Glassmorphism'))
    await page.getByRole('button', { name: key === 'en' ? 'Save' : '保存', exact: true }).first().click()
    await saved
    expect(options.themeSettingsOverrides).toMatchObject(selected)
  })

  test(`${adminLanguage} admin translates stored preset buttons after review`, async ({ page }) => {
    const chinese = adminLanguage === 'zh-CN'
    const presets = { ...legacyPresets, glassColorPreset: '午夜', detailMetricCardPreset: '综合', chartDashboardPreset: '精简' }
    const options = await openAdmin(page, adminLanguage, { ...presets, statusPageLanguage: chinese ? 'en-US' : 'zh-CN' })
    await expect(page.getByRole('button', { name: '完整', exact: true })).toBeVisible()
    if (officialDist)
      await page.getByRole('link', { name: chinese ? /检查旧版预设名称/ : /Review old preset labels/ }).click()
    else
      await page.goto(`/?presetLabels=${adminLanguage}`)
    const apply = page.getByRole('button', { name: chinese ? '更新名称' : 'Update labels' })
    await expect(apply).toBeVisible()
    await expect(page.locator('dd').filter({ hasText: '完整' })).toContainText('Full')
    expect(options.themeSettingsOverrides).toMatchObject(presets)
    options.themeSettingsOverrides!.alertTitle = '完整'
    await apply.click()
    await expect(page.getByRole('status')).toContainText(chinese ? '均为最新' : 'up to date')
    const updated = ['Midnight', 'Standard', 'Basic', 'Full', 'Combined', 'Compact']
    expect(options.themeSettingsOverrides).toMatchObject({ alertTitle: '完整', statusPageLanguage: chinese ? 'en-US' : 'zh-CN' })
    await page.getByRole('link', { name: chinese ? '返回主题设置' : 'Back to theme settings' }).click()
    for (const label of updated)
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /^(完整|基础|综合|午夜|标准|精简)$/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Full', exact: true }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: `test-results/preset-labels-${officialDist ? 'official' : 'bundled'}-${adminLanguage}.png`, animations: 'disabled' })
  })

  test(`${adminLanguage} admin changes the public language without replacing Chinese presets`, async ({ page }) => {
    const chinese = adminLanguage === 'zh-CN'
    const presets = { ...legacyPresets, glassColorPreset: '午夜', chartDashboardPreset: '精简' }
    const options = await openAdmin(page, adminLanguage, presets)
    await expect(page.getByText(chinese ? 'Glassmorphism 主题管理' : 'Glassmorphism Theme Management', { exact: true })).toBeVisible()
    await expect(page.getByText(chinese ? '主题设置' : 'Theme settings', { exact: true }).first()).toBeVisible()
    await expect(page.getByText(chinese ? '状态页语言' : 'Status page language', { exact: true })).toBeVisible()
    await expect(page.getByText(chinese ? '毛玻璃配色方案' : 'Glass color palette', { exact: true })).toBeVisible()
    const palette = page.getByRole('button', { name: '午夜', exact: true })
    await palette.click()
    await expect(page.getByRole('menuitem', { name: 'Emerald', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'zh-CN', exact: true }).click()
    await page.getByRole('menuitem', { name: 'en-US', exact: true }).click()
    await expect(page.getByRole('menuitem', { name: 'en-US', exact: true })).toBeHidden()
    await page.screenshot({ path: `test-results/language-admin-${adminLanguage}.png`, animations: 'disabled' })
    const saved = page.waitForResponse(response => response.url().includes('/api/admin/theme/settings?theme=Glassmorphism'))
    await page.getByRole('button', { name: chinese ? '保存' : 'Save', exact: true }).first().click()
    await saved
    expect(options.themeSettingsOverrides).toMatchObject({ ...presets, statusPageLanguage: 'en-US' })
    if (officialDist)
      await page.unroute('**/assets/*')
    await page.goto('/')
    await expect(page.getByRole('tab', { name: 'All nodes' })).toBeVisible()
    await languageControl(page).click()
    await page.getByRole('option', { name: '简体中文', exact: true }).click()
    await expect(page.getByRole('tab', { name: '全部节点' })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('language'))).toBe(adminLanguage)
    expect(options.themeSettingsOverrides?.statusPageLanguage).toBe('en-US')
  })
}

test('preset updates recheck permissions and require review if a preset changed', async ({ page }) => {
  const options: VisualFixtureOptions = { loggedIn: true, themeSettingsOverrides: { ...legacyPresets } }
  await installKomariFixture(page, options)
  const writes: unknown[] = []
  await page.route('**/api/admin/theme/settings?theme=*', async (route) => {
    writes.push(route.request().postDataJSON())
    await route.fulfill({ json: { status: 'success' } })
  })
  await page.goto('/?presetLabels=en-US')
  const apply = page.getByRole('button', { name: 'Update labels' })
  await expect(apply).toBeVisible()
  options.themeSettingsOverrides!.homeQuickControlPreset = '运维'
  await apply.click()
  await expect(page.getByRole('alert')).toContainText('presets changed')
  await expect(page.locator('dd').filter({ hasText: '运维' })).toContainText('Operations')
  options.loggedIn = false
  await apply.click()
  await expect(page.getByRole('alert')).toContainText('expired')
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('expired')
  await expect(apply).toHaveCount(0)
  expect(writes).toEqual([])
})

test('old aliases resolve without filling missing presets or replacing custom values', () => {
  expect(presetLabelChanges({ colorVisionMode: 'colorblind', chartDashboardPreset: '高级JSON', generalCardPreset: 'Future preset', alertTitle: '完整' })).toEqual([
    { key: 'colorVisionMode', from: 'colorblind', to: 'Color Vision Friendly' },
    { key: 'chartDashboardPreset', from: '高级JSON', to: 'Advanced JSON' },
  ])
})

test('saved English aliases and original Chinese presets produce the same dashboard and node details', async ({ page }) => {
  const options: VisualFixtureOptions = { hideEarth: true }
  await installKomariFixture(page, options)
  async function readDashboard(presets: Record<string, unknown>) {
    options.themeSettingsOverrides = presets
    await page.goto('/')
    const cards = page.locator('[data-general-card-key]')
    await expect(cards).toHaveCount(6)
    await expect(page.getByRole('button', { name: /^切换到.*节点，\d+ 台$/ })).toHaveCount(6)
    const html = page.locator('html')
    await expect(html).not.toHaveClass(/color-vision-friendly/)
    const glass = await html.evaluate(root => getComputedStyle(root).getPropertyValue('--glass-light-card'))
    expect(glass).toBeTruthy()
    const order = await cards.evaluateAll(elements => elements.map(element => element.getAttribute('data-general-card-key')))
    await page.getByRole('button', { name: '查看节点 主控-洛杉矶 详情', exact: true }).click()
    await expect(page.getByText('节点价格', { exact: true })).toBeVisible()
    await expect(page.getByText('剩余价值', { exact: true })).toBeVisible()
    await expect(page.locator('[data-load-chart-dashboard] .echarts')).toHaveCount(6)
    return { glass, order }
  }
  const saved = await readDashboard(legacyPresets)
  expect(await readDashboard(englishAliases)).toEqual(saved)
  expect(await readDashboard({ glassColorPreset: 'Emerald', colorVisionMode: 'Standard', generalCardPreset: 'Basic', homeQuickControlPreset: 'Full', detailMetricCardPreset: 'Finance', chartDashboardPreset: 'Default' })).toEqual(saved)
})

function languageControl(page: Page) {
  return page.getByRole('combobox', { name: /Change language|切换语言/ })
}

test('visitor language survives navigation and reload, then follows site changes on reset', async ({ page }) => {
  const options: VisualFixtureOptions = { preserveStorage: true, hideEarth: true, themeSettingsOverrides: { statusPageLanguage: 'zh-CN' } }
  await installKomariFixture(page, options)
  await page.goto('/')
  const trigger = languageControl(page)
  await expect(page.getByRole('tab', { name: '全部节点' })).toBeVisible()
  await trigger.press('Enter')
  await expect(page.getByRole('option', { name: '跟随站点（简体中文）', selected: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/language-menu.png', animations: 'disabled' })
  await page.getByRole('option', { name: 'English', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await expect(page.getByRole('tab', { name: 'All nodes' })).toBeVisible()
  await page.getByRole('button', { name: 'View details for 主控-洛杉矶', exact: true }).click()
  await expect(page.getByText('Hardware', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Hardware', { exact: true })).toBeVisible()
  const ranges = page.locator('[data-load-chart-range]')
  await ranges.getByRole('tab', { name: '4h', exact: true }).click()
  await trigger.click()
  await page.getByRole('option', { name: 'Site default (简体中文)' }).click()
  await expect(page.getByText('硬件信息', { exact: true })).toBeVisible()
  await expect(ranges.getByRole('tab', { name: '4 小时', selected: true, exact: true })).toBeVisible()
  options.themeSettingsOverrides = { statusPageLanguage: 'en-US' }
  await page.reload()
  await expect(page.getByText('Hardware', { exact: true })).toBeVisible()
  await trigger.click()
  await page.getByRole('option', { name: '简体中文', exact: true }).click()
  await expect(page.getByText('硬件信息', { exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('tab', { name: '全部节点' })).toBeVisible()
})

for (const statusPageLanguage of [undefined, 'invalid', 'zh-CN']) {
  test(`Chinese is used for ${statusPageLanguage ?? 'missing'} statusPageLanguage despite saved English`, async ({ page }) => {
    await installKomariFixture(page, {
      preserveStorage: true,
      hideEarth: true,
      loggedIn: true,
      themeSettingsOverrides: { statusPageLanguage },
    })
    await page.addInitScript(() => localStorage.setItem('theme:language', 'en-US'))
    await page.goto('/')
    await expect(page.getByRole('tab', { name: '全部节点' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await expect(languageControl(page)).toBeVisible()
    await page.getByRole('button', { name: '查看节点 主控-洛杉矶 详情', exact: true }).click()
    await expect(page.getByText('硬件信息', { exact: true })).toBeVisible()
    await expect(languageControl(page)).toBeVisible()
  })
}

test('admin-selected English overrides saved Chinese through navigation and reload', async ({ page }) => {
  const options: VisualFixtureOptions = {
    preserveStorage: true,
    freePriceNode: true,
    hideEarth: true,
    themeSettingsOverrides: { statusPageLanguage: 'en-US', dataUpdateInterval: 1 },
  }
  await installKomariFixture(page, options)
  await page.addInitScript(() => {
    localStorage.setItem('theme:language', 'zh-CN')
    localStorage.setItem('theme:status-language:v1', 'invalid')
  })
  await page.goto('/')
  const html = page.locator('html')
  await page.getByRole('tab', { name: '生产' }).click()
  await expect(languageControl(page)).toBeVisible()
  await expect(html).toHaveAttribute('lang', 'en-US')
  await expect(page.getByRole('tab', { name: '生产', selected: true })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'All nodes' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Admin panel' })).toHaveAttribute('href', '/admin')
  await expect(page.getByRole('button', { name: 'Ping tasks by server' })).toHaveCount(0)
  const card = page.getByRole('button', { name: 'View details for 主控-洛杉矶', exact: true })
  await expect(card.getByText('Free', { exact: true })).toBeVisible()
  await expect(card.getByText('8.0%', { exact: true })).toBeVisible()
  options.liveCpu = 47
  await expect(card.getByText('47.0%', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/language-home.png' })
  await card.click()
  await expect(page.getByText('Hardware', { exact: true })).toBeVisible()
  await expect(languageControl(page)).toBeVisible()
  await page.reload()
  await expect(page.getByText('Node price', { exact: true })).toBeVisible()
  await expect(html).toHaveAttribute('lang', 'en-US')
  const ranges = page.locator('[data-load-chart-range]')
  await ranges.getByRole('tab', { name: '4h', exact: true }).click()
  await page.screenshot({ path: 'test-results/language-detail.png', animations: 'disabled' })
  await expect(ranges.getByRole('tab', { name: '4h', selected: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('tab', { name: 'All nodes' })).toBeVisible()
  await expect(html).toHaveAttribute('lang', 'en-US')
})

test('English controls fit a narrow dashboard and preserve server and task names', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await installKomariFixture(page, {
    hideEarth: true,
    loggedIn: true,
    threeNetPing: true,
    pingTaskOrdering: true,
    dark: true,
    themeSettingsOverrides: { statusPageLanguage: 'en-US' },
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'List view' }).click()
  await expect(languageControl(page)).toBeVisible()
  await expect(page.getByText('主控-洛杉矶', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('tab', { name: 'All nodes' })).toBeVisible()
  await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 375)
  for (const key of ['memory', 'disk']) {
    const card = page.locator(`[data-general-card-key="${key}"]`)
    await expect(card).toBeVisible()
    await expect.poll(() => card.locator('span.truncate').evaluateAll(spans => spans.length > 0 && spans.every(span => span.scrollWidth <= span.clientWidth))).toBe(true)
  }
  await page.screenshot({ path: 'test-results/language-mobile.png', animations: 'disabled' })
  await languageControl(page).click()
  await expect(page.getByRole('option', { name: 'Site default (English)', selected: true })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: 'test-results/language-menu-mobile.png', animations: 'disabled' })
  await page.keyboard.press('Escape')
  await expect(languageControl(page)).toBeFocused()
  await page.getByRole('button', { name: 'Ping tasks by server' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('checkbox', { name: '浙江电信' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/language-settings.png', animations: 'disabled' })
})

test('admin-selected English keeps private prices and the admin link hidden for visitors', async ({ page }) => {
  await installKomariFixture(page, {
    hideEarth: true,
    themeSettingsOverrides: { statusPageLanguage: 'en-US', hidePriceWhenLoggedOut: true, hideAdminEntryWhenLoggedOut: true },
  })
  await page.goto('/')
  const card = page.getByRole('button', { name: 'View details for 主控-洛杉矶', exact: true })
  await expect(card).toBeVisible()
  await expect(card).not.toContainText('USD9.9')
  await expect(page.getByRole('link', { name: 'Admin panel' })).toHaveCount(0)
  await card.click()
  await expect(page.getByText('Hardware', { exact: true })).toBeVisible()
  await expect(page.getByText('***', { exact: true }).first()).toBeVisible()
  await expect(page.locator('main')).not.toContainText('USD9.9')
})
