import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { observe } from '../src/integrations/graph'
const map = { user: randomUUID(), group: randomUUID(), device: randomUUID() }
const next = 'https://graph.microsoft.com/v1.0/groups/' + map.group + '/members?$skiptoken=next'
const ok = (value: unknown[]) => Response.json({ value })
const user = () => ok([{ id: map.user }])
const device = () =>
  ok([{ id: map.device, complianceState: 'compliant', lastSyncDateTime: '2026-01-01T00:00:00Z' }])
const more = () => Response.json({ value: [], '@odata.nextLink': next })
function queue(...responses: Response[]): typeof fetch {
  return async (url, options) => {
    assert.equal(options?.method ?? 'GET', 'GET')
    assert.ok(String(url).startsWith('https://graph.microsoft.com/v1.0/'))
    return responses.shift()!
  }
}
test('complete pages establish direct membership, basic account state remains unknown', async () => {
  const yes = await observe(
    map,
    'fixture',
    true,
    undefined,
    queue(user(), more(), user(), device()),
  )
  assert.equal(yes.sources.membership.value, 'Direct member')
  assert.match(yes.sources.directory.value!, /unknown/)
  assert.match(yes.sources.device.value!, /compliant/)
  const no = await observe(map, 'fixture', false, yes, queue(user(), ok([]), device()))
  assert.equal(no.sources.membership.value, 'No direct membership')
  const failed = await observe(
    map,
    'fixture',
    false,
    yes,
    queue(user(), more(), new Response(null, { status: 403 }), ok([])),
  )
  assert.equal(failed.sources.membership.value, 'Direct member')
  assert.equal(failed.sources.membership.at, yes.sources.membership.at)
  assert.match(failed.sources.membership.error!, /licence/)
  assert.ok(failed.sources.device.error)
})
test('malformed pages, timeout, expired authentication, removed mapping and malicious nextLink stay unknown', async () => {
  for (const first of [
    Response.json({}),
    new Response(null, { status: 401 }),
    Response.json({ value: [], '@odata.nextLink': 'https://example.org/' }),
    Response.json({ value: [{}] }),
  ]) {
    const r = await observe(map, 'fixture', true, undefined, queue(first, ok([])))
    assert.ok(r.sources.directory.error)
    assert.equal(r.sources.membership.value, undefined)
  }
  const timed = await observe(map, 'fixture', false, undefined, async () => {
    throw new DOMException('timeout', 'TimeoutError')
  })
  assert.match(timed.sources.directory.error!, /Timeout/)
  const missing = await observe({}, 'fixture', false, undefined, queue())
  assert.equal(missing.sources.device.error, 'Mapping missing')
})
test('429 respects short Retry-After, unknown compliance remains unknown', async () => {
  const r = await observe(
    map,
    'fixture',
    true,
    undefined,
    queue(
      new Response(null, { status: 429, headers: { 'Retry-After': '0' } }),
      user(),
      user(),
      ok([{ id: map.device }]),
    ),
  )
  assert.equal(r.sources.membership.value, 'Direct member')
  assert.equal(r.sources.device.error, 'Unknown compliance')
})
test('a partial success cannot prove absence', async () => {
  for (const partial of [
    Response.json({ value: [] }, { status: 206 }),
    Response.json({ value: [], '@odata.count': 1 }),
    Response.json({ value: [{ id: 'bad mapping' }] }),
  ]) {
    const r = await observe(map, 'fixture', false, undefined, queue(user(), partial, device()))
    assert.ok(r.sources.membership.error)
    assert.equal(r.sources.membership.value, undefined)
  }
})

import { delegatedScopes, labConfig, pendingSync, fresh } from '../src/server/lab'
test('lab observations expire and never carry across a changed operator or mapping', () => {
  const env = {
    DESKFLOW_MODE: 'lab',
    DATABASE_URL: 'postgresql://localhost/deskflow_lab',
    LAB_OPERATOR: randomUUID(),
    LAB_USER: map.user,
  }
  const { fingerprint } = labConfig(env)
  const prior = pendingSync(fingerprint, true)
  const reading = { value: 'Direct member', at: new Date(0).toISOString() }
  prior.sources.membership = { ...reading, error: '' }
  assert.ok(fresh(reading, 899999))
  assert.ok(!fresh(reading, 900000))
  const interrupted = pendingSync(fingerprint, false, prior)
  assert.equal(interrupted.sources.membership.value, reading.value)
  assert.ok(!fresh(interrupted.sources.membership, 1))
  for (const change of [{ LAB_USER: '' }, { LAB_OPERATOR: randomUUID() }]) {
    const changed = labConfig({ ...env, ...change })
    assert.equal(pendingSync(changed.fingerprint, true, prior).sources.membership.value, undefined)
  }
  assert.throws(() => labConfig({ ...env, DATABASE_URL: 'postgresql://localhost/deskflow' }))
  assert.throws(() => labConfig({ ...env, DESKFLOW_MODE: '' }))
})
test('repeated members across pages cannot fill a partial result', async () => {
  const row = { id: randomUUID() }
  const r = await observe(
    map,
    'fixture',
    false,
    undefined,
    queue(
      user(),
      Response.json({ value: [row], '@odata.count': 2, '@odata.nextLink': next }),
      ok([row]),
      device(),
    ),
  )
  assert.equal(r.sources.membership.error, 'Incomplete pagination')
})

test('only request scopes for configured sources', () => {
  assert.throws(() => delegatedScopes({}))
  assert.deepEqual(delegatedScopes({ device: map.device }), [
    'DeviceManagementManagedDevices.Read.All',
  ])
  assert.deepEqual(delegatedScopes({ user: map.user, group: map.group }), [
    'User.ReadBasic.All',
    'GroupMember.ReadBasic.All',
  ])
})
