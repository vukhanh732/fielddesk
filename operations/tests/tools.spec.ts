import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('drop a register, inspect conflicts, export JSON and clear without network calls', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Tools', exact: true }).click()
  await page.getByRole('heading', { name: 'File tools' }).waitFor()
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' || r.url().includes('unit-sample')) requests.push(r.url())
  })
  const dataTransfer = await page.evaluateHandle(() => {
    const dt = new DataTransfer()
    dt.items.add(
      new File(['asset_id,model\n001,"A,B"\n001,C\n,D'], 'unit-sample.csv', { type: 'text/csv' }),
    )
    return dt
  })
  await page.locator('.dropSheet').dispatchEvent('dragover', { dataTransfer })
  await page.locator('.dropSheet').dispatchEvent('drop', { dataTransfer })
  await page.getByRole('button', { name: /Check asset IDs/ }).click()
  await expect(page.locator('pre')).toContainText('2 issues')
  await page.getByRole('button', { name: /Convert to JSON/ }).click()
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download' }).click()
  expect(JSON.parse(await readFile(await (await downloaded).path(), 'utf8'))[0]).toEqual({
    asset_id: '001',
    model: 'A,B',
  })
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(page.locator('pre')).toHaveCount(0)
  expect(requests).toEqual([])
})
test('mobile tools handle samples, invalid input and masking', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/tools')
  await page.getByRole('button', { name: /Laptop inventory/ }).click()
  await page.getByRole('button', { name: /Review inventory/ }).click()
  await expect(page.locator('pre')).toContainText('Stale')
  await page.getByRole('button', { name: /Support log/ }).click()
  await page.getByRole('button', { name: /Mask emails/ }).click()
  await expect(page.locator('pre')).toContainText('[email]')
  await expect(page.locator('pre')).toContainText('[ip]')
  await page.getByRole('button', { name: /Extract warnings/ }).click()
  await expect(page.locator('pre')).not.toContainText('INFO')
  for (const [name, content, expected] of [
    ['invalid.json', '{', 'Invalid JSON'],
    ['big.log', 'a'.repeat(524289), '512 KB'],
    ['bad.csv', 'one,two\na,b,c', 'different number'],
    ['bad.exe', 'abc', 'Choose a JSON'],
  ]) {
    await page
      .locator('input[type=file]')
      .setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(content) })
    await expect(page.getByRole('main').getByRole('alert')).toContainText(expected)
    await expect(page.locator('pre')).toHaveCount(0)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('recruiter sees the sample result and can open tools from About', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Check a sample CSV' }).click()
  await expect(page.locator('#quick-result')).toContainText('2 unique IDs · 1 issue')
  await expect(page.locator('#quick-result')).toContainText('SB-LT-014')
  await page.getByRole('button', { name: 'Close sample' }).click()
  await page.getByRole('link', { name: 'About', exact: true }).click()
  await page.getByRole('link', { name: /Try the samples/ }).click()
  await expect(page.getByRole('heading', { name: 'File tools' })).toBeVisible()
})
