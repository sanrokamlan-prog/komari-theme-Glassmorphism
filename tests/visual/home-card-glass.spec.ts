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

      await nodeCard.evaluate(element => element.addEventListener('click', event => event.stopImmediatePropagation(), { capture: true, once: true }))
      await nodeCard.tap({ position: { x: 12, y: 10 } })
      expect(await cardBackgroundAlpha(nodeCard)).toBe(nodeAlpha)

      await nodeCard.tap({ position: { x: 12, y: 10 } })
      await expect(page).toHaveURL(firstNodeUrl)
      const detailCard = page.locator('.instance-detail .group[class~="bg-background/50"]').first()
      await expect(detailCard).toBeVisible()
      expect(await cardBackgroundAlpha(detailCard) / 255).toBeCloseTo(0.5, 2)
    })
  }
})

test('desktop dashboard cards keep the palette and hover styles', async ({ page }) => {
  await installKomariFixture(page, {
    dark: true,
    hideEarth: true,
    themeSettingsOverrides: { mobileHomeCardOpacity: 80 },
  })
  await page.goto('/')
  const nodeCard = page.locator('.node-card').first()
  await expect(nodeCard).toBeVisible()
  expect(await cardBackgroundAlpha(nodeCard)).toBe(217)

  await nodeCard.hover()
  await expect.poll(() => cardBackgroundAlpha(nodeCard)).toBe(232)
})
