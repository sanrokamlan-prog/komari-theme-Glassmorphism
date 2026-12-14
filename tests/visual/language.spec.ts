import type { VisualFixtureOptions } from './fixtures/komari'
import { expect, test } from '@playwright/test'
import { installKomariFixture } from './fixtures/komari'

test('language switches in place and survives navigation and reload', async ({ page }) => {
  const options: VisualFixtureOptions = {
    preserveStorage: true,
    freePriceNode: true,
    hideEarth: true,
    themeSettingsOverrides: { dataUpdateInterval: 1 },
  }
  await installKomariFixture(page, options)
  await page.goto('/')
  const html = page.locator('html')
  await expect(page.getByRole('tab', { name: '全部节点' })).toBeVisible()
  await expect(html).toHaveAttribute('lang', 'zh-CN')
  await page.getByRole('tab', { name: '生产' }).click()
  await page.getByRole('button', { name: 'English', exact: true }).press('Enter')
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
  await page.reload()
  await expect(page.getByText('Node price', { exact: true })).toBeVisible()
  await expect(html).toHaveAttribute('lang', 'en-US')
  const ranges = page.locator('[data-load-chart-range]')
  await ranges.getByRole('tab', { name: '4h', exact: true }).click()
  await page.screenshot({ path: 'test-results/language-detail.png', animations: 'disabled' })
  await page.getByRole('button', { name: '简体中文' }).click()
  await expect(page.getByText('硬件信息', { exact: true })).toBeVisible()
  await expect(ranges.getByRole('tab', { name: '4 小时', selected: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('tab', { name: '全部节点' })).toBeVisible()
  await expect(html).toHaveAttribute('lang', 'zh-CN')
})

test('English controls fit a narrow dashboard and preserve server and task names', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await installKomariFixture(page, { hideEarth: true, loggedIn: true, threeNetPing: true, pingTaskOrdering: true, dark: true })
  await page.goto('/')
  await page.getByRole('button', { name: 'English', exact: true }).click()
  await page.getByRole('button', { name: 'List view' }).click()
  await expect(page.getByText('主控-洛杉矶', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('tab', { name: 'All nodes' })).toBeVisible()
  await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 375)
  for (const key of ['memory', 'disk']) {
    const card = page.locator(`[data-general-card-key="${key}"]`)
    await expect(card).toBeVisible()
    await expect.poll(() => card.locator('span.truncate').evaluateAll(spans => spans.length > 0 && spans.every(span => span.scrollWidth <= span.clientWidth))).toBe(true)
  }
  await page.screenshot({ path: 'test-results/language-mobile.png', animations: 'disabled' })
  await page.getByRole('button', { name: 'Ping tasks by server' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('checkbox', { name: '浙江电信' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/language-settings.png', animations: 'disabled' })
})

test('an invalid saved locale falls back to Chinese and switching keeps private prices hidden', async ({ page }) => {
  await installKomariFixture(page, {
    preserveStorage: true,
    hideEarth: true,
    themeSettingsOverrides: { hidePriceWhenLoggedOut: true, hideAdminEntryWhenLoggedOut: true },
  })
  await page.addInitScript(() => localStorage.setItem('theme:language', 'invalid'))
  await page.goto('/')
  await expect(page.getByRole('tab', { name: '全部节点' })).toBeVisible()
  await page.getByRole('button', { name: 'English', exact: true }).click()
  const card = page.getByRole('button', { name: 'View details for 主控-洛杉矶', exact: true })
  await expect(card).toBeVisible()
  await expect(card).not.toContainText('USD9.9')
  await expect(page.getByRole('link', { name: 'Admin panel' })).toHaveCount(0)
  await card.click()
  await expect(page.getByText('Hardware', { exact: true })).toBeVisible()
  await expect(page.getByText('***', { exact: true }).first()).toBeVisible()
  await expect(page.locator('main')).not.toContainText('USD9.9')
})
