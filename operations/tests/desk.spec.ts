import { test, expect } from '@playwright/test'
test('queue counts, handoff, comment, escalation, resolution and audit', async ({ page }) => {
  await page.goto('/today')
  const groups = page.locator('section')
  await expect(groups).toHaveCount(4)
  for (const section of await groups.all()) {
    const count = await section.locator('.list').count()
    await expect(section.locator('.heading a')).toContainText(String(count))
  }
  await page.getByRole('link', { name: /Studio Wi-Fi/ }).click()
  await expect(page.getByText(/Ethernet stable/)).toBeVisible()
  await page.getByLabel('Internal note').fill('Client driver up to date')
  await page.getByText('Add comment').click()
  await expect(page.getByText('Client driver up to date')).toBeVisible()
  await page.getByText('Escalate to Priya').click()
  await expect(page.getByText(/Urgent priority · Priya/)).toBeVisible()
  await page
    .getByLabel('Resolution summary')
    .fill('Adjusted roaming profile and verified with employee')
  await page.getByText('Resolve ticket').click()
  await expect(page.getByText(/Resolution · Adjusted/)).toBeVisible()
  await page.goto('/requests?q=Wi-Fi&filter=Closed')
  await expect(page.locator('main .list')).toHaveCount(1)
  await page.goto('/activity?action=Resolve&person=P103')
  await expect(page.locator('main .event')).toHaveCount(1)
  await page.goto('/today')
  await expect(page.locator('section').last().locator('.heading a')).toContainText('0')
})
test('cancel a withdrawn start, inspect and release a returned laptop', async ({ page }) => {
  await page.goto('/requests/DF-1039')
  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: /release reservation/ }).click()
  await expect(page.getByText('Onboarding cancelled')).toBeVisible()
  await page.goto('/devices/SB-LT-013')
  await expect(page.locator('main .badge').first()).toHaveText('Available')
  await page.goto('/devices/SB-LT-008')
  await page.getByText('Send for repair').click()
  await expect(page.locator('main .badge').first()).toHaveText('Repair')
  await page.getByText('Pass inspection').click()
  await expect(page.locator('main .badge').first()).toHaveText('Available')
})
test('request protections and role enforcement', async ({ request, baseURL }) => {
  const headers = { Origin: baseURL! }
  expect((await request.get('/lab')).status()).toBe(404)
  expect((await request.get('/api/report?id=DF-1042')).status()).toBe(404)
  expect(
    (
      await request.post('/api/session', {
        data: {},
        headers: { Origin: 'https://example.invalid' },
      })
    ).status(),
  ).toBe(403)
  expect(
    (await request.post('/api/session', { headers, data: { note: 'x'.repeat(5000) } })).status(),
  ).toBe(413)
  const initial = await request.post('/api/session', { headers, data: {} })
  expect(initial.status()).toBe(200)
  expect(initial.headers()['set-cookie']).toMatch(/HttpOnly/)
  const first = await request.post('/api/command', {
    headers,
    data: { action: 'Role', role: 'Viewer', version: 0 },
  })
  expect(first.ok()).toBeTruthy()
  const attempt = await request.post('/api/command', {
    headers,
    data: { ticket: 'DF-1042', action: 'Account', version: 1 },
  })
  expect(await attempt.json()).toEqual({ error: 'FORBIDDEN' })
})
test('create requests without changing the featured scenario', async ({ page }) => {
  for (const [label, expected] of [
    ['Onboard a fictional starter', 'Ruby Lin'],
    ['Create support ticket', 'Dock loses power'],
    ['Open offboarding', 'Block sign-in'],
  ]) {
    await page.goto('/requests')
    await page.getByText('New request', { exact: true }).click()
    if (label.includes('support')) await page.getByLabel('Issue summary').fill(expected)
    await page.getByRole('button', { name: label }).click()
    await expect(page.locator('main').getByText(expected, { exact: true }).first()).toBeVisible()
  }
  await page.goto('/requests/DF-1042')
  await expect(page.getByText('Assign laptop')).toBeVisible()
})

test('two returns are independent and Today reflects the last receipt', async ({ page }) => {
  await page.goto('/requests/DF-1037')
  await expect(page.getByText('Record return')).toHaveCount(2)
  await page.getByText('Record return').first().click()
  await expect(page.getByText('Record return')).toHaveCount(1)
  await page.getByText('Close offboarding').click()
  await expect(page.locator('main [role=alert]')).toContainText('Laptop outstanding')
  await page.goto('/today')
  await expect(page.getByText('Recover loan laptop').first()).toBeVisible()
  await page.locator('main').getByText('Recover loan laptop').click()
  await page.getByText('Record return').click()
  await expect(page.getByText('Record return')).toHaveCount(0)
  await page.getByText('Close offboarding').click()
  await expect(page.getByText(/Resolution · Sign-in/)).toBeVisible()
  await page.goto('/today')
  await expect(page.locator('main').getByText('Recover loan laptop')).toHaveCount(0)
})
test('mobile navigation, review and resubmission after rejection', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/today')
  await page.getByLabel('Toggle navigation').click()
  await expect(page.locator('nav a').first()).toBeFocused()
  await page.locator('nav').getByText('Requests').click()
  await page.locator('main').getByText('Contractor induction').click()
  await expect(page.getByText(/Rejected because Contract excludes/)).toBeVisible()
  await page.getByLabel('Business reason').fill('New client authorisation received')
  await page.getByText('Request manager approval').click()
  await page.getByText('Switch to Sam Park').click()
  await page.getByText('Reject request').click()
  await page.getByLabel('Reason for rejection').fill('Check the revised contract')
  await page.getByText('Reject access').click()
  await page.getByText('Switch to Jordan Lee').click()
  await expect(page.getByLabel('Business reason')).toHaveValue('')
  await expect(page.getByText(/Rejected because Check/)).toBeVisible()
})
