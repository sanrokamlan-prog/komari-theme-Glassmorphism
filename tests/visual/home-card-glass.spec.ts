import type { Locator } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { installKomariFixture } from './fixtures/komari'

function cardBackgroundAlpha(card: Locator): Promise<number> {
  return card.evaluate((element) => {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')!
    context.fillStyle = getComputedStyle(element).backgroundColor
    context.fillRect(0, 0, 1, 1)
    return context.getImageData(0, 0, 1, 1).data[3]!
  })
}

const firstNodeUrl = '/instance/00000000-0000-4000-8000-000000000001'

test.describe('touch dashboard card transparency', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  const scenarios = [
    { name: 'light palette at zero', dark: false, strength: 0, nodeAlpha: 0, overviewAlpha: 0 },
    { name: 'dark palette at zero', dark: true, strength: 0, nodeAlpha: 0, overviewAlpha: 0 },
    { name: 'light palette', dark: false, strength: 80, nodeAlpha: 151, overviewAlpha: 102 },
    { name: 'dark palette', dark: true, strength: 80, nodeAlpha: 174, overviewAlpha: 102 },
    { name: 'existing settings with no override', dark: true, strength: undefined, nodeAlpha: 217, overviewAlpha: 128 },
  ]
  for (const { name, dark, strength, nodeAlpha, overviewAlpha } of scenarios) {
    test(name, async ({ page }) => {
      await installKomariFixture(page, {
        dark,
        hideEarth: true,
        themeSettingsOverrides: { mobileHomeCardOpacity: strength, disablePageAnimation: false },
      })
      await page.goto('/')
      await page.addStyleTag({ content: '.node-card { transition: none !important; }' })

      await expect(page.locator('.home-view--motion')).toHaveCSS('animation-fill-mode', 'backwards')

      const nodeCard = page.locator('.node-card').first()
      const overviewCard = page.locator('.home-overview-card').first()
      await expect(nodeCard).toBeVisible()
      await expect(overviewCard).toBeVisible()
      expect(await cardBackgroundAlpha(nodeCard)).toBe(nodeAlpha)
      expect(await cardBackgroundAlpha(overviewCard) / 255).toBeCloseTo(overviewAlpha / 255, 2)

      if (strength === 0) {
        await expect(nodeCard).toHaveCSS('backdrop-filter', 'none')
        await expect(overviewCard).toHaveCSS('backdrop-filter', 'none')
        const offlineOverlay = page.locator('.node-card .node-card-offline-overlay').first()
        await expect(offlineOverlay).toHaveCSS('backdrop-filter', 'none')
        expect(await cardBackgroundAlpha(offlineOverlay)).toBe(0)
      }
      else {
        const scale = (strength ?? 100) / 100
        await expect(nodeCard).toHaveCSS('backdrop-filter', `blur(${Number((14 * scale).toFixed(2))}px) saturate(${1 + 0.45 * scale})`)
        await expect(overviewCard).toHaveCSS('backdrop-filter', `blur(${8 * scale}px)`)
      }

      await nodeCard.evaluate(element => element.addEventListener('click', event => event.stopImmediatePropagation(), { capture: true, once: true }))
      await nodeCard.tap({ position: { x: 12, y: 10 } })
      expect(await cardBackgroundAlpha(nodeCard)).toBe(nodeAlpha)

      await nodeCard.tap({ position: { x: 12, y: 10 } })
      await expect(page).toHaveURL(firstNodeUrl)
      const detailCard = page.locator('.instance-detail .group[class~="bg-background/50"]').first()
      await expect(detailCard).toBeVisible()
      expect(await cardBackgroundAlpha(detailCard) / 255).toBeCloseTo(0.5, 2)
      await expect(detailCard).toHaveCSS('backdrop-filter', 'none')
    })
  }
})

test('desktop dashboard cards keep the palette and hover styles', async ({ page }) => {
  await installKomariFixture(page, {
    dark: true,
    hideEarth: true,
    themeSettingsOverrides: { mobileHomeCardOpacity: 0 },
  })
  await page.goto('/')
  const nodeCard = page.locator('.node-card').first()
  await expect(nodeCard).toBeVisible()
  expect(await cardBackgroundAlpha(nodeCard)).toBe(217)

  await nodeCard.hover()
  await expect.poll(() => cardBackgroundAlpha(nodeCard)).toBe(232)
})
