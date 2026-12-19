import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('journey with real writes, exports, history and replay', async ({ page }) => {
  const click = async (name: string) => page.getByRole('button', { name, exact: true }).click()
  const shot = async (name: string) => {
    await page.screenshot({ path: 'docs/screenshots/' + name + '.png', fullPage: true })
  }
  await page.goto('/')
  await page.getByRole('link', { name: /Staff access/ }).click()
  await expect(page.getByText('Ava Nguyen').first()).toBeVisible()
  await shot('employee')
  await click('Assign laptop')
  await expect(page.getByText('Unavailable · Issued to Leah Wilson')).toBeVisible()
  await click('Reserve SB-LT-014')
  await expect(page.getByText('Record handover')).toBeVisible()
  await page.reload()
  await click('Record handover')
  await click('Simulate account setup')
  await click('Request manager approval')
  await click('Switch to Sam Park')
  await click('Approve access')
  await click('Switch to Jordan Lee')
  await click('Simulate provisioning')
  await click('Verify membership')
  await click('Mark starter ready')
  await click('Jump to last day')
  await click('Simulate sign-in block')
  await click('Remove group access')
  await expect(page.getByText('Access removed · Laptop outstanding')).toBeVisible()
  await click('Close offboarding')
  await expect(page.locator('main [role=alert]')).toContainText('Laptop outstanding')
  await expect(page.locator('.tour')).toContainText('Check the condition')
  await shot('blocked')
  async function download(file: string) {
    const started = page.waitForEvent('download')
    await page.getByText('Export handover PDF').click()
    await (await started).saveAs('test-results/' + file + '.pdf')
  }
  await download('open')
  await click('Record return')
  await expect(page.getByText(/No equipment outstanding/)).toBeVisible()
  await click('Close offboarding')
  await expect(page.getByText(/Replay with/)).toBeVisible()
  await download('closed')
  await page.getByText(/View history/).click()
  await expect(page.getByText('Pass inspection')).toBeVisible()
  await shot('asset')
  await page.goBack()
  await click('Replay with a fresh employee')
  await expect(page.getByText('Ruby Lin').first()).toBeVisible()
  await page.goto('/requests/DF-1042')
  await expect(page.locator('main').getByText('Former')).toBeVisible()
})
test('responsive pages and keyboard search', async ({ page }) => {
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 860 })
    for (const route of [
      '/',
      '/today',
      '/people',
      '/people/P101',
      '/requests',
      '/requests/DF-1041',
      '/devices',
      '/devices/SB-LT-021',
      '/activity',
    ]) {
      await page.goto(route)
      await page.locator('h1').waitFor()
      await page.evaluate(() => document.fonts.ready)
      expect
        .soft(await page.evaluate(() => document.documentElement.scrollWidth), route + ' ' + width)
        .toBeLessThanOrEqual(width)
      if (width >= 1024 && route !== '/') {
        const brand = page.locator('aside .brand')
        expect(
          await brand.evaluate((el) => {
            const range = document.createRange()
            range.selectNodeContents(el.lastChild!)
            return range.getClientRects().length === 1 && el.scrollWidth <= el.clientWidth
          }),
        ).toBeTruthy()
      }
      await page.screenshot({
        path: 'test-results/views/' + width + route.replaceAll('/', '_') + '.png',
      })
      if (width === 390 && route === '/people/P101')
        await page.screenshot({ path: 'docs/screenshots/mobile.png', fullPage: true })
      if (width === 1440) {
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
        expect
          .soft(
            violations.map((x) => [x.id, x.nodes[0].target]),
            route,
          )
          .toEqual([])
      }
    }
  }
  await page.keyboard.press('Tab')
  await expect(page.getByText('Skip navigation')).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Control+k')
  await page.keyboard.type('DF-1042')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('keyboard-only laptop handover and dialog focus return on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/requests/DF-1042?tour=1')
  await page.locator('main h1').waitFor()
  async function reach(label: string) {
    const target = page.getByRole('button', { name: label, exact: true })
    await expect(target).toBeVisible()
    for (let i = 0; i < 40; i++) {
      if (await target.evaluate((el) => el === document.activeElement)) return
      await page.keyboard.press('Tab')
    }
    throw Error('Cannot reach ' + label + ' with tab')
  }
  await reach('Search workspace')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Search workspace' })).toBeFocused()
  for (const action of ['Assign laptop', 'Reserve SB-LT-014', 'Record handover']) {
    await reach(action)
    await page.keyboard.press('Enter')
  }
  await expect(page.getByRole('button', { name: 'Simulate account setup' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
test('independent visitors and conflicting tabs', async ({ page, context, browser, baseURL }) => {
  const ticket = '/requests/DF-1042'
  await page.goto(ticket)
  await page.getByText('Assign laptop').click()
  const other = await context.newPage()
  await other.goto(ticket)
  await other.getByText('Assign laptop').click()
  await page.getByText('Reserve SB-LT-014').click()
  await expect(page.getByText('Record handover')).toBeVisible()
  await other.getByText('Reserve SB-LT-014').click()
  await expect(other.locator('main [role=alert]')).toContainText('Another tab')
  await expect(other.getByText('Record handover')).toBeVisible()
  const second = await browser.newPage({ baseURL })
  await second.goto(ticket)
  await expect(second.getByText('Assign laptop')).toBeVisible()
  await second.close()
})
