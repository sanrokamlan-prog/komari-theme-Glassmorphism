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

function expectedBlurFilter(basePx: number, blurPercent: number, saturate = false): string {
  if (blurPercent === 0)
    return 'none'
  const scale = blurPercent / 100
  const px = Number((basePx * scale).toFixed(2))
  if (!saturate)
    return `blur(${px}px)`
  const sat = Number((1 + 0.45 * scale).toFixed(4))
  return `blur(${px}px) saturate(${sat})`
}

const firstNodeUrl = '/instance/00000000-0000-4000-8000-000000000001'

interface TouchScenario {
  name: string
  dark: boolean
  overrides: Record<string, unknown>
  nodeAlpha: number
  overviewAlpha: number
  offlineAlpha: number
  blurPercent: number
  checkDetailNavigation?: boolean
}

test.describe('touch dashboard card transparency', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  const scenarios: TouchScenario[] = [
    {
      name: 'existing settings with no override',
      dark: true,
      overrides: {},
      nodeAlpha: 217,
      overviewAlpha: 128,
      offlineAlpha: 51,
      blurPercent: 100,
      checkDetailNavigation: true,
    },
    {
      name: 'Detail preset (light)',
      dark: false,
      overrides: { mobileHomeCardPreset: 'Detail', mobileHomeCardOpacity: 100, mobileHomeCardBlur: 100 },
      nodeAlpha: 128,
      overviewAlpha: 128,
      offlineAlpha: 51,
      blurPercent: 0,
    },
    {
      name: 'Detail preset (dark)',
      dark: true,
      overrides: { mobileHomeCardPreset: 'Detail', mobileHomeCardOpacity: 100, mobileHomeCardBlur: 100 },
      nodeAlpha: 128,
      overviewAlpha: 128,
      offlineAlpha: 51,
      blurPercent: 0,
      checkDetailNavigation: true,
    },
    {
      name: 'Light Glass preset (light)',
      dark: false,
      overrides: { mobileHomeCardPreset: 'Light Glass' },
      nodeAlpha: 132,
      overviewAlpha: 89,
      offlineAlpha: 36,
      blurPercent: 30,
    },
    {
      name: 'Light Glass preset (dark)',
      dark: true,
      overrides: { mobileHomeCardPreset: 'Light Glass' },
      nodeAlpha: 152,
      overviewAlpha: 89,
      offlineAlpha: 36,
      blurPercent: 30,
    },
    {
      name: 'Custom tinted with zero blur (light)',
      dark: false,
      overrides: { mobileHomeCardPreset: 'Custom', mobileHomeCardOpacity: 65, mobileHomeCardBlur: 0 },
      nodeAlpha: 123,
      overviewAlpha: 83,
      offlineAlpha: 33,
      blurPercent: 0,
    },
    {
      name: 'Custom tinted with zero blur (dark)',
      dark: true,
      overrides: { mobileHomeCardPreset: 'Custom', mobileHomeCardOpacity: 65, mobileHomeCardBlur: 0 },
      nodeAlpha: 141,
      overviewAlpha: 83,
      offlineAlpha: 33,
      blurPercent: 0,
    },
    {
      name: 'Custom clear background with blur',
      dark: true,
      overrides: { mobileHomeCardPreset: 'Custom', mobileHomeCardOpacity: 0, mobileHomeCardBlur: 50 },
      nodeAlpha: 0,
      overviewAlpha: 0,
      offlineAlpha: 0,
      blurPercent: 50,
    },
    {
      name: 'Custom both zero',
      dark: true,
      overrides: { mobileHomeCardPreset: 'Custom', mobileHomeCardOpacity: 0, mobileHomeCardBlur: 0 },
      nodeAlpha: 0,
      overviewAlpha: 0,
      offlineAlpha: 0,
      blurPercent: 0,
    },
    {
      name: 'legacy numeric-only override (no preset key)',
      dark: true,
      overrides: { mobileHomeCardOpacity: 80 },
      nodeAlpha: 174,
      overviewAlpha: 102,
      offlineAlpha: 41,
      blurPercent: 100,
    },
  ]

  for (const scenario of scenarios) {
    test(scenario.name, async ({ page }) => {
      await installKomariFixture(page, {
        dark: scenario.dark,
        hideEarth: true,
        themeSettingsOverrides: { ...scenario.overrides, disablePageAnimation: false },
      })
      await page.goto('/')
      await page.addStyleTag({ content: '.node-card { transition: none !important; }' })

      await expect(page.locator('.home-view--motion')).toHaveCSS('animation-fill-mode', 'backwards')

      const nodeCard = page.locator('.node-card').first()
      const overviewCard = page.locator('.home-overview-card').first()
      const offlineOverlay = page.locator('.node-card .node-card-offline-overlay').first()
      await expect(nodeCard).toBeVisible()
      await expect(overviewCard).toBeVisible()
      await expect(offlineOverlay).toBeVisible()

      expect(Math.abs(await cardBackgroundAlpha(nodeCard) - scenario.nodeAlpha)).toBeLessThanOrEqual(1)
      expect(Math.abs(await cardBackgroundAlpha(overviewCard) - scenario.overviewAlpha)).toBeLessThanOrEqual(1)
      expect(Math.abs(await cardBackgroundAlpha(offlineOverlay) - scenario.offlineAlpha)).toBeLessThanOrEqual(1)

      await expect(nodeCard).toHaveCSS('backdrop-filter', expectedBlurFilter(14, scenario.blurPercent, true))
      await expect(overviewCard).toHaveCSS('backdrop-filter', expectedBlurFilter(8, scenario.blurPercent))
      await expect(offlineOverlay).toHaveCSS('backdrop-filter', expectedBlurFilter(2, scenario.blurPercent))

      await nodeCard.evaluate(element => element.addEventListener('click', event => event.stopImmediatePropagation(), { capture: true, once: true }))
      await nodeCard.tap({ position: { x: 12, y: 10 } })
      expect(Math.abs(await cardBackgroundAlpha(nodeCard) - scenario.nodeAlpha)).toBeLessThanOrEqual(1)

      if (scenario.checkDetailNavigation) {
        await nodeCard.tap({ position: { x: 12, y: 10 } })
        await expect(page).toHaveURL(firstNodeUrl)
        const detailCard = page.locator('.instance-detail .group[class~="bg-background/50"]').first()
        await expect(detailCard).toBeVisible()
        expect(await cardBackgroundAlpha(detailCard) / 255).toBeCloseTo(0.5, 2)
        await expect(detailCard).toHaveCSS('backdrop-filter', 'none')
      }
    })
  }
})

for (const scenario of [
  { name: 'Detail preset', overrides: { mobileHomeCardPreset: 'Detail' } },
  { name: 'Custom zero opacity and blur', overrides: { mobileHomeCardPreset: 'Custom', mobileHomeCardOpacity: 0, mobileHomeCardBlur: 0 } },
]) {
  test(`desktop dashboard cards keep palette and hover styles (${scenario.name})`, async ({ page }) => {
    await installKomariFixture(page, {
      dark: true,
      hideEarth: true,
      themeSettingsOverrides: scenario.overrides,
    })
    await page.goto('/')
    const nodeCard = page.locator('.node-card').first()
    await expect(nodeCard).toBeVisible()
    expect(await cardBackgroundAlpha(nodeCard)).toBe(217)

    await nodeCard.hover()
    await expect.poll(() => cardBackgroundAlpha(nodeCard)).toBe(232)
  })
}
